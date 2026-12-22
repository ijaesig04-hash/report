/* 일일 업무보고: 직원용 고정 주소의 비밀번호와 암호화 (daily.html · daily-view.html 공용)
   비밀번호는 어디에도 보내거나 저장하지 않는다. 비밀번호로 만든 값의 앞 절반은 서버에서 보고를 찾는 번호, 뒤 절반은 내용을 푸는 열쇠로만 쓴다. */
const DailyRoom=(()=>{
  'use strict';
  const API='https://bolidmvzzxdrlaiqkxdb.supabase.co/rest/v1/rpc/',PUB='sb_publishable_U8ldUXTo4fx_EXUFzJyJrw_dV9XINUh';
  const hex=u=>[...u].map(x=>x.toString(16).padStart(2,'0')).join(''),bytes=h=>Uint8Array.from(h.match(/../g),x=>parseInt(x,16));
  const rpc=async(name,body)=>{const q=await fetch(API+name,{method:'POST',headers:{apikey:PUB,'Content-Type':'application/json'},body:JSON.stringify(body)});if(!q.ok)throw Error('upload '+q.status);return q.json()};
  const key=(k,use)=>crypto.subtle.importKey('raw',bytes(k),'AES-GCM',false,[use]);
  const load=()=>{try{const r=JSON.parse(localStorage.getItem('s1-daily-room')||'null');return r&&/^[0-9a-f]{32}$/.test(r.id)&&/^[0-9a-f]{32}$/.test(r.key)?r:null}catch{return null}};
  const save=r=>{try{r?localStorage.setItem('s1-daily-room',JSON.stringify(r)):localStorage.removeItem('s1-daily-room');return true}catch{return false}};
  async function derive(pw){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw.trim().normalize('NFC')),'PBKDF2',false,['deriveBits']),b=hex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode('s1-daily-report/room/v1'),iterations:600000},k,256)));return {id:b.slice(0,32),key:b.slice(32)}}
  async function seal(obj,k){const iv=crypto.getRandomValues(new Uint8Array(12)),enc=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(k,'encrypt'),new TextEncoder().encode(JSON.stringify(obj)))),all=new Uint8Array(12+enc.length);all.set(iv);all.set(enc,12);
    return new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result.split(',')[1]);f.onerror=no;f.readAsDataURL(new Blob([all]))})}
  async function open(b64,k){const a=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:a.slice(0,12)},await key(k,'decrypt'),a.slice(12))))}
  const weak=pw=>{const t=pw.trim();return t.length<8||!/\d/.test(t)||!/[^\d\s]/.test(t)};
  return {hex,rpc,load,save,derive,seal,open,weak}})();
