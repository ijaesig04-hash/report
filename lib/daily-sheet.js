/* 일일 업무보고 — 현황판 칸을 누르면 열리는 상세 화면 (daily.html · daily-view.html 공용)
   sec = {n:'처리중 VOC', count:'7건', note:'', groups:[{h:'27호', items:[{t:'제목', s:'설명', tag:'처리중', hot:1}]}], pic:'이미지 주소'} */
function dailySheet(sec){
  'use strict';
  const mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
  if(!document.getElementById('dsCss')){const s=mk('style');s.id='dsCss';s.textContent=`
.ds{border:0;padding:0;margin:auto auto 0;width:100%;max-width:640px;max-height:92dvh;border-radius:20px 20px 0 0;background:#fbfcff;color:#0f1827;font:500 16px/1.5 Pret,system-ui,sans-serif;word-break:keep-all;overflow:auto;overscroll-behavior:contain}
.ds::backdrop{background:#0f1827b3}.ds-h{position:sticky;top:0;background:#fbfcff;display:flex;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px solid #d6e3ee}
.ds-h h2{margin:0;border-left:4px solid #0077bf;padding-left:10px;line-height:1.3;font-size:20px;flex:1;display:block}.ds-h b{font-size:20px;color:#0077bf}.ds button{min-height:44px;padding:0 15px;border:1px solid #d6e3ee;border-radius:10px;background:#fff;color:#0f1827;font:700 15px Pret,system-ui,sans-serif;cursor:pointer}
.ds-b{padding:4px 18px 26px}.ds-g{margin:16px 0 2px;font-weight:700;font-size:15px;color:#56617a}.ds-i{display:flex;gap:10px;align-items:flex-start;padding:11px 0;border-bottom:1px solid #dfeaf3}
.ds-i div{flex:1;min-width:0;overflow-wrap:anywhere}.ds-i strong{display:block;font-weight:700}.ds-i small{font-size:14px;color:#56617a}.ds-t{flex:none;font-size:13px;font-weight:700;padding:3px 10px;border-radius:20px;background:#dff0fb;color:#0077bf}.ds-t.ds-w{background:#faf0e6;color:#96480f;border:1px solid #ecd3ba}
.ds-n{margin:14px 0 0;padding:11px 13px;border-radius:10px;background:#e8f3fb}.ds-p{margin-top:18px;overflow:auto;border-radius:10px}.ds-p img{display:block;width:100%}.ds-p.big img{width:260%;max-width:none}.ds-r{display:flex;justify-content:space-between;align-items:center;margin-top:18px;font-weight:700}`;document.head.append(s)}
  const d=mk('dialog','ds'),h=mk('div','ds-h'),x=mk('button','','닫기'),b=mk('div','ds-b');h.append(mk('h2','',sec.n),mk('b','',sec.count||''),x);x.onclick=()=>d.close();d.onclick=e=>{if(e.target===d)d.close()};d.onclose=()=>d.remove();
  let any=false;for(const g of sec.groups||[]){if(!g.items.length)continue;any=true;if(g.h)b.append(mk('div','ds-g',g.h));for(const i of g.items){const r=mk('div','ds-i'),q=mk('div');q.append(mk('strong','',i.t));if(i.s)q.append(mk('small','',i.s));r.append(q);if(i.tag)r.append(mk('span','ds-t'+(i.hot?' ds-w':''),i.tag));b.append(r)}}
  if(sec.note)b.append(mk('p','ds-n',sec.note));
  if(sec.pic){const p=mk('div','ds-p'),im=mk('img'),r=mk('div','ds-r'),z=mk('button','','크게');im.src=sec.pic;im.alt=sec.n+' 원본 사진';z.onclick=()=>{z.textContent=p.classList.toggle('big')?'맞춤':'크게'};p.append(im);r.append(mk('span','','원본 사진'),z);b.append(r,p)}
  if(!any&&!sec.note&&!sec.pic)b.append(mk('p','ds-n','등록된 상세 내용이 없습니다.'));
  d.append(h,b);document.body.append(d);d.showModal();return d}
