
create extension if not exists pgcrypto;

create table if not exists public.profiles(
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text,
 role text not null default 'warehouse' check(role in ('warehouse','office','supervisor','manager','boss')),
 created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into public.profiles(id,full_name,role)
 values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),'warehouse')
 on conflict(id) do nothing;
 return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

insert into public.profiles(id,full_name,role)
select id,coalesce(raw_user_meta_data->>'full_name',''),'warehouse'
from auth.users on conflict(id) do nothing;

create table if not exists public.inventory_items(
 id uuid primary key default gen_random_uuid(),
 code text not null,
 thickness text not null default '1 inch' check(thickness in ('1 inch','5/8 inch')),
 description text,
 location text,
 expected_qty integer not null default 0 check(expected_qty>=0),
 physical_qty integer check(physical_qty>=0),
 comments text,
 approval_status text not null default 'Pending',
 updated_by uuid references auth.users(id),
 updated_at timestamptz not null default now(),
 unique(code,thickness,location)
);

alter table public.profiles enable row level security;
alter table public.inventory_items enable row level security;

drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles for select to authenticated using(id=auth.uid());

drop policy if exists "read inventory" on public.inventory_items;
create policy "read inventory" on public.inventory_items for select to authenticated using(true);

drop policy if exists "insert inventory" on public.inventory_items;
create policy "insert inventory" on public.inventory_items for insert to authenticated with check(true);

drop policy if exists "update inventory" on public.inventory_items;
create policy "update inventory" on public.inventory_items for update to authenticated using(true) with check(true);


-- Safe upgrade for an existing inventory_items table
alter table public.inventory_items add column if not exists thickness text;
update public.inventory_items set thickness='1 inch' where thickness is null or btrim(thickness)='';
alter table public.inventory_items alter column thickness set default '1 inch';
alter table public.inventory_items alter column thickness set not null;
do $$ begin
 if not exists (select 1 from pg_constraint where conname='inventory_items_thickness_check') then
  alter table public.inventory_items add constraint inventory_items_thickness_check check(thickness in ('1 inch','5/8 inch'));
 end if;
end $$;
create index if not exists inventory_items_code_thickness_idx on public.inventory_items(code,thickness);

-- =========================================================
-- OFFICE EXCEL IMPORT + SCANNER UPGRADE
-- Office spreadsheet contains fractional sheet quantities.
alter table public.inventory_items alter column expected_qty type numeric using expected_qty::numeric;
alter table public.inventory_items alter column physical_qty type numeric using physical_qty::numeric;

-- Run this section once in Supabase SQL Editor.
-- =========================================================
alter table public.inventory_items
 add column if not exists to_be_cut numeric not null default 0,
 add column if not exists on_order numeric not null default 0,
 add column if not exists po_number text,
 add column if not exists arrival_date_text text,
 add column if not exists source_file text,
 add column if not exists source_row integer,
 add column if not exists last_imported_at timestamptz;

create table if not exists public.inventory_imports(
 id uuid primary key default gen_random_uuid(),
 file_name text not null,
 imported_by uuid references auth.users(id),
 row_count integer not null default 0,
 created_at timestamptz not null default now()
);

create table if not exists public.inventory_transactions(
 id uuid primary key default gen_random_uuid(),
 inventory_item_id uuid references public.inventory_items(id) on delete set null,
 code text not null,
 thickness text not null,
 action text not null check(action in ('receive','remove','adjust','move')),
 quantity numeric not null default 1,
 employee_name text,
 order_number text,
 from_location text,
 to_location text,
 barcode text,
 created_by uuid references auth.users(id),
 created_at timestamptz not null default now()
);

create table if not exists public.bundle_barcodes(
 barcode text primary key,
 code text not null,
 thickness text not null check(thickness in ('1 inch','5/8 inch')),
 sheets_per_bundle integer not null default 1,
 created_by uuid references auth.users(id),
 created_at timestamptz not null default now()
);

alter table public.inventory_imports enable row level security;
alter table public.inventory_transactions enable row level security;
alter table public.bundle_barcodes enable row level security;

drop policy if exists "read imports" on public.inventory_imports;
create policy "read imports" on public.inventory_imports for select to authenticated using(true);
drop policy if exists "create imports" on public.inventory_imports;
create policy "create imports" on public.inventory_imports for insert to authenticated with check(true);

drop policy if exists "read transactions" on public.inventory_transactions;
create policy "read transactions" on public.inventory_transactions for select to authenticated using(true);
drop policy if exists "create transactions" on public.inventory_transactions;
create policy "create transactions" on public.inventory_transactions for insert to authenticated with check(true);

drop policy if exists "read barcodes" on public.bundle_barcodes;
create policy "read barcodes" on public.bundle_barcodes for select to authenticated using(true);
drop policy if exists "manage barcodes" on public.bundle_barcodes;
create policy "manage barcodes" on public.bundle_barcodes for all to authenticated using(true) with check(true);

-- =========================================================
-- ROLE + AUDIT UPGRADE
-- =========================================================
-- Make the first profile the Boss automatically; later accounts default to Warehouse.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
declare assigned_role text;
begin
 select case when exists(select 1 from public.profiles) then 'warehouse' else 'boss' end into assigned_role;
 insert into public.profiles(id,full_name,role)
 values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),assigned_role)
 on conflict(id) do nothing;
 return new;
end $$;

-- For an existing installation, promote the oldest account to Boss if no Boss exists.
do $$
begin
 if not exists(select 1 from public.profiles where role='boss') then
  update public.profiles set role='boss'
  where id=(select id from public.profiles order by created_at asc limit 1);
 end if;
end $$;

create index if not exists inventory_items_description_idx on public.inventory_items using gin (to_tsvector('simple',coalesce(description,'')));
create index if not exists inventory_transactions_created_idx on public.inventory_transactions(created_at desc);
create index if not exists inventory_transactions_code_idx on public.inventory_transactions(code,thickness);


-- =========================================================
-- AI PAPER SCAN + MANAGEMENT CHAT
-- =========================================================
do $$
begin
 if exists(select 1 from pg_constraint where conname='profiles_role_check') then
  alter table public.profiles drop constraint profiles_role_check;
 end if;
end $$;
alter table public.profiles add constraint profiles_role_check
 check(role in ('warehouse','office','supervisor','manager','boss'));

alter table public.inventory_transactions add column if not exists source_text text;

create table if not exists public.employee_directory(
 id uuid primary key default gen_random_uuid(),
 full_name text not null unique,
 role text not null check(role in ('office','supervisor','manager','boss')),
 active boolean not null default true,
 created_at timestamptz not null default now()
);
-- Employee directory intentionally starts empty. Configure users during customer onboarding.

create table if not exists public.team_messages(
 id uuid primary key default gen_random_uuid(),
 sender_id uuid not null references auth.users(id) on delete cascade,
 sender_name text not null,
 sender_role text not null,
 message text not null check(length(btrim(message)) between 1 and 3000),
 created_at timestamptz not null default now()
);
create index if not exists team_messages_created_idx on public.team_messages(created_at asc);
alter table public.employee_directory enable row level security;
alter table public.team_messages enable row level security;

drop policy if exists "read employee directory" on public.employee_directory;
create policy "read employee directory" on public.employee_directory for select to authenticated using(true);

drop policy if exists "management read chat" on public.team_messages;
create policy "management read chat" on public.team_messages for select to authenticated
 using(exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('boss','manager','supervisor','office')));
drop policy if exists "management send chat" on public.team_messages;
create policy "management send chat" on public.team_messages for insert to authenticated
 with check(sender_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('boss','manager','supervisor','office')));

-- Assign management roles from the Supabase dashboard or a customer-specific onboarding script.

-- Enable live chat delivery.
do $$ begin
 alter publication supabase_realtime add table public.team_messages;
exception when duplicate_object then null;
end $$;

-- =========================================================
-- MATERIAL DEDUCTION + LIVE STOCK SYNC
-- =========================================================
create table if not exists public.cutting_orders(
 id uuid primary key default gen_random_uuid(),
 inventory_item_id uuid not null references public.inventory_items(id) on delete restrict,
 code text not null,
 description text,
 thickness text not null,
 quantity numeric not null check(quantity > 0),
 job_number text,
 notes text,
 employee_name text,
 created_by uuid not null references auth.users(id),
 stock_before numeric not null,
 stock_after numeric not null,
 created_at timestamptz not null default now()
);
create index if not exists cutting_orders_created_idx on public.cutting_orders(created_at desc);
create index if not exists cutting_orders_code_idx on public.cutting_orders(code,thickness);
alter table public.cutting_orders enable row level security;
drop policy if exists "read cutting orders" on public.cutting_orders;
create policy "read cutting orders" on public.cutting_orders for select to authenticated using(true);

create or replace function public.record_cutting_order(
 p_inventory_item_id uuid,
 p_quantity numeric,
 p_job_number text default null,
 p_notes text default null
) returns uuid
language plpgsql security definer set search_path=public as $$
declare
 v_item public.inventory_items%rowtype;
 v_profile public.profiles%rowtype;
 v_order_id uuid;
 v_after numeric;
begin
 select * into v_profile from public.profiles where id=auth.uid();
 if v_profile.id is null or v_profile.role not in ('office','supervisor','manager','boss') then
  raise exception 'Only Office, Supervisor, Manager or Boss may create material deduction orders.';
 end if;
 if p_quantity is null or p_quantity <= 0 then raise exception 'Quantity must be greater than zero.'; end if;
 select * into v_item from public.inventory_items where id=p_inventory_item_id for update;
 if v_item.id is null then raise exception 'Inventory item not found.'; end if;
 if coalesce(v_item.expected_qty,0) < p_quantity then
  raise exception 'Insufficient stock. Available: % sheets.',coalesce(v_item.expected_qty,0);
 end if;
 v_after:=coalesce(v_item.expected_qty,0)-p_quantity;
 update public.inventory_items set
  expected_qty=v_after,
  physical_qty=case when physical_qty is null then null else greatest(0,physical_qty-p_quantity) end,
  to_be_cut=greatest(0,coalesce(to_be_cut,0)-p_quantity),
  updated_by=auth.uid(),updated_at=now(),approval_status='Pending'
 where id=v_item.id;
 insert into public.cutting_orders(inventory_item_id,code,description,thickness,quantity,job_number,notes,employee_name,created_by,stock_before,stock_after)
 values(v_item.id,v_item.code,v_item.description,v_item.thickness,p_quantity,p_job_number,p_notes,coalesce(v_profile.full_name,'Office'),auth.uid(),coalesce(v_item.expected_qty,0),v_after)
 returning id into v_order_id;
 insert into public.inventory_transactions(inventory_item_id,code,thickness,action,quantity,employee_name,order_number,from_location,created_by,source_text)
 values(v_item.id,v_item.code,v_item.thickness,'remove',p_quantity,coalesce(v_profile.full_name,'Office'),p_job_number,v_item.location,auth.uid(),'Material deduction order');
 return v_order_id;
end $$;
grant execute on function public.record_cutting_order(uuid,numeric,text,text) to authenticated;

do $$ begin
 alter publication supabase_realtime add table public.cutting_orders;
exception when duplicate_object then null;
end $$;
