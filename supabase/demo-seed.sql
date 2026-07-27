-- StockVision AI optional demonstration data.
-- Run only in a demo/testing Supabase project after running schema.sql.
-- These records are fictional and contain no customer or workplace information.

insert into public.inventory_items
(code, thickness, description, location, expected_qty, physical_qty, comments, approval_status)
values
('SV101','1 inch','Amber Oak','A-01',36,36,'Fictional demo record','Approved'),
('SV101','5/8 inch','Amber Oak','A-01',52,52,'Fictional demo record','Approved'),
('SV102','1 inch','Nordic Maple','A-02',42,42,'Fictional demo record','Approved'),
('SV102','5/8 inch','Nordic Maple','A-02',60,60,'Fictional demo record','Approved'),
('SV202','1 inch','Graphite','B-01',28,28,'Fictional demo record','Approved'),
('SV202','5/8 inch','Graphite','B-01',44,44,'Fictional demo record','Approved')
on conflict(code,thickness,location) do nothing;
