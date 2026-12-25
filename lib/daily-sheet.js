/* 일일 업무보고 — 현황판 칸을 누르면 열리는 상세 화면 (daily.html · daily-view.html 공용)
   sec = {n:'처리중 VOC', count:'7건', note:'', groups:[{h:'27호', items:[{t:'제목', s:'설명', tag:'처리중', hot:1}]}], pic:'이미지 주소'} */
/* VOC 한 건 = {c:'27호', st:'ing' 처리중 | 'todo' 미처리(접촉 전), at:'2026-12-22T17:00' 다음 처리 일시(시각이 없으면 날짜만)}
   처리 지연은 저장하지 않고 볼 때마다 지금 시각과 비교한다. 날짜만 있으면 그날이 지나야 지연 */
const dailyVoc=(()=>{
  'use strict';
  const due=v=>v.at?new Date(v.at.length>10?v.at:v.at+'T23:59:59'):null,late=(v,now=new Date())=>v.st==='ing'&&!!v.at&&due(v)<now;
  const when=v=>{if(!v.at)return '';const [,m,d]=v.at.slice(0,10).split('-').map(Number);return `${m}/${d}${v.at.length>10?' '+v.at.slice(11,16):''}`};
  const car=v=>v.c||'차량 미확인';
  /* 급한 것만 차량별로 묶는다: [{c,k:'미처리'|'처리 지연',n,at:[...]}] */
  const urgent=(L,now)=>{const m=new Map();for(const v of L||[]){const k=v.st==='todo'?'미처리':late(v,now)?'처리 지연':'';if(!k)continue;const q=car(v)+k,g=m.get(q)||{c:car(v),k,n:0,at:[]};g.n++;if(k!=='미처리')g.at.push(when(v));m.set(q,g)}
    const no=c=>parseInt(c)||999;return [...m.values()].sort((a,b)=>(a.k==='미처리'?0:1)-(b.k==='미처리'?0:1)||no(a.c)-no(b.c))};
  /* 경광등 그림. 현황판(캔버스)과 화면(SVG)이 같은 모양을 쓴다 */
  const SIREN=['M6 18v-5a6 6 0 0 1 12 0v5z','M5 19.5h14a1 1 0 0 1 1 1V22H4v-1.5a1 1 0 0 1 1-1z','M11 1h2v3.6h-2z','M3.2 5.6l1.4-1.4 2.5 2.5-1.4 1.4z','M20.8 5.6l-1.4-1.4-2.5 2.5 1.4 1.4z'];
  const mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
  function siren(){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('class','dv-s');s.setAttribute('aria-hidden','true');SIREN.forEach(d=>{const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',d);s.append(p)});return s}
  /* 빨간 긴급 알림. 급한 건이 없으면 null */
  function alarm(L,now){const u=urgent(L,now);if(!u.length)return null;
    if(!document.getElementById('dvCss')){const s=mk('style');s.id='dvCss';s.textContent=`
.dv{display:flex;gap:14px;align-items:center;padding:13px 16px;border:2px solid #d92d20;border-radius:14px;background:#fff1ef;color:#0f1827;font:500 16px/1.45 Pret,system-ui,sans-serif;word-break:keep-all;animation:dvb 1.1s ease-in-out infinite}
.dv-s{flex:none;width:40px;height:40px;fill:#d92d20;animation:dvs .55s steps(1) infinite}.dv b{display:block;font-size:17px;font-weight:700;color:#c2261b}.dv ul{margin:3px 0 0;padding:0;list-style:none}.dv li span{color:#56617a;font-size:14px}
.dv-t{animation:dvs 1.1s ease-in-out infinite}
@keyframes dvb{50%{background:#ffd5d0;box-shadow:0 0 0 5px #d92d2033}}@keyframes dvs{50%{opacity:.3}}
@media(prefers-reduced-motion:reduce){.dv,.dv-s,.dv-t{animation:none}}`;document.head.append(s)}
    const d=mk('div','dv'),q=mk('div'),l=mk('ul');q.append(mk('b','',`긴급 처리 ${u.reduce((a,g)=>a+g.n,0)}건`),l);
    for(const g of u){const i=mk('li','',`${g.c} ${g.k} ${g.n}건 `);if(g.at.length)i.append(mk('span','',`(${g.at.join(', ')} 예정)`));l.append(i)}d.append(siren(),q);return d}
  /* 상세 화면용 목록: 급한 것 먼저 */
  const rows=(L,now)=>[...L].map(v=>({v,u:v.st==='todo'?0:late(v,now)?1:2})).sort((a,b)=>a.u-b.u||(a.v.at||'9').localeCompare(b.v.at||'9')).map(({v,u})=>({...(v.n?{t:v.n,c:car(v)}:{t:car(v)}),s:v.q||'',s2:[u===0?'아직 접촉하지 않은 건입니다':v.at?`${when(v)} 예정`:'',v.m].filter(Boolean).join(' · '),tag:['미처리','처리 지연','처리중'][u],red:u<2}));
  const count=(L,now)=>{const n=k=>L.filter(k).length,a=n(v=>v.st==='ing'),b=n(v=>late(v,now)),c=n(v=>v.st==='todo');return {ing:a,late:b,todo:c,t:[a?`처리중 ${a}`:'',b?`지연 ${b}`:'',c?`미처리 ${c}`:''].filter(Boolean).join(' · ')}};
  return {late,when,car,urgent,alarm,rows,count,SIREN}})();
function dailySheet(sec){
  'use strict';
  if(sec.voc&&sec.voc.length)sec={...sec,count:dailyVoc.count(sec.voc).t,groups:[{h:'',items:dailyVoc.rows(sec.voc)}]};
  const mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
  if(!document.getElementById('dsCss')){const s=mk('style');s.id='dsCss';s.textContent=`
.ds{border:0;padding:0;margin:auto auto 0;width:100%;max-width:640px;max-height:92dvh;border-radius:20px 20px 0 0;background:#fbfcff;color:#0f1827;font:500 16px/1.5 Pret,system-ui,sans-serif;word-break:keep-all;overflow:auto;overscroll-behavior:contain}
.ds::backdrop{background:#0f1827b3}.ds-h{position:sticky;top:0;background:#fbfcff;display:flex;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px solid #dbe2ef}
.ds-h h2{margin:0;border-left:4px solid #0033a0;padding-left:10px;line-height:1.3;font-size:20px;flex:1;display:block}.ds-h b{font-size:20px;color:#0033a0}.ds button{min-height:44px;padding:0 15px;border:1px solid #dbe2ef;border-radius:10px;background:#fff;color:#0f1827;font:700 15px Pret,system-ui,sans-serif;cursor:pointer}
.ds-b{padding:4px 18px 26px}.ds-g{margin:16px 0 2px;font-weight:700;font-size:15px;color:#56617a}.ds-i{display:flex;gap:10px;align-items:flex-start;padding:11px 0;border-bottom:1px solid #e3e9f5}
.ds-i div{flex:1;min-width:0;overflow-wrap:anywhere}.ds-i strong{display:block;font-weight:700}.ds-s{display:block}.ds-i small{display:block;margin-top:3px;font-size:14px;color:#56617a}.ds-t{flex:none;font-size:13px;font-weight:700;padding:3px 10px;border-radius:20px;background:#e4ebfa;color:#0033a0}.ds-t.ds-u{background:#d92d20;color:#fff}.ds-t.ds-w{background:#faf0e6;color:#96480f;border:1px solid #ecd3ba}

.ds-i em{font-style:normal;font-weight:700;color:#0f1827;border:1px solid #c9d3e6;border-radius:20px;padding:1px 9px;margin-right:7px;background:#fff}.ds-n{margin:14px 0 0;padding:11px 13px;border-radius:10px;background:#ebeffa}.ds-p{margin-top:18px;overflow:auto;border-radius:10px}.ds-p img{display:block;width:100%}.ds-p.big img{width:260%;max-width:none}.ds-r{display:flex;justify-content:space-between;align-items:center;margin-top:18px;font-weight:700}`;document.head.append(s)}
  const d=mk('dialog','ds'),h=mk('div','ds-h'),x=mk('button','','닫기'),b=mk('div','ds-b');h.append(mk('h2','',sec.n),mk('b','',sec.count||''),x);x.onclick=()=>d.close();d.onclick=e=>{if(e.target===d)d.close()};d.onclose=()=>d.remove();
  let any=false;for(const g of sec.groups||[]){if(!g.items.length)continue;any=true;if(g.h)b.append(mk('div','ds-g',g.h));for(const i of g.items){const r=mk('div','ds-i'),q=mk('div');q.append(mk('strong','',i.t));if(i.s)q.append(mk('span','ds-s',i.s));if(i.c||i.s2){const m=mk('small');if(i.c)m.append(mk('em','',i.c));if(i.s2)m.append(i.s2);q.append(m)}r.append(q);if(i.tag)r.append(mk('span','ds-t'+(i.red?' ds-u dv-t':i.hot?' ds-w':''),i.tag));b.append(r)}}
  if(sec.note)b.append(mk('p','ds-n',sec.note));
  if(sec.pic){const p=mk('div','ds-p'),im=mk('img'),r=mk('div','ds-r'),z=mk('button','','크게');im.src=sec.pic;im.alt=sec.n+' 원본 사진';z.onclick=()=>{z.textContent=p.classList.toggle('big')?'맞춤':'크게'};p.append(im);r.append(mk('span','','원본 사진'),z);b.append(r,p)}
  if(!any&&!sec.note&&!sec.pic)b.append(mk('p','ds-n','등록된 상세 내용이 없습니다.'));
  d.append(h,b);document.body.append(d);d.showModal();return d}
