import {useEffect, useState} from 'react';

export const tableNames = {
  'NC-Closed': 'Closed Reasons',
  'Interim Refund': 'Interim Refund Reasons',
  Refund: 'Refund Reasons',
  Research: 'Research Reasons',
};
const key = 'pi-reason-tables-v1';
const initial = {
  'NC-Closed': [
    {id:'demo-1', code:'DEMO-01', description:'Previously Identified', active:true},
    {id:'demo-2', code:'DEMO-02', description:'Not a Duplicate', active:true},
  ],
  'Interim Refund': [], Refund: [], Research: [],
};

export function readTables() {
  const raw = localStorage.getItem(key);
  return raw === null ? initial : JSON.parse(raw);
}

export function saveReason(user, stage, row, previous) {
  if (!canManage(user)) throw Error('You do not have permission to edit reasons.');
  const tables = readTables();
  const list = tables[stage];
  const code = row.code.trim();
  const description = row.description.trim();
  if (!code || !description) throw Error('Enter a reason code and description.');
  if (list.some(r => r.id !== previous?.id && r.code.toUpperCase() === code.toUpperCase())) {
    throw Error('This reason code is already in use in ' + tableNames[stage] + '.');
  }
  const current = list.find(r => r.id === previous?.id);
  if (previous && JSON.stringify(current) !== JSON.stringify(previous)) {
    throw Error('This reason changed in another tab. Close and reopen it to edit the latest version.');
  }
  const next = {id:previous?.id ?? crypto.randomUUID(), code, description, active:row.active};
  const updated = {...tables, [stage]:previous ? list.map(r=>r.id===next.id ? next : r) : [...list,next]};
  localStorage.setItem(key, JSON.stringify(updated));
  return updated;
}

// The existing demo session acts as an editor unless explicit permissions are supplied.
export function canManage(user) {
  return user?.permissions?.includes('manage-reasons') ?? (user?.demo === true);
}

export function useReasonTables(user) {
  const [tables,setTables] = useState(readTables);
  useEffect(()=>{
    function refresh(event) {
      if (!event.key || event.key===key) setTables(readTables());
    }
    window.addEventListener('storage',refresh);
    return ()=>window.removeEventListener('storage',refresh);
  },[]);
  function save(stage,row,previous) {
    setTables(saveReason(user,stage,row,previous));
  }
  return {tables,save,editable:canManage(user)};
}
