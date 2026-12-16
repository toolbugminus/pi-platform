import {label} from './data';
export const numericColumns=['id','duplicates','score','ai','risk','billed','paid'];
export const amountColumns=['risk','billed','paid'];
// Synthetic bill type codes for the existing demonstration records.
export function claimErrorCode(stage, code) {
  return stage === 'NC-Pending' ? '' : String(code ?? '').trim();
}
export function normalizeClaim(c){return {...c,errorCode:claimErrorCode(c.stage,c.errorCode),type:/^\d{3,4}$/.test(String(c.type))?String(c.type):c.id===123?'137':({Outpatient:'131',Inpatient:'111',Emergency:'131',Other:'141'}[c.type]||'131')}}
export function gridValue(c,k){return ({admit:'05/10/2024',discharge:'05/20/2024',agreement:'CityHospital-PayerA-2023',npi:'1234567890'})[k]??(k==='stage'?label(c.stage):c[k]??'')}
export function filterRows(rows,filters,except){return rows.filter(c=>Object.entries(filters).every(([k,values])=>k===except||values.includes(String(gridValue(c,k)))))}
export function sortRows(rows,[key,direction]){return [...rows].sort((a,b)=>{const av=gridValue(a,key),bv=gridValue(b,key);return (numericColumns.includes(key)?Number(av)-Number(bv):String(av).localeCompare(String(bv),undefined,{numeric:true}))*direction})}
export function lookupClaims(claims,query,field='all'){const q=query.trim().replace(/^#\s*/,'').toLowerCase();if(!q)return [];return claims.filter(c=>(field==='all'?['id','memberId','member','provider']: [field]).some(k=>String(c[k]??'').toLowerCase().includes(q)))}
export function pivotRows(rows,rowKey,columnKey,measure,aggregation){const rowNames=[...new Set(rows.map(c=>String(gridValue(c,rowKey))))].sort(),columnNames=columnKey?[...new Set(rows.map(c=>String(gridValue(c,columnKey))))].sort():['All claims'];const calc=list=>aggregation==='count'?list.length:!list.length?0:list.reduce((sum,c)=>sum+Number(gridValue(c,measure)||0),0)/(aggregation==='average'?list.length:1);return {columns:columnNames,rows:rowNames.map(name=>{const subset=rows.filter(c=>String(gridValue(c,rowKey))===name);return {name,values:columnNames.map(col=>calc(subset.filter(c=>!columnKey||String(gridValue(c,columnKey))===col))),total:calc(subset)}}),totals:columnNames.map(col=>calc(rows.filter(c=>!columnKey||String(gridValue(c,columnKey))===col))),total:calc(rows)}}
