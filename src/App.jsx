import ReasonTables from './ReasonTables';
import {useReasonTables, readTables} from './reasonStore';
import {destinations, reasonsFor, applyDisposition, queueClaims, withQueueCounts} from './nonClinicalStatus';

import React,{useEffect,useMemo,useState} from 'react';
import WorkspaceTree from './WorkspaceTree';
import {workspaceNavigation, identificationQueues} from './workspaceNavigation';
import MasterDashboard,{DashboardFilters} from './MasterDashboard';
import {dashboardRows,workspaceKey} from './dashboardModel';
import ProfileMenu from './ProfileMenu';
import {ColumnFilter,ClaimLookup,PivotView} from './GridTools';
import {claimErrorCode,normalizeClaim,gridValue,filterRows,sortRows} from './gridModel';
import CobWorkspace from './CobWorkspace';
import MemberIntake,{intakeQueues} from './MemberIntake';
import{Home,Bot,BookOpen,Bell,Eye,Settings,ChevronDown,ChevronRight,PanelLeftClose,PanelLeftOpen,Search,Columns3,ChartNoAxesCombined,MoreVertical,ArrowUpDown,FileText,Plus,X,ArrowLeft,ArrowRight,Send,FileSearch,Download,CheckCircle2,Filter,Table2}from'lucide-react';
import{categories,statuses,label,money,seed,matches,cols as allColumns,initial}from'./data';
const STORE='pi-platform-state-v1';
const postPayColumns = allColumns.filter(([key]) => key !== 'release');

function loadWorkspace(storeKey, workspaceId, navigation, columns) {
  const fresh = {...initial(), ...navigation.defaults, workspaceId};
  try {
    const scoped = localStorage.getItem(storeKey);
    const saved = JSON.parse(scoped ?? localStorage.getItem(STORE));
    if (!Array.isArray(saved?.claims) || (!scoped && saved.workspaceId !== workspaceId)) return fresh;
    return {...fresh, ...saved, ...navigation.restore(saved), workspaceId,
      hidden: (saved.hidden ?? []).map(key => key === 'rarc' ? 'errorCode' : key),
      sort: columns.some(([key]) => key === saved.sort?.[0]) ? saved.sort : fresh.sort,
      claims: saved.claims.map(normalizeClaim), query: ''};
  } catch {
    return fresh;
  }
}
const tabs=['AI Audit Overview','Claim Review','Supporting Documents','Review History'];
const groups=['Claim Details','Payment','Member','Provider','DOS','UB-HCFA','DX','Supporting Documents','Case Hits','Related Encounters','DRG'];
function Btn({children,onClick,Icon,primary=false,disabled=false,active=false}){return <button disabled={disabled} className={'button'+(primary?' primary':'')+(active?' selected-control':'')} onClick={onClick}>{Icon&&<Icon size={15}/>} {children}</button>}
function Chip({status}){return <span className="chip"><i/>{label(status)}</span>}
function Analytics({data,open,toggle}){const providers=[...new Set(data.map(c=>c.provider))].sort((a,b)=>data.filter(c=>c.provider===b).length-data.filter(c=>c.provider===a).length).slice(0,5),pc=providers.map(n=>data.filter(c=>c.provider===n).length),types=[...new Set(data.map(c=>c.type))].sort(),tc=types.map(n=>data.filter(c=>c.type===n).length),max=Math.max(16,...pc),tm=Math.max(25,...tc);return <section className="analytics"><button className="collapse" onClick={toggle}>{open?'Collapse':'Expand'} <ChevronDown size={13}/></button>{open&&<div className="charts"><div><h4>Claims by Provider</h4><div className="bars">{providers.map((n,i)=><div className="bar-row" key={n}><span>{n}</span><div className="bar-track"><i className={i===0?'strong':''} style={{width:(pc[i]/max*100)+'%'}}/></div><b>{pc[i]}</b></div>)}</div><div className="axis"><span>0</span><span>{Math.round(max/4)}</span><span>{Math.round(max/2)}</span><span>{Math.round(max*3/4)}</span><span>{max}</span></div><div className="axis-caption">Claim count</div></div><div><h4>Claims by Bill Type</h4><small>Claim count</small><div className="columns">{types.map((n,i)=><div className="column" key={n}><div className="column-space"><b>{tc[i]}</b><i className={i===0?'strong':''} style={{height:(tc[i]/tm*100)+'%'}}/></div><span>{n}</span></div>)}</div></div></div>}</section>}
function Popup({title,onClose,children,actions}){return <div className="overlay" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><div className="popup" role="dialog" aria-label={title}><header><h3>{title}</h3><button onClick={onClose}><X size={18}/></button></header><section>{children}</section>{actions&&<footer>{actions}</footer>}</div></div>}
function NonClinicalStatusDialog({targets, onClose, onConfirm, getReasons}) {
  const [stage, setStage] = useState('');
  const [code, setCode] = useState('');
  const [notes, setNotes] = useState('');
  const options = stage ? getReasons(stage) : [];
  const reason = options.find(option => option.code === code);
  const count = targets.length;
  const eligible = targets.filter(c => c.stage !== stage).length;
  const valid = eligible > 0 && destinations.includes(stage) && !!reason;
  function confirm() {
    if (valid) onConfirm(stage, reason, notes);
  }
  return <Popup title="Change Status" onClose={onClose} actions={<>
    <Btn onClick={onClose}>Cancel</Btn>
    <Btn primary disabled={!valid} onClick={confirm}>Change Status</Btn>
  </>}>
    {count > 1 && <div className="form-field"><strong>{count} claims selected</strong></div>}
    {stage && eligible<count && <p role="status" className="muted">
      {eligible ? eligible+' will change. ' : ''}{count-eligible} already in {label(stage)}.
    </p>}
    <label className="form-field">New Status *
      <select required autoFocus value={stage} onChange={e=>{setStage(e.target.value);setCode('')}}>
        <option value="" disabled>Select a status</option>
        {destinations.map(value=><option key={value} value={value}>{label(value)}</option>)}
      </select>
    </label>
    <label className="form-field">Reason / Code *
      <select required disabled={!options.length} value={reason ? code : ""} onChange={e=>setCode(e.target.value)}>
        <option value="" disabled>{!stage ? 'Select a status first' : options.length ? 'Select a reason' : 'No active reasons. Check Management Tables.'}</option>
        {options.map(item=><option key={item.code} value={item.code}>{item.code} · {item.description}</option>)}
      </select>
    </label>
    <label className="form-field">Notes (optional)
      <textarea rows={4} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Add reviewer comments"/>
    </label>
  </Popup>
}
function download(name,text){const u=URL.createObjectURL(new Blob([text],{type:'text/plain'}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
export default function App({workspace,storageSolution=workspace?.solution,onLogout,user}){
const reasonModel = useReasonTables(user);
const cols = workspace?.lifecycle === 'Post-Pay' ? postPayColumns : allColumns;
// Old sessions and saved queues may contain filters for unavailable columns.
function restoreColumnFilters(filters) {
  return Object.fromEntries(Object.entries(filters || {}).filter(([key]) =>
    cols.some(([column]) => column === key)));
}
const scope=workspaceKey({...workspace,solution:storageSolution}),storeKey=STORE+':'+scope,queueKey='pi-saved-queues-v1:'+scope;
const navigation=useMemo(()=>workspaceNavigation(workspace?.solution),[workspace?.solution]);
const readDashboard=()=>{try{return JSON.parse(localStorage.getItem('pi-dashboard-v1:'+scope))||{}}catch{return {}}};
const [dashboardFilters,setDashboardFilters]=useState(()=>readDashboard().filters||{}),[generated,setGenerated]=useState(()=>readDashboard().generated||null),[queueName,setQueueName]=useState(''),[queueError,setQueueError]=useState(''),[editingQueue,setEditingQueue]=useState(null);
const [savedQueues,setSavedQueues]=useState(()=>{try{const v=JSON.parse(localStorage.getItem(queueKey));return Array.isArray(v)?v:[]}catch{return []}});
function updateQueues(next){try{localStorage.setItem(queueKey,JSON.stringify(next));setSavedQueues(next);return true}catch{setQueueError('Unable to save in this browser. Free storage space and try again.');return false}}
function showDashboard(){setColumnFilters({});setFilterColumn(null);setPivot(false);change({module:'Master Dashboard',claimId:null,selected:[],page:1})}
function generate(){setGenerated({name:'Generated Grid',filters:structuredClone(dashboardFilters)});setColumnFilters({});setPivot(false);change({module:'Generated',claimId:null,page:1,selected:[]})}
function openSaved(q){setGenerated(q);setDashboardFilters(q.filters);setColumnFilters(restoreColumnFilters(q.columns));setPivot(false);change({module:'Generated',claimId:null,page:1,selected:[]})}
function queueDialog(q){setEditingQueue(q||null);setQueueName(q?.name||'');setQueueError('');setModal('saveQueue')}
function saveQueue(){const name=queueName.trim();if(!name){setQueueError('Enter a work queue name.');return}if(savedQueues.some(q=>q.id!==editingQueue?.id&&q.name.toLowerCase()===name.toLowerCase())){setQueueError('A work queue with this name already exists.');return}const next=editingQueue?{...editingQueue,name}:{id:crypto.randomUUID(),name,filters:structuredClone(dashboardFilters),columns:structuredClone(columnFilters)};if(!updateQueues(editingQueue?savedQueues.map(q=>q.id===next.id?next:q):[...savedQueues,next]))return;if(!editingQueue||generated?.id===next.id)setGenerated(next);setModal('');flash(editingQueue?'Work queue renamed':'Work queue saved')}

const [errorCode,setErrorCode]=useState('');
const [mixedCodes,setMixedCodes]=useState(false);
const [s,setS]=useState(()=>loadWorkspace(storeKey,workspace?.id,navigation,cols)),[modal,setModal]=useState(''),[toast,setToast]=useState(''),[newStage,setNewStage]=useState('NC-Findings'),[reason,setReason]=useState(''),[note,setNote]=useState(''),[chatText,setChatText]=useState(''),[last,setLast]=useState(null),[columnFilters,setColumnFilters]=useState(()=>restoreColumnFilters(readDashboard().columns)),[filterColumn,setFilterColumn]=useState(null),[pivot,setPivot]=useState(false),[openParts,setOpenParts]=useState(['Claim Details']),[diffOnly,setDiffOnly]=useState(false),[menu,setMenu]=useState(false);
useEffect(()=>{try{localStorage.setItem('pi-dashboard-v1:'+scope,JSON.stringify({filters:dashboardFilters,generated,columns:columnFilters}))}catch{}},[dashboardFilters,generated,columnFilters,scope]);
useEffect(()=>{try{localStorage.setItem(storeKey,JSON.stringify(s))}catch(e){console.warn(e)}},[s]);
function change(v){setS(p=>({...p,...v}))}
function flash(t){setToast(t);setTimeout(()=>setToast(''),3200)}
const claim=s.claims.find(c=>c.id===s.claimId);
function nav(node) {
  setColumnFilters({});
  setFilterColumn(null);
  setPivot(false);
  setLast(null);
  setGenerated(null);
  change(navigation.select(node,s.queue,intakeQueues));
}
const isDataMining = workspace?.solution === 'Non-Clinical (Data Mining)';
const treeNodes = useMemo(()=>isDataMining ? withQueueCounts(navigation.nodes,s.claims) : navigation.nodes,
  [isDataMining,navigation,s.claims]);
const queueNode = navigation.find(s.queue);
const queueRecords = useMemo(()=>{
  if (s.module==='Generated') return dashboardRows(s.claims,dashboardFilters);
  if (isDataMining) return queueClaims(s.claims,s.stage,queueNode);
  return s.claims.filter(c=>(!categories.includes(s.queue)||c.category===s.queue)&&c.stage===s.stage);
},[s.claims,s.queue,s.stage,s.module,dashboardFilters,queueNode,isDataMining]);
const queueTitle = isDataMining && s.stage!=='NC-Pending' ? label(s.stage) : s.queue;
const records=useMemo(()=>sortRows(filterRows(queueRecords,columnFilters),s.sort),[queueRecords,columnFilters,s.sort]);

function applyColumnFilter(key,values){setColumnFilters(p=>{const next={...p};if(values===null)delete next[key];else next[key]=values;return next});change({page:1,selected:[]});setFilterColumn(null);setLast(null)}
const pmax=Math.max(1,Math.ceil(records.length/s.perPage)),page=Math.min(pmax,s.page),view=records.slice((page-1)*s.perPage,page*s.perPage),visibleColumns=cols.filter(c=>!s.hidden.includes(c[0]));
const chartData=records;
function openClaim(id,tab='AI Audit Overview'){change({claimId:id,tab,duplicate:321});window.scrollTo(0,0)}

const statusTargets = modal==='disposition'
  ? claim ? [claim] : records.filter(c=>s.selected.includes(c.id))
  : [];
function changeDisposition(stage, reason, notes) {
  const eligible = statusTargets.filter(c=>c.stage!==stage);
  if (!eligible.length || !destinations.includes(stage)) return;
  try {
    const current = reasonsFor(stage,readTables()).find(r=>r.code===reason.code);
    if (!current || current.description!==reason.description) {
      flash('This reason changed. Select an active reason before continuing.');
      return;
    }
    const destination = navigation.find(label(stage));
    const activePath = destination?.path ?? queueNode?.path;
    const next = applyDisposition(s,eligible,stage,current,notes,activePath,user.name);
    // Do not report success if the browser cannot persist the transition.
    localStorage.setItem(storeKey,JSON.stringify(next));
    setS(next);
  } catch {
    flash('Could not save the status change. Check browser storage and try again.');
    return;
  }
  if (s.module!=='Generated') setColumnFilters({});
  setFilterColumn(null);
  setLast(null);
  setModal('');
  flash('Moved ' + eligible.length + (eligible.length === 1 ? ' claim' : ' claims') + ' to ' + label(stage));
}
function statusDialog(){if(!claim&&!s.selected.length){flash('Select at least one claim');return}if(isDataMining){setModal('disposition');return}const targets=claim?[claim]:s.claims.filter(c=>s.selected.includes(c.id));
  const codes=new Set(targets.map(c=>c.errorCode));
  setMixedCodes(codes.size>1);
  setErrorCode(codes.size===1 ? targets[0].errorCode : '');
  setNewStage('NC-Findings');setReason('');setModal('status')}
function moveClaims(){const ids=claim?[claim.id]:s.selected;setS(p=>({...p,claims:p.claims.map(c=>ids.includes(c.id)?{...c,stage:newStage,
  errorCode:claimErrorCode(newStage,mixedCodes && !errorCode.trim() ? c.errorCode : errorCode),
  notes:reason?[...c.notes,{text:reason,at:new Date().toLocaleString()}]:c.notes,history:[{message:'Changed status to '+label(newStage),at:new Date().toLocaleString()},...c.history]}:c),stage:p.module==='Generated'?p.stage:newStage,selected:[],page:1}));setModal('');flash('Moved '+ids.length+' claim(s) to '+label(newStage))}
function onSelect(e,id){if(e.shiftKey&&last!==null){const ids=view.map(c=>c.id),a=ids.indexOf(last),b=ids.indexOf(id);if(a!==-1&&b!==-1){change({selected:[...new Set([...s.selected,...ids.slice(Math.min(a,b),Math.max(a,b)+1)])]});return}}change({selected:e.ctrlKey||e.metaKey?(s.selected.includes(id)?s.selected.filter(x=>x!==id):[...s.selected,id]):s.selected.length===1&&s.selected[0]===id?[]:[id]});setLast(id)}
function val(c,k){if(k==='id')return <button className="link" onClick={e=>{e.stopPropagation();openClaim(c.id)}}>{c.id}</button>;if(k==='duplicates')return <button type="button" className="expand" aria-expanded={s.rows.includes(c.id)} aria-label={(s.rows.includes(c.id)?'Collapse':'Expand')+' duplicates for claim '+c.id} onClick={e=>{e.stopPropagation();change({rows:s.rows.includes(c.id)?s.rows.filter(x=>x!==c.id):[...s.rows,c.id]})}}>{s.rows.includes(c.id)?<ChevronDown size={13}/>:<ChevronRight size={13}/>} {c.duplicates}</button>;if(k==='release')return <span className={c.release==='24:00'||c.release==='48:00'?'red':''}>⌛ {c.release}</span>;if(k==='score')return c.score.toFixed(2);if(k==='errorCode')return c.errorCode?<span className="error-code" title={c.errorCode}>{c.errorCode}</span>:null;if(k==='stage')return <Chip status={c.stage}/>;if(['risk','billed','paid'].includes(k))return money(c[k]);if(k==='admit')return '05/10/2024';if(k==='discharge')return '05/20/2024';if(k==='agreement')return 'CityHospital-PayerA-2023';if(k==='npi')return '1234567890';return gridValue(c,k)??'—'}
function exportCSV(){const body=[visibleColumns.map(x=>x[1]).join(','),...records.filter(c=>!s.selected.length||s.selected.includes(c.id)).map(c=>visibleColumns.map(([k])=>'"'+String(gridValue(c,k)).replaceAll('"','""')+'"').join(','))].join('\n');download('claims-demo.csv',body);flash('CSV exported')}
function ask(value){const q=(value||chatText).trim();if(!q)return;const a=/duplicate|related|match/i.test(q)?'Claim #'+claim.id+' has '+claim.duplicates+' matching related claims. Claim #321 shows prior paid amount $18,500. Verify member ID, dates of service and bill type.':/paid|payment/i.test(q)?'The base claim was paid '+money(claim.paid)+'. The matching claim has a prior payment of $18,500. Review remittance advice for potential overlap.':/document|evidence/i.test(q)?'Review the Original Claim Form, Remittance Advice and Medical Record Summary under Supporting Documents.':'Please verify corrected billing, the billed amount and supporting documentation before making a decision. This is a deterministic demonstration response, not a real AI model.';change({chat:[...s.chat,{role:'user',text:q},{role:'assistant',text:a}]});setChatText('')}
const cobQueue=s.module==='Claims'&&identificationQueues.includes(s.queue);
const intakeQueue=s.module==='Claims'&&intakeQueues.includes(s.queue);
const activeNode=navigation.paths.get(s.activePath);
const trail=s.module==='Settings'?['Management Tables']:s.module==='Master Dashboard'?['Master Dashboard']:s.module==='Generated'?['Master Dashboard',generated?.name||'Generated Grid']:s.module==='Guidelines'?['Guidelines']:s.module==='Claims'&&isDataMining&&s.stage!=='NC-Pending'?
  (activeNode?.stage===s.stage ? activeNode.labels : ['Audit',workspace.solution,label(s.stage)])
  :s.module==='Claims'&&activeNode&&(activeNode.name!==s.queue||['Dups','Open/Case Hits'].includes(activeNode.name))?activeNode.labels:intakeQueue?['Pre Audit','Validation','Member Validation',s.queue.startsWith('CMS')?'CMS':'Commercial',s.queue]:cobQueue?['Audit','COB/TPL','Member Identification',s.queue]:['Audit',workspace?.solution || 'Non-Clinical (Data Mining)',label(s.stage),...(activeNode?.breadcrumb || ['Dups',s.queue])];
return <div className="app"><div className="top"><button className="brand" onClick={()=>change({module:'Claims',claimId:null})}><img className="platform-logo" src="/sol-mani-healthcare.png" alt="sol-mani healthcare"/></button><nav className="crumb">{trail.map((n,i)=><React.Fragment key={i}>{i>0&&<ChevronRight size={12}/>}<button onClick={()=>s.module==='Generated'?(i===0?showDashboard():change({claimId:null})):s.module==='Master Dashboard'?showDashboard():change({module:'Claims',claimId:null})}>{n}</button></React.Fragment>)}</nav><ProfileMenu name={user?.name} onLogout={onLogout}/></div>
<div className="layout"><div className="rail">{s.collapsed&&s.module!=='Guidelines'&&<button type="button" className="workspace-expand" title="Expand workspace navigation" aria-label="Expand workspace navigation" onClick={()=>change({collapsed:false})}><PanelLeftOpen size={19}/></button>}{[[ChartNoAxesCombined,'Master Dashboard'],[Home,'Claims'],[Bot,'AI'],[BookOpen,'Guidelines'],[Bell,'Notifications'],[Eye,'Pre Audit'],[Settings,'Settings']].map(([Icon,n])=><button key={n} title={n==='Settings'?'Management Tables':n} className={s.module===n?'active':''} onClick={()=>{if(n==='AI'){if(claim)change({chatOpen:!s.chatOpen});else flash('Open a claim to access the assistant')}else if(n==='Notifications')flash('No new notifications');else if(n==='Master Dashboard')showDashboard();else change({module:n==='Pre Audit'?'Claims':n,claimId:null})}}><Icon size={19}/></button>)}</div>
{s.module==='Guidelines'?<div className="guidelines"><aside><h3>Guidelines</h3>{['Clinical','CHF','Sepsis','Medical Necessity','Investigational Services','Medical','Reimbursements','72 Hour Rule','Vent 96 Hour','Duplicates','Global','Bundling','NCD','LCD'].map(n=><button key={n} className={n===s.guideline?'active':''} onClick={()=>change({guideline:n})}>{n}</button>)}</aside><main><div className="toolbar"><input placeholder="Search within document"/><Btn onClick={()=>download('guideline-demo.txt','Illustrative '+s.guideline+' reference. Not clinical guidance.')} Icon={Download}>Export</Btn></div><article><small>Guidelines / Clinical / {s.guideline}</small><h1>{s.guideline==='CHF'?'Acute Congestive Heart Failure':s.guideline}</h1><div className="warning">Reference example, not verified clinical policy.</div><h2>Criteria and requirements</h2><p>Demonstration content requires client policy approval before clinical use.</p><h3>Major Criteria</h3><ul><li>Paroxysmal nocturnal dyspnea</li><li>Orthopnea</li><li>Pulmonary rales / crackles</li><li>Elevated jugular venous pressure</li><li>Pulmonary edema on chest X-ray</li></ul><h3>Minor Criteria</h3><ul><li>Bilateral leg edema</li><li>Nocturnal cough</li><li>Dyspnea on ordinary exertion</li><li>Hepatomegaly</li><li>Pleural effusion</li></ul><p>Guideline reference: illustrative prototype only.</p></article></main></div>:<>
<aside className={'sidebar'+(s.collapsed?' collapsed':'')}><div className="side-title"><h3 className="sidebar-client">{s.collapsed?'':workspace?.client||'Demo client'}</h3><button onClick={()=>change({collapsed:!s.collapsed})}>{s.collapsed?<PanelLeftOpen size={16}/>:<PanelLeftClose size={16}/>}</button></div>{!s.collapsed&&<><div className="workspace"><span>{workspace?.lifecycle||'Pre Adjudication'}</span><span>{workspace?.business||'Commercial'}</span></div><button className={'dashboard-nav '+(s.module==='Master Dashboard'?'active':'')} onClick={showDashboard}><ChartNoAxesCombined size={17}/>Master Dashboard</button><div className="saved-queues"><h4>Saved Work Queues</h4>{!savedQueues.length&&<p className="muted">Save a generated grid to add a queue.</p>}{savedQueues.map(q=><div key={q.id} className={'saved-queue-row '+(s.module==='Generated'&&generated?.id===q.id?'active':'')}><button title={q.name} onClick={()=>openSaved(q)}>{q.name}</button><button aria-label={'Rename '+q.name} onClick={()=>queueDialog(q)}>✎</button><button aria-label={'Delete '+q.name} onClick={()=>{setEditingQueue(q);setQueueError('');setModal('deleteQueue')}}>×</button></div>)}</div><div className="tree"><WorkspaceTree nodes={treeNodes} expanded={s.expanded} activePath={s.module==='Claims'?s.activePath:null} onExpand={expanded=>change({expanded})} onSelect={nav}/></div></>}</aside>
<main className="main">{s.module==='Master Dashboard'?<MasterDashboard claims={s.claims} workspace={workspace} filters={dashboardFilters} onFilters={setDashboardFilters} onGenerate={generate}/>:s.module==='Settings'?<><h1>Management Tables</h1><ReasonTables model={reasonModel} flash={flash}/><Btn onClick={()=>{localStorage.removeItem(storeKey);setS({...initial(),...navigation.defaults,workspaceId:workspace?.id})}} Icon={CheckCircle2}>Reset demo preferences</Btn></>:intakeQueue?<MemberIntake key={s.queue} queue={s.queue}/>:cobQueue?<CobWorkspace key={s.queue} queue={s.queue}/>:claim?<><div className="detail-title"><button className="back" onClick={()=>change({claimId:null})}><ArrowLeft size={18}/></button><h1>Claim #{claim.id}</h1><Chip status={claim.stage}/><div className="grow"/><Btn Icon={Plus} onClick={()=>{setNote('');setModal('note')}}>Add Notes</Btn><Btn primary onClick={statusDialog}>Change Status</Btn></div>
<div className="summary">{[['Provider',claim.provider],['Member',claim.member+' · '+claim.memberId],['Dates of service','May 10–20, 2024'],['Billed',money(claim.billed)],['Paid',money(claim.paid)],['Risk',money(claim.risk)],['Related claims',claim.duplicates+' duplicates']].map(([n,v])=><div key={n}><small>{n}</small><b>{v}</b></div>)}</div>
<div className="tabs">{tabs.map(t=><button key={t} className={s.tab===t?'active':''} onClick={()=>change({tab:t})}>{t}</button>)}</div>
<div className="detail-layout"><section className="detail-content">{s.tab==='AI Audit Overview'?<><div className="warning"><b>Review Needed · Potential duplicate billing</b><p>{claim.duplicates} related claims match the member, provider and dates of service.</p></div><h4>Audit Results</h4><div className="audit-results">{[['Policy','Policy is Active'],['Duplicate','Review Needed'],['COB','No Issues Found'],['Contract','No Issues Found']].map(([k,v])=><div key={k}><small>{k}</small><b className={k==='Duplicate'?'orange':''}>{v}</b></div>)}</div><h4>AI Findings</h4><b>Matching claim information</b><p>Claim #{claim.id} shares member {claim.memberId}, {claim.provider} and service dates May 10–20, 2024 with related claims. Claim #321 has a prior payment of $18,500. Confirm whether billing is duplicated or corrected.</p><div className="finding"><b>Billed difference: +$500 · $25,000 versus $24,500</b><p>Bill type: 137 vs 131 · Base paid: {money(claim.paid)} · Related paid: $18,500</p></div><h4>What the auditor should verify</h4><ul><li>Confirm corrected billing and reconcile the submitted service lines.</li><li>Validate the billed difference and earlier payment.</li><li>Review supporting evidence before assigning final status.</li></ul><Btn primary onClick={()=>change({tab:'Claim Review'})}>View Claim Review</Btn></>:
s.tab==='Claim Review'?<><div className="warning"><b>Potential duplicate billing · {claim.duplicates} related claims with matching member and service information.</b><div className="signals"><div><b>Matching Attributes</b><p>✓ Member ID {claim.memberId}</p><p>✓ Provider {claim.provider}</p><p>✓ Service dates</p></div><div><b>Differences Detected</b><p>⚠ Bill type 137 vs 131</p><p>⚠ Billed amount $25,000 vs $24,500</p><p>⚠ Paid amount $0 vs $18,500</p></div><div><b>Needs Review</b><p>Verify corrected billing</p><button className="link" onClick={()=>change({tab:'Supporting Documents'})}>Examine documents</button></div></div></div><h4>Claim Comparison</h4><div className="table-scroller"><table className="compare"><thead><tr><th>Field</th><th>Base claim #{claim.id}</th>{matches.slice(0,claim.duplicates).map(d=><th key={d.id} onClick={()=>change({duplicate:d.id})} className={s.duplicate===d.id?'highlight':''}>Claim #{d.id}{s.duplicate===d.id?' · Selected':''}</th>)}</tr></thead><tbody>{[['Status',label(claim.stage)],['Member',claim.member],['Provider',claim.provider],['Dates of service','May 10–20, 2024'],['Bill type','137'],['Billed amount',money(claim.billed)],['Paid amount',money(claim.paid)],['Payment date','—']].filter(([n])=>!diffOnly||['Bill type','Billed amount','Paid amount','Payment date'].includes(n)).map(([n,v])=><tr key={n}><td>{n}</td><td>{v}</td>{matches.slice(0,claim.duplicates).map(d=><td className={s.duplicate===d.id?'highlight':''} key={d.id}>{n==='Status'?'Paid':n==='Member'?claim.member:n==='Provider'?claim.provider:n==='Dates of service'?'May 10–20, 2024':n==='Bill type'?d.billType:n==='Billed amount'?money(d.billed):n==='Paid amount'?money(d.paid):'Jun 01, 2024'}</td>)}</tr>)}</tbody></table></div><div className="detail-subhead"><h4>Detailed Comparison</h4><label><input type="checkbox" checked={diffOnly} onChange={e=>setDiffOnly(e.target.checked)}/> Differences only</label></div><div className="mini-tabs">{matches.slice(0,claim.duplicates).map(d=><button className={s.duplicate===d.id?'active':''} onClick={()=>change({duplicate:d.id})} key={d.id}>#{d.id}</button>)}</div>{groups.map(n=><div className="accordion" key={n}><button onClick={()=>setOpenParts(openParts.includes(n)?openParts.filter(x=>x!==n):[...openParts,n])}>{openParts.includes(n)?'⌄':'›'}　{n}</button>{openParts.includes(n)&&<div className="two-col"><div><b>Base Claim #{claim.id}</b><p>Provider type: Facility</p><p>Bill type: 137</p><p>Billed: {money(claim.billed)}</p><p>Paid: {money(claim.paid)}</p></div><div><b>Duplicate #{s.duplicate}</b><p>Provider type: Facility</p><p>Bill type: {matches.find(x=>x.id===s.duplicate)?.billType}</p><p>Billed: {money(matches.find(x=>x.id===s.duplicate)?.billed)}</p><p>Paid: {money(matches.find(x=>x.id===s.duplicate)?.paid)}</p></div></div>}</div>)}</>:
s.tab==='Supporting Documents'?<><h3>Supporting Documents</h3><p className="muted">Illustrative documents associated with claim #{claim.id}.</p>{['Original Claim Form.pdf','Remittance Advice.pdf','Medical Record Summary.pdf'].map(n=><button className="document" key={n} onClick={()=>setModal('doc')}><FileText size={25}/><span><b>{n}</b><small>Demo placeholder · Not a real patient record</small></span><ArrowRight size={16}/></button>)}</>:<><h3>Review History</h3><p className="muted">All review updates are saved in your browser.</p><div className="timeline">{claim.history.map((h,i)=><div key={i}>
  <b>{h.message}</b>
  {h.previousStage ? <>
    <span>Reason: {h.reasonCode} · {h.reasonDescription}</span>
    {h.notes && <span style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>Notes: {h.notes}</span>}
    <small>{h.reviewer} · <time dateTime={h.at}>{new Date(h.at).toLocaleString()}</time></small>
  </> : <small>{h.at}</small>}
</div>)}</div><h4>Reviewer Notes</h4>{claim.notes.length?claim.notes.map((n,i)=><div className="document" key={i}><span>{n.text}<small>{n.at}</small></span></div>):<p>No notes yet.</p>}<Btn Icon={Plus} onClick={()=>{setNote('');setModal('note')}}>Add note</Btn></>}</section>
<aside className={'chat-panel'+(!s.chatOpen?' narrow':'')}><div className="chat-heading">{s.chatOpen?<div><b>AI Investigation Assistant</b><small>Claim #{claim.id} · Current claim context</small></div>:null}<button onClick={()=>change({chatOpen:!s.chatOpen})}>{s.chatOpen?'›':<Bot size={19}/>}</button></div>{s.chatOpen&&<><div className="chat-log">{s.chat.map((m,i)=><div className={'message '+m.role} key={i}><small>{m.role==='assistant'?'✦ AI Assistant':'You'}</small><p>{m.text}</p></div>)}</div><div className="suggestions">{['Explain duplicate matches','Compare payments','What evidence is needed?'].map(q=><button key={q} onClick={()=>ask(q)}>{q}</button>)}</div><form className="chat-compose" onSubmit={e=>{e.preventDefault();ask()}}><input placeholder="Ask about this claim..." value={chatText} onChange={e=>setChatText(e.target.value)}/><button><Send size={16}/></button></form><small className="disclaimer">Simulated assistant · Demo data only</small></>}</aside></div></>:
<>{s.module==='Generated'&&<div className="generated-context"><div className="dashboard-actions"><button className="back dashboard-back" aria-label="Back to Dashboard" title="Back to Dashboard" onClick={showDashboard}><ArrowLeft size={18}/></button><Btn primary onClick={()=>queueDialog(null)}>Save as Work Queue</Btn><strong>{records.length} matching claims</strong></div><DashboardFilters filters={dashboardFilters} onChange={filters=>{setDashboardFilters(filters);change({page:1,selected:[]})}}/><p>Live queue criteria. Changes to claim status are reflected immediately.</p></div>}<div className="queue-header"><h1>{s.module==='Generated'?(generated?.name||'Generated Grid'):queueTitle}</h1><div className="toolbar workqueue-toolbar"><div className="grow"/><Btn Icon={Columns3} onClick={()=>setModal('columns')}>Column Settings</Btn><Btn Icon={Search} primary onClick={()=>setModal('lookup')}>Claims Lookup</Btn><Btn Icon={Table2} active={pivot} onClick={()=>setPivot(!pivot)}>Pivot table</Btn><div className="menu"><Btn Icon={MoreVertical} onClick={()=>setMenu(!menu)}/>{menu&&<div className="menu-items"><button onClick={()=>{setMenu(false);exportCSV()}}>Export CSV</button><button onClick={()=>{setMenu(false);localStorage.removeItem(storeKey);setS({...initial(),...navigation.defaults,workspaceId:workspace?.id})}}>Reset demo</button></div>}</div></div></div> <div className="active-column-filters">{Object.keys(columnFilters).length>0&&<><span>Column filters:</span>{Object.entries(columnFilters).map(([key,values])=><button key={key} aria-label={'Clear '+cols.find(c=>c[0]===key)?.[1]+' filter'} onClick={()=>applyColumnFilter(key,null)}>{cols.find(c=>c[0]===key)?.[1]} · {values.length} values ×</button>)}<button onClick={()=>{setColumnFilters({});change({page:1,selected:[]})}}>Clear all filters</button></>}</div>{pivot?<PivotView cols={cols} rows={records} onClose={()=>setPivot(false)}/>:<> {s.selected.length>0&&<div className="filters selection-toolbar"><b>{s.selected.length} selected</b><span>Shift-click to select a range</span><Btn primary onClick={statusDialog}>Change Status</Btn><Btn onClick={()=>change({selected:[]})}>Clear</Btn></div>}<div className="table-scroller"><table className="claims-table"><colgroup>{visibleColumns.map(([k,n,w])=><col style={{width:w}} key={k}/>)}</colgroup><thead><tr>{visibleColumns.map(([k,n])=><th key={k} aria-sort={s.sort[0]===k?(s.sort[1]===1?'ascending':'descending'):'none'}><div className="grid-column-head"><button className={k==='errorCode'?'grid-sort error-code-sort':'grid-sort'} aria-label={'Sort '+n} onClick={()=>change({sort:[k,s.sort[0]===k?-s.sort[1]:1]})}>{n}<ArrowUpDown size={12}/></button><button className={columnFilters[k]?'filter-active':''} aria-label={'Filter '+n} aria-haspopup="dialog" aria-expanded={filterColumn?.[0]===k} aria-controls={filterColumn?.[0]===k?'column-filter-dropdown':undefined} onClick={e=>setFilterColumn(filterColumn?.[0]===k?null:[k,n,e.currentTarget])}><Filter size={12}/></button></div></th>)}</tr></thead><tbody>{view.map(c=><React.Fragment key={c.id}><tr onClick={e=>onSelect(e,c.id)} className={[s.selected.includes(c.id)?'selected':'',s.rows.includes(c.id)?'duplicate-parent-open':''].filter(Boolean).join(' ')}>{visibleColumns.map(([k])=><td key={k} className={k==='id'?'base-claim-id-cell':undefined}>{val(c,k)}</td>)}</tr>{s.rows.includes(c.id)&&matches.slice(0,c.duplicates).map((m,i,list)=>{
  const child={...c,errorCode:m.errorCode??'',type:m.billType,billed:m.billed,paid:m.paid};
  return <tr className={'duplicate-child'+(i===list.length-1?' duplicate-last':'')} key={c.id+'-D'+(i+1)}>
    {visibleColumns.map(([k])=><td key={k} className={k==='id'?'duplicate-id-cell':undefined}>
      {k==='id'?<div className="duplicate-claim-id"><span className="duplicate-connector" aria-hidden="true"/><button className="link" title={'Review related claim #'+m.id} onClick={()=>{openClaim(c.id,'Claim Review');change({duplicate:m.id})}}>{c.id}-D{i+1}</button></div>:k==='duplicates'?'—':val(child,k)}
    </td>)}
  </tr>;
})}</React.Fragment>)}{!view.length&&<tr><td className="empty" colSpan={visibleColumns.length}>No claims match this queue and column filters. Clear filters to see more.</td></tr>}</tbody></table></div><div className="pagination"><span>Per page</span><select value={s.perPage} onChange={e=>change({perPage:Number(e.target.value),page:1})}>{[10,20,50,100].map(n=><option key={n}>{n}</option>)}</select><span>Showing {records.length?(page-1)*s.perPage+1:0} to {Math.min(page*s.perPage,records.length)} out of {records.length}</span><div className="grow"/><button disabled={page===1} onClick={()=>change({page:page-1})}>‹</button>{Array.from({length:Math.min(5,pmax)},(_,i)=>i+1).map(n=><button key={n} className={page===n?'active':''} onClick={()=>change({page:n})}>{n}</button>)}{pmax>5&&<><span>…</span><button onClick={()=>change({page:pmax})}>{pmax}</button></>}<button disabled={page===pmax} onClick={()=>change({page:page+1})}>›</button></div></>}</>}</main></>}</div>
{modal==='saveQueue'&&<Popup title={editingQueue?'Rename Work Queue':'Save as Work Queue'} onClose={()=>setModal('')} actions={<><Btn onClick={()=>setModal('')}>Cancel</Btn><Btn primary onClick={saveQueue}>Save</Btn></>}><label className="form-field">Work queue name<input autoFocus maxLength={80} value={queueName} onChange={e=>setQueueName(e.target.value)}/></label><p>Dashboard criteria and current column filters are saved for this workspace.</p>{queueError&&<p role="alert">{queueError}</p>}</Popup>}
{modal==='deleteQueue'&&<Popup title="Delete Work Queue" onClose={()=>setModal('')} actions={<><Btn onClick={()=>setModal('')}>Cancel</Btn><Btn primary onClick={()=>{if(updateQueues(savedQueues.filter(q=>q.id!==editingQueue.id))){if(generated?.id===editingQueue.id)setGenerated({...generated,id:null,name:'Generated Grid'});setModal('');flash('Work queue deleted')}}}>Delete</Btn></>}><p>Delete “{editingQueue?.name}”? Claim records will be retained.</p>{queueError&&<p role="alert">{queueError}</p>}</Popup>}
{toast&&<div className="toast"><CheckCircle2 size={16}/>{toast}<button onClick={()=>setToast('')}>×</button></div>}
{modal==='columns'&&<Popup title="Column Settings" onClose={()=>setModal('')} actions={<><Btn onClick={()=>change({hidden:[]})}>Show All</Btn><Btn primary onClick={()=>setModal('')}>Done</Btn></>}><p className="muted">Select visible columns. Your preference is saved automatically.</p><div className="checkboxes">{cols.map(([k,n])=><label key={k}><input type="checkbox" checked={!s.hidden.includes(k)} onChange={e=>change({hidden:e.target.checked?s.hidden.filter(x=>x!==k):[...s.hidden,k]})}/>{n}</label>)}</div></Popup>}
{modal==='lookup'&&<ClaimLookup claims={s.claims} onClose={()=>setModal('')} onOpen={id=>{setModal('');openClaim(id)}}/>}
{filterColumn&&<ColumnFilter key={filterColumn[0]} column={filterColumn} anchor={filterColumn[2]} rows={queueRecords} filters={columnFilters} onClose={()=>setFilterColumn(null)} onApply={values=>applyColumnFilter(filterColumn[0],values)} onSort={direction=>{change({sort:[filterColumn[0],direction],page:1});setFilterColumn(null)}}/>}
{modal==='disposition'&&<NonClinicalStatusDialog targets={statusTargets}
  onClose={()=>setModal('')} onConfirm={changeDisposition} getReasons={stage=>reasonsFor(stage,reasonModel.tables)}/>}
{modal==='status'&&<Popup title="Change Claim Status" onClose={()=>setModal('')} actions={<><Btn onClick={()=>setModal('')}>Cancel</Btn><Btn primary onClick={moveClaims}>Save Status</Btn></>}><label className="form-field">Destination<select value={newStage} onChange={e=>setNewStage(e.target.value)}>{statuses.map(st=><option key={st} value={st}>{label(st)}</option>)}</select></label>{newStage!=='NC-Pending'&&<label className="form-field">Error Code (optional)<input className="full-input" value={errorCode} onChange={e=>setErrorCode(e.target.value)} placeholder={mixedCodes?'Leave blank to keep individual codes':'Enter error code'}/></label>}<label className="form-field">Review reason<textarea rows="4" value={reason} onChange={e=>setReason(e.target.value)} placeholder="Reviewer comments or disposition..."/></label></Popup>}
{modal==='note'&&<Popup title="Add Reviewer Note" onClose={()=>setModal('')} actions={<><Btn onClick={()=>setModal('')}>Cancel</Btn><Btn primary disabled={!note.trim()} onClick={()=>{setS(p=>({...p,claims:p.claims.map(c=>c.id===claim.id?{...c,notes:[...c.notes,{text:note,at:new Date().toLocaleString()}],history:[{message:'Reviewer note added',at:new Date().toLocaleString()},...c.history]}:c)}));setModal('');flash('Note saved')}}>Save Note</Btn></>}><textarea className="full-input" rows="6" value={note} onChange={e=>setNote(e.target.value)} placeholder="Enter review notes"/></Popup>}
{modal==='doc'&&<Popup title="Supporting Document Preview" onClose={()=>setModal('')}><div className="document-preview"><FileText size={35}/><h3>Demonstration document</h3><p>Claim #{claim?.id} · {claim?.member}</p><p>Provider: {claim?.provider}</p><p>Fictional placeholder only. No actual PHI is stored.</p></div></Popup>}
</div>}
