'use client'
import {useState} from 'react'
import {createClient} from '../../lib/supabase'

export default function Login(){
 const supabase=createClient()
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[name,setName]=useState('')
 const [mode,setMode]=useState('login'),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false),[show,setShow]=useState(false)
 async function submit(e){
  e.preventDefault();setBusy(true);setMsg('')
  const result=mode==='login'
   ? await supabase.auth.signInWithPassword({email,password})
   : await supabase.auth.signUp({email,password,options:{data:{full_name:name}}})
  setBusy(false)
  if(result.error)setMsg(result.error.message)
  else if(mode==='login')location.href='/dashboard'
  else setMsg('Account created. Check your email if confirmation is enabled, then sign in.')
 }
 return <main className="auth-page">
  <section className="auth-showcase">
   <div className="auth-brand"><span className="brand-mark large">SV</span><div><b>StockVision AI</b><small>SMART INVENTORY OPERATIONS</small></div></div>
   <div className="auth-copy"><span className="hero-kicker">One system. One live inventory.</span><h1>Smarter warehouse control from receiving to reporting.</h1><p>Scan colour codes, read quantities from bundle papers, keep office inventory synchronized and communicate with the management team in real time.</p></div>
   <div className="auth-feature-grid">
    <div><span>◉</span><b>AI colour scan</b><small>Detect code, thickness and quantity.</small></div>
    <div><span>↻</span><b>Live Supabase sync</b><small>Every authorized device sees updates.</small></div>
    <div><span>▤</span><b>Accurate reports</b><small>Inventory, low stock and history CSVs.</small></div>
    <div><span>✦</span><b>Management chat</b><small>Boss, manager, office and supervisor.</small></div>
   </div>
   <div className="auth-team"><span>Commercial demo</span><div>Configure employee names and roles after installation. No customer or workplace data is included.</div></div>
  </section>
  <section className="auth-form-side">
   <form className="auth-card" onSubmit={submit}>
    <div className="auth-mobile-brand"><span className="brand-mark">SV</span><b>StockVision AI</b></div>
    <div className="eyebrow">Secure team access</div>
    <h2>{mode==='login'?'Welcome back':'Create your account'}</h2>
    <p className="muted">{mode==='login'?'Sign in to open your live warehouse dashboard.':'Use your work email to join the inventory system.'}</p>
    {mode==='signup'&&<div className="form-row"><label>Full name</label><input autoComplete="name" value={name} onChange={e=>setName(e.target.value)} placeholder="Your full name" required/></div>}
    <div className="form-row"><label>Work email</label><input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@company.com" required/></div>
    <div className="form-row"><div className="label-line"><label>Password</label><span>Minimum 6 characters</span></div><div className="password-wrap"><input type={show?'text':'password'} autoComplete={mode==='login'?'current-password':'new-password'} minLength="6" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" required/><button type="button" className="password-toggle" onClick={()=>setShow(!show)}>{show?'Hide':'Show'}</button></div></div>
    {msg&&<div className={`notice ${msg.toLowerCase().includes('created')?'':'danger-notice'}`}>{msg}</div>}
    <button className="auth-primary" disabled={busy}>{busy?'Please wait…':mode==='login'?'Sign in to StockVision AI':'Create account'}</button>
    <button type="button" className="auth-switch" onClick={()=>{setMode(mode==='login'?'signup':'login');setMsg('')}}>{mode==='login'?'New employee? Create an account':'Already registered? Back to sign in'}</button>
    <div className="auth-secure">🔒 Secure authentication powered by Supabase</div>
   </form>
  </section>
 </main>
}
