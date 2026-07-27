'use client'
import {useEffect,useMemo,useState} from 'react'
import Header from '../../components/Header'
import {createClient} from '../../lib/supabase'

const actionCards=[
 ['AI Colour Scanner','/scanner','Scan a bundle paper and confirm colour code, thickness and quantity.','◎','primary'],
 ['Material Deduction','/office','Record a material-use order and deduct sheets instantly for the whole team.','✂',''],
 ['Import Inventory Excel','/import','Preview and synchronize the customer inventory workbook.','⇩',''],
 ['Inventory Search','/inventory','Search by code, colour, thickness, rack or purchase order.','⌕',''],
 ['Team Chat','/chat','Secure real-time communication for authorized management roles.','◌',''],
 ['Cycle Count','/cycle-count','Record physical counts and immediately expose variances.','✓',''],
 ['Reports & CSV','/reports','Download clean Excel-ready inventory and audit files.','▤','']
]
export default function Dashboard(){
 const [items,setItems]=useState([]),[tx,setTx]=useState([]),[profile,setProfile]=useState({role:'warehouse',full_name:'Team member'}),[loading,setLoading]=useState(true);const supabase=createClient()
 useEffect(()=>{(async()=>{const {data:{user}}=await supabase.auth.getUser();if(!user){location.href='/login';return}const [{data:p},{data:i},{data:t}]=await Promise.all([supabase.from('profiles').select('role,full_name').eq('id',user.id).maybeSingle(),supabase.from('inventory_items').select('*'),supabase.from('inventory_transactions').select('*').order('created_at',{ascending:false}).limit(12)]);setProfile(p||{role:'warehouse',full_name:user.user_metadata?.full_name||'Team member'});setItems(i||[]);setTx(t||[]);setLoading(false)})()},[])
 const stats=useMemo(()=>{const counted=items.filter(i=>i.physical_qty!==null);const variance=counted.filter(i=>Number(i.physical_qty)!==Number(i.expected_qty));const low=items.filter(i=>Number(i.expected_qty)<20);const today=new Date().toDateString();const todayTx=tx.filter(x=>new Date(x.created_at).toDateString()===today);return{skus:items.length,stock:Math.round(items.reduce((s,i)=>s+Number(i.expected_qty||0),0)),counted:counted.length,variance:variance.length,accuracy:counted.length?Math.round((counted.length-variance.length)/counted.length*100):0,onOrder:Math.round(items.reduce((s,i)=>s+Number(i.on_order||0),0)),low:low.length,today:todayTx.length,received:todayTx.filter(x=>x.action==='receive').reduce((s,x)=>s+Number(x.quantity||0),0),removed:todayTx.filter(x=>x.action==='remove').reduce((s,x)=>s+Number(x.quantity||0),0)}},[items,tx])
 const topStock=useMemo(()=>[...items].sort((a,b)=>Number(b.expected_qty||0)-Number(a.expected_qty||0)).slice(0,6),[items]);const max=Math.max(...topStock.map(i=>Number(i.expected_qty||0)),1)
 if(loading)return <><Header/><main className="container"><div className="dashboard-skeleton">Loading live warehouse data…</div></main></>
 const first=(profile.full_name||'Team').split(' ')[0]
 return <><Header/><main className="container dashboard-page">
  <section className="dashboard-hero"><div><div className="hero-kicker">Live warehouse command centre</div><h1>Good day, {first}.</h1><p>Your inventory, colour scanning, office imports and team communication are connected in one place.</p><div className="hero-actions"><a href="/scanner"><button>Open AI Scanner</button></a><a href="/assistant"><button className="glass-button">Ask Inventory AI</button></a></div></div><div className="hero-status"><div className="live-dot"/>System live<div className="hero-role">{profile.role}</div></div></section>
  <section className="kpi-grid">
   {[['Total SKUs',stats.skus,'Active inventory lines','▦','blue'],['Office stock',stats.stock,'Expected sheets','▤','cyan'],['On order',stats.onOrder,'Incoming sheets','↗','purple'],['Low stock',stats.low,'Below 20 sheets','!','red'],['Accuracy',`${stats.accuracy}%`,'Counted inventory','✓','green'],['Today activity',stats.today,'Recorded movements','↻','orange']].map(([l,v,s,icon,tone])=><div className={`kpi-card ${tone}`} key={l}><div className="kpi-top"><span className="kpi-icon">{icon}</span><span className="trend-chip">Live</span></div><div className="kpi-value">{v}</div><div className="kpi-label">{l}</div><div className="kpi-sub">{s}</div></div>)}
  </section>
  <section className="dashboard-main-grid"><div>
   <div className="section-title"><div><div className="eyebrow">Work faster</div><h2>Quick actions</h2></div></div><div className="action-grid">{actionCards.map(([t,h,d,icon,type])=><a key={h} className={`action-card ${type}`} href={h}><span className="action-icon">{icon}</span><div><h3>{t}</h3><p>{d}</p></div><span className="action-arrow">→</span></a>)}</div>
   <div className="section-title"><div><div className="eyebrow">Audit trail</div><h2>Recent activity</h2></div><a href="/reports" className="text-link">View reports →</a></div><div className="card activity-card"><div className="table-wrap clean-table"><table><thead><tr><th>Time</th><th>Action</th><th>Code</th><th>Thickness</th><th>Qty</th><th>Employee</th></tr></thead><tbody>{tx.length?tx.map(x=><tr key={x.id}><td>{new Date(x.created_at).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}</td><td><span className={`pill ${x.action==='receive'?'match':x.action==='remove'?'short':'pending'}`}>{x.action}</span></td><td><b>{x.code||'—'}</b></td><td>{x.thickness||'—'}</td><td>{x.quantity||0}</td><td>{x.employee_name||'—'}</td></tr>):<tr><td colSpan="6" className="empty-state">No scanner transactions yet.</td></tr>}</tbody></table></div></div>
  </div><aside className="dashboard-side">
   <div className="card pulse-card"><div className="section-mini"><h3>Today’s movement</h3><span className="live-label">LIVE</span></div><div className="movement-row"><span className="movement-icon receive">↓</span><div><b>{stats.received}</b><small>Bundles received</small></div></div><div className="movement-row"><span className="movement-icon remove">↑</span><div><b>{stats.removed}</b><small>Bundles removed</small></div></div><div className="movement-row"><span className="movement-icon count">✓</span><div><b>{stats.counted}</b><small>Items counted</small></div></div></div>
   <div className="card chart-card"><div className="section-mini"><h3>Highest stock</h3><span>Sheets</span></div><div className="bar-chart">{topStock.map(i=><div className="bar-row" key={i.id||`${i.code}-${i.thickness}`}><div className="bar-label"><b>{i.code}</b><span>{i.description}</span></div><div className="bar-track"><i style={{width:`${Math.max(5,Number(i.expected_qty||0)/max*100)}%`}}/></div><strong>{Math.round(Number(i.expected_qty||0))}</strong></div>)}</div></div>
   <div className="card ai-insight"><div className="ai-orb">AI</div><div><h3>Inventory insight</h3><p>{stats.low?`${stats.low} SKUs are currently below 20 sheets. Review the low-stock report before the next order.`:'No low-stock items are currently detected.'}</p><a href="/assistant">Ask for details →</a></div></div>
  </aside></section>
 </main></>
}
