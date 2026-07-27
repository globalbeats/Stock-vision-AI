'use client'
import {useMemo,useState} from 'react'
import Header from '../../components/Header'
import catalog from '../../data/color-catalog.json'

export default function Catalogue(){
 const [q,setQ]=useState(''),[family,setFamily]=useState('all'),[selected,setSelected]=useState(null)
 const shown=useMemo(()=>catalog.filter(c=>(family==='all'||c.family===family)&&`${c.code} ${c.name}`.toLowerCase().includes(q.toLowerCase())),[q,family])
 return <><Header/><main className="container catalogue-page"><div className="page-head"><div><div className="eyebrow">Visual colour library</div><h1>Visual Finish Catalogue</h1><p className="muted">Original demonstration swatches included for evaluation. Buyers can upload their own licensed catalogue images.</p></div><div className="catalogue-count"><b>{shown.length}</b><span>finishes shown</span></div></div>
 <div className="card catalogue-toolbar"><div className="search-field"><span>⌕</span><input placeholder="Search code or colour name…" value={q} onChange={e=>setQ(e.target.value)}/></div><select value={family} onChange={e=>setFamily(e.target.value)}><option value="all">All families</option><option>Wood</option><option>Solid</option><option>Granite</option><option>Metallic</option></select></div>
 <div className="catalogue-grid">{shown.map(c=><article className="finish-card" key={c.code} onClick={()=>setSelected(c)}><div className="finish-photo"><img src={`/catalogue/${c.code}.svg`} alt={`${c.code} ${c.name}`} loading="lazy"/><span className="family-badge">{c.family}</span><span className="zoom-badge">View</span></div><div className="finish-info"><div><span className="finish-code">{c.code}</span><h3>{c.name}</h3></div><a onClick={e=>e.stopPropagation()} href={`/inventory?search=${encodeURIComponent(c.code)}`} className="inventory-link">Inventory →</a></div></article>)}</div>
 {!shown.length&&<div className="card empty-state">No catalogue finish matches your search.</div>}
 {selected&&<div className="catalogue-modal" onClick={()=>setSelected(null)}><div className="catalogue-modal-card" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setSelected(null)}>×</button><img src={`/catalogue/${selected.code}.svg`} alt={`${selected.code} ${selected.name}`}/><div className="modal-copy"><div className="eyebrow">{selected.family} finish</div><h2>{selected.code} — {selected.name}</h2><p className="muted">Use the inventory link to see stock by thickness and location.</p><a href={`/inventory?search=${encodeURIComponent(selected.code)}`}><button>Find this finish in inventory</button></a></div></div></div>}
 </main></>
}
