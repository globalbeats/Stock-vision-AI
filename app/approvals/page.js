'use client'
import {useEffect,useState} from 'react'
import Header from '../../components/Header'
import {createClient} from '../../lib/supabase'
export default function Approvals(){
 const supabase=createClient();const [items,setItems]=useState([]);const [msg,setMsg]=useState('');const [allowed,setAllowed]=useState(false)
 async function load(){
  const {data:{user}}=await supabase.auth.getUser();if(!user){location.href='/login';return}
  const {data:p}=await supabase.from('profiles').select('role').eq('id',user.id).maybeSingle();const ok=['supervisor','boss'].includes(p?.role);setAllowed(ok)
  if(!ok){setMsg('Only Supervisor and Boss can approve counts.');return}
  const {data,error}=await supabase.from('inventory_items').select('*').order('code').order('thickness');if(error)setMsg(error.message);setItems(data||[])
 }
 useEffect(()=>{load()},[])
 async function approve(id,status){const {error}=await supabase.from('inventory_items').update({approval_status:status}).eq('id',id);setMsg(error?error.message:`Count marked ${status}`);load()}
 return <><Header/><main className="container"><h1>Approvals</h1><p>{msg}</p>{allowed&&<div className="card" style={{overflowX:'auto'}}><table><thead><tr><th>Code</th><th>Description</th><th>Thickness</th><th>Expected</th><th>Physical</th><th>Variance</th><th>Status</th><th>Action</th></tr></thead><tbody>
 {items.map(i=>{const v=i.physical_qty===null?null:i.physical_qty-i.expected_qty;return <tr key={i.id}><td>{i.code}</td><td>{i.description}</td><td><b>{i.thickness||'1 inch'}</b></td><td>{i.expected_qty}</td><td>{i.physical_qty??'—'}</td><td>{v??'—'}</td><td>{i.approval_status}</td><td><div className="actions"><button onClick={()=>approve(i.id,'Approved')}>Approve</button><button className="secondary" onClick={()=>approve(i.id,'Needs recount')}>Recount</button><button className="danger" onClick={()=>approve(i.id,'Rejected')}>Reject</button></div></td></tr>})}
 </tbody></table></div>}</main></>
}
