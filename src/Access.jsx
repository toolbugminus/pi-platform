import React, {useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, Check, Eye, EyeOff, LogOut, Settings2, Plus} from 'lucide-react';
import App from './App';
import WorkspacePicker from './WorkspacePicker';
import './access.css';
const SESSION='pi-demo-session-v1', PREFS='pi-workspace-v1';
// Keep the original storage keys for workspace-specific queues and filters.
const solutionKeys = {
 'Non-Clinical (Data Mining)': 'Non-Clinical',
 'DRG Readmission': 'Collections',
};
function normalizeSolution(workspace) {
 if (!workspace || typeof workspace !== 'object') return workspace;
 const name = workspace.solution === 'Recovery' ? 'Collections' : workspace.solution;
 const solution = Object.keys(solutionKeys).find(label => solutionKeys[label] === name);
 return {...workspace, solution: solution || (name === 'Clinical' ? 'DRG' : name)};
}
const steps=[['solution','Choose solution','Which solution are you working with today?',['Non-Clinical (Data Mining)','DRG','COB','FWA','DRG Readmission','IBR','Future (Optional)']],['client','Choose client','Which client are you working with today?',['Client A','Client B','Client C','Client D','Client E']],['lifecycle','Choose claim lifecycle','Which part of the Claim Lifecycle are you working on today?',['Pre-Adjudication','Pre-Pay Review','Post-Adjudication Pre-Pay','Post-Pay','Enterprise']],['business','Choose line of business','Which line of business would you like to start with today?',['Medicaid','Medicare Advantage','Commercial','FEP','Med Gap','Self Employed']]];
const lifecycleDescriptions={'Pre-Adjudication':'Between the clearinghouse and adjudication engine.','Pre-Pay Review':'Early to mid adjudication, before pricing.','Post-Adjudication Pre-Pay':'After adjudication but before payment.','Post-Pay':'After the claim has been paid.','Enterprise':'Holistic visibility across all four positions, primarily for reporting.'};
const RECENTS='pi-recent-workspaces-v1';
const signature=w=>JSON.stringify(steps.map(([key])=>w[key]));
function recentWorkspaces(){const saved=read(localStorage,RECENTS);const current=read(localStorage,PREFS);const list=[...(Array.isArray(saved)?saved:[]),...(valid(current)?[current]:[])];return list.filter((w,i)=>valid(w)&&list.findIndex(x=>valid(x)&&signature(x)===signature(w))===i).slice(0,6)}
const blank={solution:'',client:'',lifecycle:'',business:'',markets:[]};
function read(store,key){try{const value=JSON.parse(store.getItem(key));if(key===RECENTS && Array.isArray(value)) return value.map(normalizeSolution);
if(key===PREFS&&value){if(value.lifecycle==='Prepay Review')value.lifecycle='Pre-Pay Review';if(value.lifecycle==='Post-Adjudication')value.lifecycle='Post-Adjudication Pre-Pay';if(value.lifecycle==='Recovery')value.lifecycle='';if(value.business==='Self-funded')value.business='Self-Funded';if(value.business==='Workers’ Comp'||value.business==="Workers’ Compensation")value.business='';return normalizeSolution(value)}return value}catch{return null}}
function valid(v){return v&&!['IBR','Future (Optional)'].includes(v.solution)&&steps.every(([key,,,opts])=>opts.includes(v[key]))}
function savedDraft(){const v=read(localStorage,PREFS);if(!v)return blank;return {...v,...Object.fromEntries(steps.map(([key,,,opts])=>[key,opts.includes(v[key])?v[key]:'']))}}
export default function Access(){
 const [session,setSession]=useState(()=>read(sessionStorage,SESSION));
 const [workspace,setWorkspace]=useState(()=>{const v=read(localStorage,PREFS);return valid(v)?v:null});
 const [screen,setScreen]=useState(()=>read(sessionStorage,SESSION)&&valid(read(localStorage,PREFS))?'app':read(sessionStorage,SESSION)?'workspace':'login');
 const [recent,setRecent]=useState(recentWorkspaces),[mode,setMode]=useState('recent');
 const [step,setStep]=useState(0),[draft,setDraft]=useState(()=>({...blank}));
 const [email,setEmail]=useState(()=>read(localStorage,'pi-demo-username')||'emily@example.com'),[password,setPassword]=useState(''),[show,setShow]=useState(false),[remember,setRemember]=useState(()=>Boolean(read(localStorage,'pi-demo-username'))),[code,setCode]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[account,setAccount]=useState(false);
 const title=useRef(null);
 useEffect(()=>{title.current?.focus();setError('')},[screen,mode]);
 function login(e){e.preventDefault();try{if(remember)localStorage.setItem('pi-demo-username',JSON.stringify(email));else localStorage.removeItem('pi-demo-username')}catch{}setPassword('');setScreen('verify');setCode('');setNotice('Use sample code 321628. This demo does not connect to SSO or an identity provider.')}
 function verify(e){e.preventDefault();if(code!=='321628'){setError('Enter the sample code 321628 to continue.');return}const next={name:'Emily Morgan',demo:true};setSession(next);try{sessionStorage.setItem(SESSION,JSON.stringify(next))}catch{}setScreen('workspace');setDraft({...blank});setMode('recent');setRecent(recentWorkspaces());setStep(0);setNotice('')}
 function openWorkspace(value){if(!valid(value))return;const existing=recent.find(w=>signature(w)===signature(value));const next={...value,id:existing?.id||value.id||Date.now().toString(),lastUsed:Date.now()};const list=[next,...recent.filter(w=>signature(w)!==signature(next))].slice(0,6);try{localStorage.setItem(PREFS,JSON.stringify(next));localStorage.setItem(RECENTS,JSON.stringify(list))}catch{}setRecent(list);setWorkspace(next);setScreen('app')}
 function complete(){openWorkspace({...draft,id:undefined})}
 function logout(){try{sessionStorage.removeItem(SESSION)}catch{}setSession(null);setPassword('');setCode('');setScreen('login');setAccount(false);setShow(false);setError('');setNotice('You have been logged out.');setStep(0)}
 if(screen==='app'&&session&&workspace)return <><App key={signature(workspace)} workspace={workspace} storageSolution={solutionKeys[workspace.solution] || workspace.solution} user={session} onLogout={logout}/><div className="access-switcher"><button type="button" className="access-switch-toggle" title="Change workspace" onClick={()=>{setDraft({...blank});setStep(0);setMode('recent');setRecent(recentWorkspaces());setScreen('workspace');setAccount(false)}}><Settings2 size={15}/> Workspace</button></div></>;

 return <main className="access-page">
 {screen==='login'?<section className="access-login" aria-labelledby="access-title"><img className="access-logo" src="/sol-mani-healthcare.png" alt="sol-mani healthcare"/><h1 ref={title} tabIndex={-1} id="access-title">Log in</h1><p className="access-subtitle">Use your credentials to access your workspace</p><form onSubmit={login}><label>Username<input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Password<div className="access-password"><input type={show?'text':'password'} autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter any demo password" required/><button type="button" aria-label={show?'Hide password':'Show password'} onClick={()=>setShow(!show)}>{show?<EyeOff size={16}/>:<Eye size={16}/>}</button></div></label><div className="access-login-options"><label><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/>Remember username</label><button type="button" className="access-link" onClick={()=>setNotice('This is demo access. Enter any password, then use verification code 321628.')}>Forgot password?</button></div><button className="access-primary" type="submit">Log in</button></form><div className="access-divider"><span/>or<span/></div><button className="access-secondary" onClick={()=>{setScreen('verify');setCode('');setNotice('SSO demonstration only. Use sample verification code 321628.')}}>Log in with SSO</button><p className="access-demo">Demo access only. Do not enter a real password.</p><p className="access-notice" role="status">{notice}</p></section>
 :screen==='verify'?<section className="access-verify" aria-labelledby="access-title"><div className="access-verified"><Check size={20}/></div><h1 ref={title} tabIndex={-1} id="access-title">Verify your account</h1><p className="access-subtitle">Enter your six-digit verification code.</p><form onSubmit={verify}><label>Verification code<input className="access-code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))} maxLength={6} pattern="[0-9]{6}" required aria-describedby="demo-code access-error"/></label><p id="demo-code" className="access-demo">Demo code: <strong>321628</strong>. No message has been sent.</p><p id="access-error" className="access-error" role="alert">{error}</p><div className="access-actions"><button type="button" className="access-secondary" onClick={()=>setScreen('login')}><ArrowLeft size={14}/>Back</button><button className="access-primary" type="submit">Verify<ArrowRight size={14}/></button></div></form><p className="access-notice">{notice}</p></section>
 :<WorkspacePicker recent={recent} workspace={workspace} mode={mode} setMode={setMode} steps={steps} draft={draft} setDraft={setDraft} step={step} setStep={setStep} onOpen={openWorkspace} onComplete={complete} onBack={()=>workspace?setScreen('app'):logout()} titleRef={title}/>}

 </main>
}
