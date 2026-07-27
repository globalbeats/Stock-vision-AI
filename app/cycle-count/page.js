'use client'
import {useEffect,useMemo,useState} from 'react'
import Header from '../../components/Header'
import {createClient} from '../../lib/supabase'
export default function CycleCount(){
 const supabase=createClient();const [items,setItems]=useState([]);const [msg,setMsg]=useState('');const [filter,setFilter]=useState('all')
 async function load(){const {data,error}=await supabase.from('inventory_items').select('*').order('code').order('thickness');if(error)setMsg(error.message);setItems(data||[])}
 useEffect(()=>{load()},[])
 async function update(id,value){const {error}=await supabase.from('inventory_items').update({physical_qty:value===''?null:Number(value),approval_status:'Pending'}).eq('id',id);setMsg(error?error.message:'Count saved and sent for approval');load()}
 const shown=useMemo(()=>filter==='all'?items:items.filter(i=>i.thickness===filter),[items,filter])
 return <><Header/><main className="container"><h1>Cycle Count</h1><div className="card"><div className="actions"><b>Count thickness:</b><select style={{maxWidth:180}} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All sizes</option><option value="1 inch">1 inch</option><option value="5/8 inch">5/8 inch</option></select></div></div><p>{msg}</p><div className="card" style={{overflowX:'auto'}}><table><thead><tr><th>Code</th><th>Description</th><th>Thickness</th><th>Expected</th><th>Physical Count</th><th>Variance</th><th>Approval</th></tr></thead><tbody>
 {shown.map(i=>{const v=i.physical_qty===null?null:i.physical_qty-i.expected_qty;return <tr key={i.id}><td><b>{i.code}</b></td><td>{i.description}</td><td><b>{i.thickness||'1 inch'}</b></td><td>{i.expected_qty}</td><td><input type="number" min="0" defaultValue={i.physical_qty??''} onBlur={e=>update(i.id,e.target.value)}/></td><td>{v??'—'}</td><td>{i.approval_status||'Pending'}</td></tr>})}
 </tbody></table></div></main></>
}
