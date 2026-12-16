import React,{useState} from 'react';
import {ArrowDown,ArrowUp,ArrowUpDown,Plus,Pencil,Search,ListFilter} from 'lucide-react';
import {GridDialog} from './GridTools';
import {tableNames} from './reasonStore';
import './reason-tables.css';

const columns = [['code','Reason Code'],['description','Reason Description'],['active','Status']];
const status = row => row.active ? 'Active' : 'Inactive';

function ReasonEditor({stage,previous,onSave,onClose}) {
  const [draft,setDraft] = useState(previous ?? {code:'',description:'',active:true});
  const [error,setError] = useState('');
  const ready = draft.code.trim() && draft.description.trim();
  function submit(e) {
    e.preventDefault();
    if (!ready) return;
    try { onSave(draft,previous); onClose(); }
    catch (err) { setError(err.message); }
  }
  return <GridDialog title={previous?'Edit reason':'Add reason'} onClose={onClose}>
    <form onSubmit={submit}>
      <h4 className="reason-context">{tableNames[stage]}</h4>
      <label className="form-field">Reason Code *
        <input className="full-input" autoFocus required value={draft.code}
          onChange={e=>{setError('');setDraft({...draft,code:e.target.value})}}/>
      </label>
      <label className="form-field">Reason Description *
        <textarea required rows={3} value={draft.description}
          onChange={e=>setDraft({...draft,description:e.target.value})}/>
      </label>
      <label className="form-field">Status
        <select value={status(draft)} onChange={e=>setDraft({...draft,active:e.target.value==='Active'})}>
          <option>Active</option><option>Inactive</option>
        </select>
      </label>
      {error && <p className="reason-error" role="alert">{error}</p>}
      <div className="grid-dialog-actions">
        <button type="button" onClick={onClose}>Cancel</button>
        <button className="primary" disabled={!ready}>{previous?'Save changes':'Add reason'}</button>
      </div>
    </form>
  </GridDialog>
}

function ReasonTable({stage,rows,editable,save,flash}) {
  const [query,setQuery] = useState('');
  const [filter,setFilter] = useState('All');
  const [[sort,direction],setSort] = useState(['code',1]);
  const [editor,setEditor] = useState(null);
  const [error,setError] = useState('');
  const results = rows.filter(row=>(filter==='All'||status(row)===filter) &&
    (row.code+' '+row.description).toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b)=>direction*(sort==='active' ? Number(b.active)-Number(a.active)
      : a[sort].localeCompare(b[sort],undefined,{numeric:true,sensitivity:'base'})));
  function commit(row,previous) {
    save(stage,row,previous);
    setError('');
    flash(previous?'Reason updated':'Reason added');
  }
  function clear(){setQuery('');setFilter('All')}
  return <>
    <div className="reason-tools">
      <label className="reason-search"><Search size={16}/>
        <input type="search" aria-label="Search reasons" placeholder="Search code or description" value={query} onChange={e=>setQuery(e.target.value)}/>
      </label>
      <select aria-label="Filter by status" value={filter} onChange={e=>setFilter(e.target.value)}>
        <option value="All">All statuses</option><option>Active</option><option>Inactive</option>
      </select>
      <span className="muted" role="status">{results.length} of {rows.length} reasons</span>
      <div className="grow"/>
      {editable ? <button className="button primary" onClick={()=>setEditor({})}><Plus size={16}/>Add reason</button> : <span>Read only</span>}
    </div>
    {error && <p role="alert" className="reason-error">{error}</p>}
    <div className="reason-scroll"><table aria-label={tableNames[stage]}>
      <thead><tr>{columns.map(([key,name])=>{
        const Icon = key!==sort ? ArrowUpDown : direction===1 ? ArrowUp : ArrowDown;
        return <th key={key} aria-sort={sort!==key?'none':direction===1?'ascending':'descending'}>
          <button onClick={()=>setSort([key,key===sort?-direction:1])}>{name}<Icon size={14}/></button>
        </th>
      })}<th>Actions</th></tr></thead>
      <tbody>{results.map(row=><tr key={row.id}>
        <td><strong>{row.code}</strong></td><td>{row.description}</td>
        <td><span className={'reason-badge '+(row.active?'enabled':'')}>{status(row)}</span></td>
        <td>{editable && <div className="reason-actions">
          <button aria-label={'Edit '+row.code} onClick={()=>setEditor({previous:row})}><Pencil size={14}/>Edit</button>
          <button aria-label={(row.active?'Deactivate ':'Activate ')+row.code} onClick={()=>{
            try {commit({...row,active:!row.active},row)} catch(err){setError(err.message)}
          }}>{row.active?'Deactivate':'Activate'}</button>
        </div>}</td>
      </tr>)}
      {!results.length && <tr><td colSpan={4} className="reason-empty">
        <ListFilter size={22}/><strong>{rows.length?'No matching reasons':'No reasons added yet'}</strong>
        {rows.length?<button className="button" onClick={clear}>Clear filters</button>:
          <span>Active reasons will appear in Change Status for {stage==='NC-Closed'?'Closed':stage}.</span>}
      </td></tr>}</tbody>
    </table></div>
    {rows.some(row=>/^DEMO-/i.test(row.code)) && <p className="muted">Codes beginning with DEMO- are temporary examples, not approved business codes.</p>}
    {editor && editable && <ReasonEditor stage={stage} previous={editor.previous} onSave={commit} onClose={()=>setEditor(null)}/>}
  </>
}

export default function ReasonTables({model,flash}) {
  const [stage,setStage] = useState('NC-Closed');
  return <div className="reason-master">
    <div className="tabs" role="group" aria-label="Reason tables">
      {Object.entries(tableNames).map(([key,name])=><button key={key} className={stage===key?'active':''}
        aria-pressed={stage===key} onClick={()=>setStage(key)}>{name}</button>)}
    </div>
    <ReasonTable key={stage} stage={stage} rows={model.tables[stage]} editable={model.editable} save={model.save} flash={flash}/>
  </div>
}
