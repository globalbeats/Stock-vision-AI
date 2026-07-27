'use client'
import {useEffect,useState} from 'react'
import {usePathname} from 'next/navigation'
import {createClient} from '../lib/supabase'
const links=[['Dashboard','/dashboard'],['Inventory','/inventory'],['Office Cutting','/office'],['Import','/import'],['AI Scan','/scanner'],['Assistant','/assistant'],['Chat','/chat'],['Cycle Count','/cycle-count'],['Approvals','/approvals'],['Reports','/reports'],['Catalogue','/catalogue']]
export default function Header(){
 const [open,setOpen]=useState(false),[profile,setProfile]=useState(null);const path=usePathname()
 useEffect(()=>{(async()=>{const s=createClient();const {data:{user}}=await s.auth.getUser();if(!user)return;const {data}=await s.from('profiles').select('full_name,role').eq('id',user.id).maybeSingle();setProfile(data||{full_name:user.user_metadata?.full_name||user.email,role:'warehouse'})})()},[])
 async function signOut(){try{await createClient().auth.signOut()}finally{location.href='/login'}}
 return <header><div className="nav-wrap"><a className="brand" href="/dashboard"><span className="brand-mark">SV</span><span>StockVision AI<small>SMART INVENTORY OPERATIONS</small></span></a><button className="mobile-toggle secondary" onClick={()=>setOpen(!open)}>{open?'Close':'Menu'}</button><nav className={`nav-links ${open?'open':''}`}>{links.map(([n,h])=><a className={path===h?'active':''} key={h} href={h}>{n}</a>)}<div className="nav-user"><span>{(profile?.full_name||'User').slice(0,1).toUpperCase()}</span><div><b>{profile?.full_name||'Signed in'}</b><small>{profile?.role||'warehouse'}</small></div></div><button className="signout" onClick={signOut}>Sign out</button></nav></div></header>
}
