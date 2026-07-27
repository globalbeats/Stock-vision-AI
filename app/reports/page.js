'use client'
import {useEffect,useMemo,useState} from 'react'
import Header from '../../components/Header'
import {createClient} from '../../lib/supabase'

const safe=v=>String(v??'').replaceAll('"','""')
function toCsv(headers,rows){return '\ufeff'+[headers.map(h=>`"${safe(h.label)}"`).join(','),...rows.map(r=>headers.map(h=>`"${safe(h.value(r))}"`).join(','))].join('\r\n')}
function download(name,text){const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),300)}
const stamp=()=>new Date().toISOString().slice(0,10)
const inventoryHeaders=[
 {label:'Item Code',value:r=>r.code},{label:'Colour / Description',value:r=>r.description},{label:'Thickness',value:r=>r.thickness},{label:'Location',value:r=>r.location},{label:'In Stock',value:r=>r.expected_qty},{label:'Physical Count',value:r=>r.physical_qty},{label:'Variance',value:r=>r.physical_qty===null||r.physical_qty===undefined?'':Number(r.physical_qty)-Number(r.expected_qty||0)},{label:'To Be Cut',value:r=>r.to_be_cut},{label:'On Order',value:r=>r.on_order},{label:'PO Number',value:r=>r.po_number},{label:'Arrival Date',value:r=>r.arrival_date_text},{label:'Approval Status',value:r=>r.approval_status},{label:'Comments',value:r=>r.comments},{label:'Last Updated',value:r=>r.updated_at}
]
const txHeaders=[
 {label:'Date / Time',value:r=>r.created_at},{label:'Action',value:r=>r.action},{label:'Item Code',value:r=>r.code},{label:'Thickness',value:r=>r.thickness},{label:'Bundle Quantity',value:r=>r.quantity},{label:'Sheets per Bundle',value:r=>r.sheets_per_bundle},{label:'Total Sheets',value:r=>Number(r.quantity||0)*Number(r.sheets_per_bundle||0)},{label:'Employee',value:r=>r.employee_name},{label:'Order / PO',value:r=>r.order_number},{label:'From Location',value:r=>r.from_location},{label:'To Location',value:r=>r.to_location},{label:'Detected Text',value:r=>r.detected_text}
]
export default function Reports(){
 const s=createClient();const [items,setItems]=useState([]),[tx,setTx]=useState([])
 useEffect(()=>{Promise.all([s.from('inventory_items').select('*').order('code'),s.from('inventory_transactions').select('*').order('created_at',{ascending:false})]).then(([a,b])=>{setItems(a.data||[]);setTx(b.data||[])})},[])
 const low=useMemo(()=>items.filter(i=>Number(i.expected_qty)<20),[items]);const variances=useMemo(()=>items.filter(i=>i.physical_qty!==null&&i.physical_qty!==undefined&&Number(i.physical_qty)!==Number(i.expected_qty)),[items]);const m=useMemo(()=>({stock:items.reduce((x,i)=>x+Number(i.expected_qty||0),0),order:items.reduce((x,i)=>x+Number(i.on_order||0),0),variance:variances.length,low:low.length}),[items,low,variances])
 const exports=[
  ['Current Inventory','Complete office and warehouse inventory','inventory',items,inventoryHeaders],['Transaction History','Receive, remove and transfer audit trail','transactions',tx,txHeaders],['Low-Stock Report','Items below 20 sheets','low-stock',low,inventoryHeaders],['Variance Report','Expected versus physical differences','variances',variances,inventoryHeaders]
 ]
 return <><Header/><main className="container reports-page"><div className="page-head"><div><div className="eyebrow">Excel-ready exports</div><h1>Reports & Downloads</h1><p className="muted">Clean CSV files with fixed headings, UTF-8 support and dated filenames.</p></div></div>
 <div className="kpi-grid compact">{[['Expected stock',Math.round(m.stock),'Sheets'],['On order',Math.round(m.order),'Incoming'],['Open variances',m.variance,'Needs review'],['Low-stock SKUs',m.low,'Under 20'],['Transactions',tx.length,'Audit records']].map(([a,b,c])=><div className="kpi-card blue" key={a}><div className="kpi-value">{b}</div><div className="kpi-label">{a}</div><div className="kpi-sub">{c}</div></div>)}</div>
 <div className="section-title"><div><div className="eyebrow">Download centre</div><h2>Choose a CSV report</h2></div></div><div className="export-grid">{exports.map(([title,desc,file,rows,headers])=><div className="export-card" key={file}><div className="export-icon">CSV</div><div><h3>{title}</h3><p>{desc}</p><span>{rows.length} records</span></div><button onClick={()=>download(`StockVision_${file}_${stamp()}.csv`,toCsv(headers,rows))}>Download</button></div>)}</div>
 <div className="two-col"><div className="card"><div className="section-mini"><h3>Low stock preview</h3><span>{low.length} items</span></div><div className="table-wrap"><table><thead><tr><th>Code</th><th>Description</th><th>Thickness</th><th>Stock</th></tr></thead><tbody>{low.slice(0,20).map(i=><tr key={i.id}><td><b>{i.code}</b></td><td>{i.description}</td><td>{i.thickness}</td><td><span className="pill short">{i.expected_qty}</span></td></tr>)}</tbody></table></div></div><div className="card"><div className="section-mini"><h3>Recent transactions</h3><span>{tx.length} total</span></div><div className="table-wrap"><table><thead><tr><th>Date</th><th>Action</th><th>Code</th><th>Qty</th></tr></thead><tbody>{tx.slice(0,20).map(x=><tr key={x.id}><td>{new Date(x.created_at).toLocaleString()}</td><td><span className={`pill ${x.action==='receive'?'match':x.action==='remove'?'short':'pending'}`}>{x.action}</span></td><td>{x.code}</td><td>{x.quantity}</td></tr>)}</tbody></table></div></div></div>
 </main></>
}
