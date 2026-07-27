'use client'
import {useState} from 'react'
import Header from '../../components/Header'
import {createClient} from '../../lib/supabase'
import latestInventory from '../../data/latest-inventory.json'
import * as XLSX from 'xlsx'

function clean(v){return String(v??'').replace(/\s+/g,' ').trim()}
function qty(v){const n=Number(v);return Number.isFinite(n)?n:0}
function excelDate(v){
 if(typeof v==='number'&&v>30000){const d=new Date(Date.UTC(1899,11,30));d.setUTCDate(d.getUTCDate()+Math.floor(v));return d.toISOString().slice(0,10)}
 return clean(v)
}
function parseRows(rows){
 const output=[]
 for(let i=5;i<rows.length;){
  const row=rows[i]||[]
  if(row[1]!==undefined&&row[1]!==null&&String(row[1]).trim()!==''){
   const code=String(row[1]).trim().split(/\r?\n/).map(x=>x.trim()).filter(Boolean).join('/')
   const description=clean(row[2])
   let j=i+1,continuations=[]
   while(j<rows.length&&(rows[j]?.[1]===undefined||rows[j]?.[1]===null||String(rows[j][1]).trim()==='')){continuations.push(rows[j]||[]);j++}
   for(const spec of [
    {thickness:'1 inch',stock:4,cut:5,order:6,po:7,arrival:8},
    {thickness:'5/8 inch',stock:10,cut:11,order:12,po:13,arrival:14}
   ]){
    const shipments=[]
    if(row[spec.order]!==undefined&&row[spec.order]!==null&&String(row[spec.order]).trim()!=='') shipments.push({q:row[spec.order],po:row[spec.po],arrival:row[spec.arrival]})
    continuations.forEach(r=>{if(r[spec.order]!==undefined&&r[spec.order]!==null&&String(r[spec.order]).trim()!=='')shipments.push({q:r[spec.order],po:r[spec.po],arrival:r[spec.arrival]})})
    output.push({
     code,description,thickness:spec.thickness,location:'Imported Master',expected_qty:qty(row[spec.stock]),
     to_be_cut:qty(row[spec.cut]),on_order:shipments.reduce((s,x)=>s+qty(x.q),0),
     po_number:[...new Set(shipments.map(x=>clean(x.po)).filter(Boolean))].join(', '),
     arrival_date_text:[...new Set(shipments.map(x=>excelDate(x.arrival)).filter(Boolean))].join(', '),source_row:i+1
    })
   }
   i=j
  }else i++
 }
 return output
}

export default function ImportPage(){
 const supabase=createClient()
 const [rows,setRows]=useState(latestInventory)
 const [fileName,setFileName]=useState('demo_inventory.xlsx')
 const [msg,setMsg]=useState('Latest inventory is bundled and ready to import.')
 const [busy,setBusy]=useState(false)

 async function chooseFile(e){
  const file=e.target.files?.[0];if(!file)return
  try{
   const data=await file.arrayBuffer();const wb=XLSX.read(data,{type:'array',cellDates:false});const ws=wb.Sheets['WOOD STOCK']||wb.Sheets[wb.SheetNames[0]]
   const parsed=parseRows(XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:null}))
   if(!parsed.length)throw new Error('No inventory rows found.')
   setRows(parsed);setFileName(file.name);setMsg(`${parsed.length} thickness records found. Review, then import.`)
  }catch(err){setMsg(err.message)}
 }

 async function runImport(){
  setBusy(true);setMsg('Importing inventory…')
  try{
   const {data:{user}}=await supabase.auth.getUser()
   let updated=0,inserted=0
   for(const r of rows){
    const {data:existing,error:findError}=await supabase.from('inventory_items').select('id,physical_qty').eq('code',r.code).eq('thickness',r.thickness).eq('location','Imported Master').maybeSingle()
    if(findError)throw findError
    const payload={...r,source_file:fileName,last_imported_at:new Date().toISOString(),approval_status:'Pending'}
    if(existing){
     const {error}=await supabase.from('inventory_items').update(payload).eq('id',existing.id);if(error)throw error;updated++
    }else{
     const {error}=await supabase.from('inventory_items').insert({...payload,physical_qty:null});if(error)throw error;inserted++
    }
   }
   await supabase.from('inventory_imports').insert({file_name:fileName,imported_by:user?.id||null,row_count:rows.length})
   setMsg(`Import complete: ${updated} updated, ${inserted} added, ${rows.length} total records.`)
  }catch(err){setMsg(`Import stopped: ${err.message}`)}finally{setBusy(false)}
 }

 return <><Header/><main className="container"><h1>Import Imported Excel</h1>
  <div className="card"><h2>Latest master inventory</h2><p>{fileName}</p><p>{msg}</p>
   <div className="actions"><label className="secondary" style={{padding:10,borderRadius:8,cursor:'pointer'}}>Choose a newer Excel file<input type="file" accept=".xlsx,.xls" onChange={chooseFile} style={{display:'none'}}/></label><button onClick={runImport} disabled={busy||!rows.length}>{busy?'Importing…':'Import to Supabase'}</button></div>
  </div>
  <div className="card" style={{overflowX:'auto'}}><h2>Preview ({rows.length} records)</h2><table><thead><tr><th>Code</th><th>Colour</th><th>Thickness</th><th>In Stock</th><th>To Be Cut</th><th>On Order</th><th>PO</th><th>Arrival</th></tr></thead><tbody>
   {rows.slice(0,200).map((r,i)=><tr key={i}><td><b>{r.code}</b></td><td>{r.description}</td><td>{r.thickness}</td><td>{r.expected_qty}</td><td>{r.to_be_cut}</td><td>{r.on_order}</td><td>{r.po_number||'—'}</td><td>{r.arrival_date_text||'—'}</td></tr>)}
  </tbody></table></div>
 </main></>
}
