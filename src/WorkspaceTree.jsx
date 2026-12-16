import React from 'react';

export default function WorkspaceTree({nodes, depth=0, expanded, activePath, onExpand, onSelect}){
  return nodes.map(n=>{
    const {path}=n;
    const expandable=!!n.items?.length;
    const isOpen=expanded.includes(path);
    const toggle=()=>onExpand(isOpen ? expanded.filter(x=>x!==path) : [...expanded,path]);
    return <React.Fragment key={path}>
      <div className={'node'+(activePath===path?' active':'')} style={{paddingLeft:4+depth*12}}>
        {expandable?<button type="button" className={'tiny '+(isOpen?'open':'closed')} aria-label={(isOpen?'Collapse ':'Expand ')+n.name} aria-expanded={isOpen} onClick={toggle}>{isOpen?'−':'+'}</button>:<span className="tiny blank" aria-hidden="true"/>}
        <button type="button" className="node-label" aria-current={activePath===path ? "page" : undefined} onClick={()=>{if(expandable&&!isOpen)toggle();onSelect(n)}}>{n.name}{n.count!=null?' ('+n.count+')':''}</button>
      </div>
      {expandable&&isOpen&&<div className="branch"><WorkspaceTree nodes={n.items} depth={depth+1} expanded={expanded} activePath={activePath} onExpand={onExpand} onSelect={onSelect}/></div>}
    </React.Fragment>;
  });
}
