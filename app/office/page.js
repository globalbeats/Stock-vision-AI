'use client'
import {useEffect,useMemo,useState} from 'react'
import Header from '../../components/Header'
import {createClient} from '../../lib/supabase'

export default function OfficeCutting(){
 const supabase=createClient()
 const [items,setItems]=useState([]),[orders,setOrders]=useState([]),[profile,setProfile]=useState(null)
 const [code,setCode]=useState(''),[thickness,setThickness]=useState('5/8 inch'),[qty,setQty]=useState(''),[job,setJob]=useState(''),[notes,setNotes]=useState(''),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false)
 async function load(){
  const {data:{user}}=await supabase.auth.getUser();if(!user){location.href='/login';return}
  const [{data:p},{data:i},{data:o}]=await Promise.all([
   supabase.from('profiles').select('full_name,role').eq('id',user.id).maybeSingle(),
   supabase.from('inventory_items').select('*').order('code'),
   supabase.from('cutting_orders').select('*').order('created_at',{ascending:false}).limit(40)
  ])
  setProfile(p);setItems(i||[]);setOrders(o||[])
 }
 useEffect(()=>{load();const channel=supabase.channel('cutting-live').on('postgres_changes',{event:'INSERT',schema:'public',table:'cutting_orders'},()=>load()).subscribe();return()=>supabase.removeChannel(channel)},[])
 const selected=useMemo(()=>items.find(i=>String(i.code).toLowerCase()===code.trim().toLowerCase()&&i.thickness===thickness),[items,code,thickness])
 const matches=useMemo(()=>{const q=code.trim().toLowerCase();return q?items.filter(i=>`${i.code} ${i.description}`.toLowerCase().includes(q)).slice(0,8):[]},[items,code])
 const allowed=['office','supervisor','manager','boss'].includes(profile?.role)
 async function submit(e){
  e.preventDefault();if(!allowed)return setMsg('Your role cannot create cutting orders.')
  if(!selected)return setMsg('Choose a valid colour code and thickness.')
  const amount=Number(qty);if(!Number.isFinite(amount)||amount<=0)return setMsg('Enter a valid sheet quantity.')
  if(amount>Number(selected.expected_qty||0))return setMsg(`Only ${selected.expected_qty||0} sheets are available.`)
  setBusy(true);setMsg('Posting cutting order and updating inventory…')
  try{
   const {data,error}=await supabase.rpc('record_cutting_order',{p_inventory_item_id:selected.id,p_quantity:amount,p_job_number:job.trim()||null,p_notes:notes.trim()||null})
   if(error)throw error
   setMsg(`Cutting posted. ${amount} sheets removed from ${selected.code} ${selected.description}.`);setQty('');setJob('');setNotes('');await load()
  }catch(err){setMsg(err.message)}finally{setBusy(false)}
 }
 return <><Header/><main className="container office-page">
  <div className="page-head"><div><div className="eyebrow">Office production control</div><h1>Cutting Orders</h1><p className="muted">When the office confirms a cutting, stock is deducted immediately for every connected user.</p></div><a href="/import"><button className="secondary">Sync Office Excel</button></a></div>
  <div className="office-grid"><section className="card cutting-form-card"><div className="section-mini"><h2>New cutting</h2><span className="live-label">LIVE</span></div>
   {!allowed&&<p className="danger-notice">Only Office, Supervisor, Manager or Boss accounts can post cutting orders.</p>}
   <form onSubmit={submit}>
    <label>Colour code or name</label><input value={code} onChange={e=>setCode(e.target.value)} placeholder="Example: SV101 or Amber Oak" autoComplete="off"/>
    {matches.length>0&&<div className="lookup-list">{matches.map(i=><button type="button" className={selected?.id===i.id?'lookup active':'lookup'} key={i.id} onClick={()=>{setCode(i.code);setThickness(i.thickness)}}><b>{i.code}</b><span>{i.description}</span><small>{i.thickness} · {Number(i.expected_qty||0)} sheets</small></button>)}</div>}
    <div className="grid2"><div><label>Thickness</label><select value={thickness} onChange={e=>setThickness(e.target.value)}><option>1 inch</option><option>5/8 inch</option></select></div><div><label>Sheets being cut</label><input type="number" step="0.01" min="0.01" value={qty} onChange={e=>setQty(e.target.value)} placeholder="0"/></div></div>
    {selected&&<div className="stock-preview"><div><small>Selected</small><b>{selected.code} · {selected.description}</b></div><div><small>Available now</small><b>{Number(selected.expected_qty||0)} sheets</b></div><div><small>After cutting</small><b>{Math.max(0,Number(selected.expected_qty||0)-Number(qty||0))} sheets</b></div></div>}
    <div className="grid2"><div><label>Job / order number</label><input value={job} onChange={e=>setJob(e.target.value)} placeholder="Kitchen #203"/></div><div><label>Requested by</label><input value={profile?.full_name||''} readOnly/></div></div>
    <label>Notes</label><textarea rows="3" value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Optional cutting instructions"/>
    <button className="cut-confirm" disabled={busy||!allowed}>{busy?'Posting…':'Confirm cutting and deduct stock'}</button>
   </form>{msg&&<p className={msg.includes('posted')?'success':'error'}>{msg}</p>}
  </section>
  <aside><div className="card office-help"><h3>How live sync works</h3><ol><li>An authorized office or management user records the deduction.</li><li>Supabase deducts sheets atomically.</li><li>The dashboard and inventory update for everyone.</li><li>The action is saved permanently in the audit history.</li></ol></div>
  <div className="card"><h3>Selected stock</h3>{selected?<><div className="office-stock-number">{Number(selected.expected_qty||0)}</div><p className="muted">sheets available · {selected.thickness}</p><a className="text-link" href={`/inventory`}>Open full inventory →</a></>:<p className="muted">Search for a colour to see live stock.</p>}</div></aside></div>
  <div className="section-title"><div><div className="eyebrow">Production audit</div><h2>Recent cutting orders</h2></div></div>
  <div className="card table-wrap"><table><thead><tr><th>Time</th><th>Code</th><th>Colour</th><th>Thickness</th><th>Sheets</th><th>Job</th><th>Employee</th><th>Stock after</th></tr></thead><tbody>{orders.length?orders.map(o=><tr key={o.id}><td>{new Date(o.created_at).toLocaleString()}</td><td><b>{o.code}</b></td><td>{o.description||'—'}</td><td>{o.thickness}</td><td><span className="pill short">−{o.quantity}</span></td><td>{o.job_number||'—'}</td><td>{o.employee_name||'—'}</td><td>{o.stock_after}</td></tr>):<tr><td colSpan="8" className="empty-state">No cutting orders yet.</td></tr>}</tbody></table></div>
 </main></>
}
