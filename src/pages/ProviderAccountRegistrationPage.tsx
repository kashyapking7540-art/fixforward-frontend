import {useState,type FormEvent} from "react";
import {Link} from "react-router-dom";
import {identityApi} from "../api/client";
import {useAuth} from "../auth/AuthContext";

export function ProviderAccountRegistrationPage(){
 const {token}=useAuth();
 const [fullName,setFullName]=useState("");
 const [email,setEmail]=useState("");
 const [phoneNumber,setPhoneNumber]=useState("");
 const [password,setPassword]=useState("");
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [busy,setBusy]=useState(false);
 if(token)return <main className="auth-main"><p>You are signed in. <Link to="/provider">Go to your provider workspace</Link>.</p></main>;
 async function submit(event:FormEvent){
  event.preventDefault();setError("");setNotice("");setBusy(true);
  try{
   const result=await identityApi.registerProvider({fullName,email:email.trim(),password,phoneNumber:phoneNumber.trim()||undefined});
   setNotice(result.message);
  }catch(e){setError(e instanceof Error?e.message:"Unable to create provider account.");}
  finally{setBusy(false);}
 }
 return <main className="auth-page">
  <section className="auth-aside"><div className="brand light"><span className="brand-mark">F</span><span>fixforward</span></div><div><p className="eyebrow">PROVIDER SIGNUP</p><h1>Bring your repair business to FixForward.</h1><p className="auth-copy">Create a provider login, then submit your business profile for review.</p></div><span className="aside-foot">Repair smarter. Choose better. Waste less.</span></section>
  <section className="auth-main"><form className="auth-card" onSubmit={submit}>
   <p className="eyebrow">PROVIDER ACCOUNT</p><h2>Create a provider account</h2><p className="muted">Use these credentials to sign in to the provider workspace.</p>
   {error&&<div role="alert" className="alert">{error}</div>}
   {notice&&<div role="status" className="success-alert">{notice} <Link to="/login">Sign in</Link>, then register your business profile.</div>}
   <label>Full name<input required maxLength={100} value={fullName} onChange={e=>setFullName(e.target.value)} autoComplete="name"/></label>
   <label>Email address<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email"/></label>
   <label>Phone number <span className="muted">(optional)</span><input inputMode="numeric" pattern="[0-9]{10,15}" value={phoneNumber} onChange={e=>setPhoneNumber(e.target.value)} autoComplete="tel"/></label>
   <label>Password<input type="password" required minLength={8} maxLength={72} value={password} onChange={e=>setPassword(e.target.value)} autoComplete="new-password"/></label>
   <button className="primary-button" disabled={busy}>{busy?"Creating account…":"Create provider account"}</button>
   <p className="muted">After signing in, submit your business profile. It will be pending until an administrator reviews it.</p>
   <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
   <p className="auth-switch">Looking for a customer account? <Link to="/register">Register as a customer</Link></p>
  </form></section>
 </main>;
}
