import React,{useEffect,useRef,useState} from 'react';
import {ChevronDown,LogOut} from 'lucide-react';
import './profile.css';
export default function ProfileMenu({name='Emily Morgan',onLogout}){
 const [open,setOpen]=useState(false);const ref=useRef(null),trigger=useRef(null),action=useRef(null);
 useEffect(()=>{if(!open)return;action.current?.focus();function outside(e){if(!ref.current?.contains(e.target))setOpen(false)}function keys(e){if(e.key==='Escape'){setOpen(false);trigger.current?.focus()}}document.addEventListener('pointerdown',outside);document.addEventListener('keydown',keys);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',keys)}},[open]);
 return <div className="profile-menu" ref={ref} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}><button ref={trigger} className="profile-trigger" aria-label={'Account menu for '+name} aria-expanded={open} aria-controls="profile-actions" onClick={()=>setOpen(!open)}><img src="/profile-avatar.svg" alt="" className="profile-avatar"/><span>{name}</span><ChevronDown size={14}/></button>{open&&<div id="profile-actions" className="profile-actions"><div className="profile-identity"><strong>{name}</strong><small>PI Platform</small></div><button ref={action} onClick={()=>{setOpen(false);onLogout()}}><LogOut size={16}/>Log out</button></div>}</div>
}
