/* 일일 업무보고: 직원 화면에 올리고 받는 곳 (daily.html · daily-view.html 공용)
   직원 화면은 비밀번호 없이 열린다(2026-12-25 사용자 결정: 간편함과 속도 우선, 비밀번호를 되살리지 말 것). 그래서 아래 ROOM은 비밀이 아니다.
   보고를 바꾸는 것은 올리기 열쇠(파트장 폰에만 있음)가 있어야 한다. */
const DailyRoom=(()=>{
  'use strict';
  const API='https://bolidmvzzxdrlaiqkxdb.supabase.co/rest/v1/rpc/',PUB='sb_publishable_U8ldUXTo4fx_EXUFzJyJrw_dV9XINUh';
  const hex=u=>[...u].map(x=>x.toString(16).padStart(2,'0')).join(''),bytes=h=>Uint8Array.from(h.match(/../g),x=>parseInt(x,16));
  const rpc=async(name,body)=>{const q=await fetch(API+name,{method:'POST',headers:{apikey:PUB,'Content-Type':'application/json'},body:JSON.stringify(body)});if(!q.ok)throw Error('upload '+q.status);return q.json()};
  const key=(k,use)=>crypto.subtle.importKey('raw',bytes(k),'AES-GCM',false,[use]);
  const ROOM={id:'7d1c5b90e2a84f36b8c0d95e1f27a643',key:'c40e9a7718f35d2ab6e1047fd3925b8c'};
  /* 마지막 보고 받기. 머리말 없는 GET이라 미리 묻는 왕복(CORS)이 없다. 화면이 열리자마자 보내 둔 요청(early)이 있으면 그것을 쓴다 */
  const nowUrl=since=>API+'daily_now?apikey='+PUB+(since?'&p_since='+encodeURIComponent(since):'');
  const now=async(since,early)=>{try{const q=await(early||fetch(nowUrl(since),{cache:'no-store'}));if(!q||!q.ok)throw 0;return await q.json()}catch{return rpc('daily_now',{p_since:since||null})}};
  /* 비밀번호로 잠가 올렸던 마지막 보고를 비밀번호 없는 곳으로 한 번 옮긴다(올리기 열쇠가 있는 폰에서만) */
  async function move(){try{const o=JSON.parse(localStorage.getItem('s1-daily-room')||'null'),code=localStorage.getItem('s1-daily-k');if(!o||!code)return false;const q=await rpc('daily_room_get',{p_id:o.id,p_since:null});if(q.s==='wait')return false;
    if(q.s==='ok')await rpc('daily_room_put',{p_code:code,p_id:ROOM.id,p_body:await seal(await open(q.body,o.key),ROOM.key)});localStorage.removeItem('s1-daily-room');return q.s==='ok'}catch{return false}}
  async function seal(obj,k){const iv=crypto.getRandomValues(new Uint8Array(12)),enc=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(k,'encrypt'),new TextEncoder().encode(JSON.stringify(obj)))),all=new Uint8Array(12+enc.length);all.set(iv);all.set(enc,12);
    return new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result.split(',')[1]);f.onerror=no;f.readAsDataURL(new Blob([all]))})}
  async function open(b64,k){const a=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:a.slice(0,12)},await key(k,'decrypt'),a.slice(12))))}
  return {hex,rpc,ROOM,now,move,seal,open}})();
