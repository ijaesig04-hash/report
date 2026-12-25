/* 일일 업무보고 — 현황판 칸을 누르면 열리는 상세 화면 (daily.html · daily-view.html 공용)
   sec = {n:'처리중 VOC', count:'7건', note:'', groups:[{h:'묶음 제목', car:'27호', items:[{t:'제목', s:'설명', c:'27호', tag:'처리중', tone:'late'|'todo'|'new'|'add'|'warn', rows:[['공사팀','세중23']]}]}],
   cols:['공사팀','공사 내용']이 있으면 items의 cols:[..,..]와 memo를 줄 맞춘 표로 그린다. chips:[['지연 2','late']], pic:'이미지 주소' 또는 pic:()=>Promise<이미지 주소>} */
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
  /* 차량마다 정해진 색. 빨강은 지연·미처리에만 쓰므로 비워 둔다. [밝은 쪽, 진한 쪽] */
  const HUE={26:['#12908f','#0a6470'],27:['#2f6bf0','#1a3fae'],28:['#2c9a58','#17683a'],127:['#8d5be0','#5b2fa8'],160:['#c0690a','#8a4304']},MORE=[['#b8327e','#83205a'],['#5a6b8c','#38445e'],['#7a7a14','#54540c'],['#0f7fb8','#0a557e']];
  const hue=c=>{const n=parseInt(c);return HUE[n]||(n?MORE[n%MORE.length]:['#7a8398','#56617a'])};
  /* 예정 시각에서 얼마나 지났는지 */
  const over=(v,now=new Date())=>{const ms=now-due(v),d=Math.round((new Date(now).setHours(0,0,0,0)-new Date(due(v)).setHours(0,0,0,0))/864e5);return d>0?`${d}일 지남`:ms>=36e5?`${Math.floor(ms/36e5)}시간 지남`:'방금 지남'};
  /* 상세 화면용 목록: 차량별로 묶고, 그 안에서 급한 것 먼저 */
  const groups=(L,now=new Date())=>{const m=new Map();for(const v of L){const k=car(v);if(!m.has(k))m.set(k,[]);m.get(k).push({v,u:v.st==='todo'?0:late(v,now)?1:2})}
    return [...m].sort((a,b)=>(parseInt(a[0])||999)-(parseInt(b[0])||999)).map(([k,A])=>{const a=A.filter(x=>x.u===0).length,b=A.filter(x=>x.u===1).length;return {car:k,n:A.length,bad:[a?`미처리 ${a}`:'',b?`지연 ${b}`:''].filter(Boolean).join(' · '),
      items:A.sort((x,y)=>x.u-y.u||(x.v.at||'9').localeCompare(y.v.at||'9')).map(({v,u})=>({t:v.n||v.q||'내용은 사진에서 확인',s:v.n?v.q||'':'',tone:['todo','late','ing'][u],tag:['미처리','처리 지연','처리중'][u],rows:[u===0?['상태','아직 접촉 전',1]:v.at&&['예정',when(v)+(u===1?` (${over(v,now)})`:''),u===1],v.m&&['조치',v.m]].filter(Boolean)}))}})};
  const count=(L,now)=>{const n=k=>L.filter(k).length,a=n(v=>v.st==='ing'),b=n(v=>late(v,now)),c=n(v=>v.st==='todo');return {ing:a,late:b,todo:c,t:[a?`처리중 ${a}`:'',b?`지연 ${b}`:'',c?`미처리 ${c}`:''].filter(Boolean).join(' · ')}};
  return {late,when,car,urgent,alarm,groups,count,hue,siren,SIREN}})();
function dailySheet(sec){
  'use strict';
  const mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
  if(sec.voc&&sec.voc.length){const C=dailyVoc.count(sec.voc),ok=C.ing-C.late;sec={...sec,count:sec.voc.length+'건',groups:dailyVoc.groups(sec.voc),chips:[C.todo&&[`미처리 ${C.todo}`,'todo'],C.late&&[`처리 지연 ${C.late}`,'late'],ok&&[`처리중 ${ok}`,'ing']].filter(Boolean)}}
  if(!document.getElementById('dsCss')){const s=mk('style');s.id='dsCss';s.textContent=`
.ds{border:0;padding:0;margin:auto auto 0;width:100%;max-width:640px;max-height:92dvh;border-radius:20px 20px 0 0;background:#f3f6fc;color:#0f1827;font:500 16px/1.45 Pret,system-ui,sans-serif;word-break:keep-all;overflow:auto;overscroll-behavior:contain}
.ds[open]{animation:dsu .18s ease-out}@keyframes dsu{from{transform:translateY(40px);opacity:.4}}
.ds::backdrop{background:#0f1827b3}.ds-h{position:sticky;top:0;z-index:1;background:#fbfcff;display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid #dbe2ef}
.ds-h h2{margin:0;border-left:4px solid #0033a0;padding-left:10px;line-height:1.3;font-size:20px;flex:1;display:block}.ds-h b{font-size:20px;color:#0033a0;white-space:nowrap}.ds button{min-height:44px;padding:0 15px;border:1px solid #dbe2ef;border-radius:10px;background:#fff;color:#0f1827;font:700 15px Pret,system-ui,sans-serif;cursor:pointer}
.ds-b{padding:12px 12px 26px}.ds-k{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 2px 10px}.ds-g{margin:14px 4px 7px;font-weight:700;font-size:15px;color:#56617a}
.ds button.ds-o{margin-left:auto;padding:0 11px;border-color:#c5d0e6;border-radius:22px;color:#0033a0;font-size:13px}
.ds-c{position:relative;margin-bottom:8px;padding:11px 14px 12px;border:1px solid #dbe2ef;border-radius:14px;background:#fff}
.ds-c.car{padding-left:18px;overflow:hidden;background:linear-gradient(100deg,var(--w) 0,#fff 62%)}.ds-c.car:before{content:"";position:absolute;left:0;top:0;bottom:0;width:5px;background:linear-gradient(var(--a),var(--z))}
.ds-c.hot{border-color:#ef9d95}
.ds-r1{display:flex;gap:10px;align-items:flex-start}.ds-r1 strong{flex:1;min-width:0;font-size:17px;line-height:1.35;font-weight:700;overflow-wrap:anywhere}.ds-s{margin-top:2px;overflow-wrap:anywhere}
.ds-d{display:grid;grid-template-columns:auto 1fr;gap:3px 12px;margin:7px 0 0;font-size:15px}.ds-d dt{color:#56617a}.ds-d dd{margin:0;min-width:0;overflow-wrap:anywhere}.ds-d dd.r{color:#c2261b;font-weight:700}
.ds-l{border:1px solid #dbe2ef;border-radius:14px;background:#fff;overflow:hidden}.ds-l>div{display:grid;grid-template-columns:78px 1fr;gap:2px 12px;padding:11px 14px;border-top:1px solid #e3e9f5;font-size:15px}.ds-l>div:nth-child(odd){background:#f8faff}.ds-l>.ds-lh{border:0;padding:7px 14px;background:#e9effb;color:#56617a;font-size:13px;font-weight:700}.ds-l .ds-r1{grid-column:1/3}.ds-l span{min-width:0;overflow-wrap:anywhere}.ds-l .tm{color:#0033a0;font-weight:700}.ds-l .no{color:#8791a6;font-weight:500}.ds-l .mm{grid-column:2;color:#96480f;font-weight:700}
.ds-v{flex:none;display:inline-block;padding:3px 12px;border-radius:20px;color:#fff;font-size:14px;line-height:1.5;font-weight:700;white-space:nowrap;background:linear-gradient(120deg,var(--a),var(--z));box-shadow:0 2px 6px #0f182726}
.ds-w{display:flex;align-items:center;gap:9px;margin:16px 4px 8px}.ds-w:first-child{margin-top:2px}.ds-w .ds-v{font-size:16px;padding:3px 15px}.ds-w b{font-size:15px}.ds-w i{margin-left:auto;font-style:normal;font-weight:700;font-size:14px;color:#c2261b}
.ds-t{flex:none;display:inline-flex;align-items:center;gap:4px;font-size:13px;line-height:1.5;font-weight:700;padding:3px 10px;border-radius:20px;white-space:nowrap;background:#e4ebfa;color:#0033a0;border:1px solid transparent}.ds-t.late{background:#fff1ef;color:#c2261b;border-color:#ef9d95}.ds-t.todo{background:#d92d20;color:#fff}.ds-t.new{background:#dff5e8;color:#14663c;border-color:#b5e3c8}.ds-t.warn{background:#faf0e6;color:#96480f;border-color:#ecd3ba}.ds-t.fix{background:#eceff5;color:#56617a}
.ds-t svg{width:14px;height:14px;fill:currentColor;animation:none}.ds-c .ds-t.late,.ds-c .ds-t.todo{animation:dsp 1.4s ease-out infinite}@keyframes dsp{0%{box-shadow:0 0 0 0 #d92d2066}80%,100%{box-shadow:0 0 0 7px #d92d2000}}
.ds-n{margin:10px 2px 0;padding:11px 13px;border-radius:10px;background:#e6ecf8}.ds-r{display:flex;justify-content:space-between;align-items:center;margin:18px 4px 8px;font-weight:700}.ds button.ds-p{display:block;width:100%;min-height:90px;padding:0;overflow:hidden;color:#56617a;font-weight:500}.ds-p img{display:block;width:100%}
.dz{border:0;padding:0;margin:0;width:100%;height:100%;max-width:none;max-height:none;background:#0b111c;overflow:hidden;touch-action:none}.dz::backdrop{background:#0b111c}.dz img{position:absolute;left:0;top:0;transform-origin:0 0;user-select:none;-webkit-user-drag:none;max-width:none}
.dz div{position:absolute;right:12px;top:calc(12px + env(safe-area-inset-top));display:flex;gap:8px}.dz button{min-height:46px;padding:0 17px;border:1px solid #ffffff55;border-radius:12px;background:#0b111ccc;color:#fff;font:700 16px Pret,system-ui,sans-serif}
.dz p{position:absolute;left:0;right:0;bottom:calc(16px + env(safe-area-inset-bottom));margin:0;text-align:center;color:#ffffffd0;font:500 14px Pret,system-ui,sans-serif;pointer-events:none;text-shadow:0 1px 4px #000}
@media(prefers-reduced-motion:reduce){.ds[open],.ds-c .ds-t.late,.ds-c .ds-t.todo{animation:none}}`;document.head.append(s)}
  const paint=(e,c)=>{const [a,z]=dailyVoc.hue(c);e.style.setProperty('--a',a);e.style.setProperty('--z',z);e.style.setProperty('--w',a+'1f');return e};
  const tag=(t,k)=>{const e=mk('span','ds-t '+(k||''));if(k==='late'||k==='todo'){const v=dailyVoc.siren();v.removeAttribute('class');e.append(v)}e.append(t);return e};
  const d=mk('dialog','ds'),h=mk('div','ds-h'),x=mk('button','','닫기'),b=mk('div','ds-b');h.append(mk('h2','',sec.n),mk('b','',sec.count||''),x);x.onclick=()=>d.close();d.onclick=e=>{if(e.target===d)d.close()};d.onclose=()=>d.remove();
  const K=mk('div','ds-k');K.append(...(sec.chips||[]).map(([t,c])=>tag(t,c)));
  /* 운전 주의군, 루핑, VOC는 원본 사진을 펼치지 않고 단추를 눌렀을 때만 전체 화면으로 연다(사용자 지시). 이미 올린 보고에도 맞도록 칸 이름으로 가린다 */
  const only=!!sec.pic&&['운전 주의군','루핑 미처리','VOC'].includes(sec.n);
  if(only){const o=mk('button','ds-o','원본 보기'),say=(t,off)=>{o.textContent=t;o.disabled=off};K.append(o);
    o.onclick=async()=>{if(typeof sec.pic!=='function')return dailyZoom(sec.pic,sec.n);say('불러오는 중',true);try{const u=await sec.pic();if(!u)return say('사진 없음',true);say('원본 보기',false);if(d.open)dailyZoom(u,sec.n)}catch{say('다시 받기',false)}}}
  if(K.childElementCount)b.append(K);
  let any=false;
  for(const g of sec.groups||[]){if(!g.items.length)continue;any=true;
    if(g.car){const w=mk('div','ds-w');w.append(paint(mk('span','ds-v',g.car),g.car),mk('b','',g.n+'건'));if(g.bad)w.append(mk('i','',g.bad));b.append(w)}else if(g.h)b.append(mk('div','ds-g',g.h));
    if(sec.cols&&g.items.every(i=>i.cols)){const l=mk('div','ds-l'),hd=mk('div','ds-lh');hd.append(...sec.cols.map(t=>mk('span','',t)));l.append(hd);
      for(const i of g.items){const c=mk('div'),r=mk('div','ds-r1');r.append(mk('strong','',i.t));if(i.tag)r.append(tag(i.tag,i.tone));c.append(r,mk('span',i.cols[0]?'tm':'no',i.cols[0]||'-'),mk('span',i.cols[1]?'':'no',i.cols[1]||'-'));if(i.memo)c.append(mk('span','mm',i.memo));l.append(c)}b.append(l);continue}
    for(const i of g.items){const c=mk('div','ds-c'),r=mk('div','ds-r1'),car=g.car||i.c,tone=i.tone||(i.red?'late':i.hot?'warn':'');if(car)paint(c,car).classList.add('car');if(tone==='late'||tone==='todo')c.classList.add('hot');
      if(!g.car&&i.c)r.append(paint(mk('span','ds-v',i.c),i.c));r.append(mk('strong','',i.t));if(i.tag)r.append(tag(i.tag,tone));c.append(r);if(i.s)c.append(mk('div','ds-s',i.s));
      const R=(i.rows||[]).filter(q=>q&&q[1]&&q[0]!=='기준'/* 전에 올린 보고에 남은 출처 줄 */);if(i.s2)R.push(['',i.s2]);if(R.length){const l=mk('dl','ds-d');for(const [k,v,red] of R)l.append(mk('dt','',k),mk('dd',red?'r':'',v));c.append(l)}b.append(c)}}
  if(sec.note)b.append(mk('p','ds-n',sec.note));
  if(sec.pic&&!only){const p=mk('button','ds-p','사진을 불러오는 중입니다'),r=mk('div','ds-r'),z=mk('button','','크게 보기');z.disabled=true;r.append(mk('span','','원본 사진'),z);b.append(r,p);
    const put=u=>{if(!u){r.remove();p.remove();return}const im=mk('img');im.src=u;im.alt=sec.n+' 원본 사진. 누르면 크게 열립니다';p.replaceChildren(im);z.disabled=false;p.onclick=z.onclick=()=>dailyZoom(u,sec.n)};
    const get=()=>{if(typeof sec.pic!=='function')return put(sec.pic);p.textContent='사진을 불러오는 중입니다';p.onclick=null;sec.pic().then(put,()=>{p.textContent='사진을 불러오지 못했습니다. 눌러서 다시 받기';p.onclick=get})};get()}
  if(!any&&!sec.note&&!sec.pic)b.append(mk('p','ds-n','등록된 상세 내용이 없습니다.'));
  d.append(h,b);document.body.append(d);d.showModal();x.blur();return d}
/* 원본 사진을 화면 가득: 두 손가락으로 키우고, 두 번 누르면 확대, 가로로 긴 표는 돌려 보기 */
function dailyZoom(u,name){
  'use strict';
  const mk=(t,x)=>{const e=document.createElement(t);if(x)e.textContent=x;return e},d=mk('dialog'),im=mk('img'),bar=mk('div'),turn=mk('button','돌리기'),x=mk('button','닫기'),tip=mk('p','두 손가락으로 키우거나 두 번 눌러 보세요');
  d.className='dz';im.src=u;im.alt=name+' 원본 사진';im.draggable=false;bar.append(turn,x);d.append(im,tip,bar);x.onclick=()=>d.close();d.onclose=()=>d.remove();
  let k=1,fit=1,X=0,Y=0,rot=0;const P=new Map(),box=()=>rot?[im.naturalHeight,im.naturalWidth]:[im.naturalWidth,im.naturalHeight];
  const draw=()=>{const [w,h]=box(),W=d.clientWidth,H=d.clientHeight,c=(p,s,S)=>s<=S?(S-s)/2:Math.min(0,Math.max(S-s,p));X=c(X,w*k,W);Y=c(Y,h*k,H);im.style.transform=`translate(${X+(rot?w*k:0)}px,${Y}px) scale(${k})${rot?' rotate(90deg)':''}`};
  const start=()=>{const [w,h]=box();fit=k=Math.min(d.clientWidth/w,d.clientHeight/h);X=Y=0;draw()};
  const zoom=(n,cx,cy)=>{n=Math.max(fit,Math.min(fit*10,n));X=cx-(cx-X)*n/k;Y=cy-(cy-Y)*n/k;k=n;draw()};
  turn.onclick=()=>{rot^=1;start()};
  let tap=0,tx=0,ty=0,mv=0;
  d.onpointerdown=e=>{if(e.target.closest('button'))return;try{d.setPointerCapture(e.pointerId)}catch{}P.set(e.pointerId,[e.clientX,e.clientY]);if(P.size===1)mv=0;tip.hidden=true};
  d.onpointermove=e=>{const a=P.get(e.pointerId);if(!a)return;const q=[e.clientX,e.clientY],o=[...P.entries()].find(([i])=>i!==e.pointerId);mv+=Math.hypot(q[0]-a[0],q[1]-a[1]);
    if(o){const b=o[1],r=Math.hypot(q[0]-b[0],q[1]-b[1])/Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]));X+=(q[0]-a[0])/2;Y+=(q[1]-a[1])/2;zoom(k*r,(q[0]+b[0])/2,(q[1]+b[1])/2)}else{X+=q[0]-a[0];Y+=q[1]-a[1];draw()}P.set(e.pointerId,q)};
  d.onpointerup=d.onpointercancel=e=>{if(!P.delete(e.pointerId)||P.size||mv>12||e.type!=='pointerup')return;const n=Date.now();if(n-tap<320&&Math.hypot(e.clientX-tx,e.clientY-ty)<40){zoom(k>fit*1.2?fit:fit*3,e.clientX,e.clientY);tap=0}else{tap=n;tx=e.clientX;ty=e.clientY}};
  const re=()=>d.open&&im.naturalWidth&&start();addEventListener('resize',re);d.addEventListener('close',()=>removeEventListener('resize',re));
  document.body.append(d);d.showModal();x.blur();im.complete&&im.naturalWidth?start():im.onload=start;return d}
