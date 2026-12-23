// 북서울 Report — 항상 최신 (v9 · 연결 실패 시 빈 오류 화면 대신 안내·자동 재시도 · 작은 버전 파일(ver.txt)로 먼저 확인 → 새 버전이면 끝까지 받아서 띄움)
// 1) 열 때마다 서버의 ver.txt(몇 글자)만 먼저 확인. 저장본과 같으면 저장본을 바로 띄움(빠름)
// 2) 다르면 새 화면을 끝까지(최대 90초) 받아서 띄우고 저장본도 교체 — 회선이 느려도 옛 화면으로 돌아가지 않음
// 3) 인터넷이 끊겼을 때만 마지막 저장본 표시
// 4) 이 파일(sw.js)이 바뀌면 열려 있는 화면을 모두 한 번 새로 엶
var C="bs-report-v7", VK="__bsr_ver__";
function verOf(html){ var m=/name="bsr-ver" content="([^"]+)"/.exec(html||""); return m?m[1]:""; }
function tfetch(url,ms){ var ac=self.AbortController?new AbortController():null, tm=setTimeout(function(){ if(ac) ac.abort(); },ms);
  return fetch(url, ac?{cache:"no-store",signal:ac.signal}:{cache:"no-store"}).then(function(r){ clearTimeout(tm); return r; },function(e){ clearTimeout(tm); throw e; }); }
/* 서버의 현재 버전(14자리 숫자). 못 받으면 "" */
function srvVer(ms){ return tfetch(new URL("ver.txt",self.registration.scope).href+"?t="+Date.now(),ms).then(function(r){ return r.ok?r.text():""; }).then(function(t){ t=(t||"").trim(); return /^\d{14}$/.test(t)?t:""; }).catch(function(){ return ""; }); }
/* 화면을 저장본에 넣고 그 버전도 같이 적어 둠 */
function save(c,res){ var a=res.clone(), b=res.clone();
  return c.put(home(),a).then(function(){ return b.text(); }).then(function(t){ var v=verOf(t); if(v) return c.put(home()+VK,new Response(v)); }).catch(function(){}); }
function cachedVer(c){ return c.match(home()+VK).then(function(r){ return r?r.text():""; }).catch(function(){ return ""; }); }
/* 서버에서 새 화면 받기 (끝까지 기다림) */
function fresh(c,ms){ return tfetch(home()+"?t="+Date.now(),ms).then(function(res){ if(!res.ok) throw new Error("http "+res.status); return save(c,res).then(function(){ return res; }); }); }
self.addEventListener("install",function(e){self.skipWaiting(); e.waitUntil(caches.open(C).then(function(c){ return fresh(c,90000).catch(function(){}); }));});
self.addEventListener("activate",function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k.indexOf("bs-report-v7")!==0}).map(function(k){return caches.delete(k)}))}).then(function(){return self.clients.claim()}).then(function(){
  /* 옛 방식으로 열려 있던 화면은 한 번 새로 열어 최신으로 맞춤 */
  return self.clients.matchAll({type:"window"}).then(function(ws){ ws.forEach(function(w){ try{ var u=new URL(w.url), n=u.pathname.split("/").pop(); if((n===""||/^index\.html$/i.test(n)) && w.navigate) w.navigate(home()+"?t="+Date.now()+u.hash).catch(function(){}); }catch(x){} }); });
}).catch(function(){}))});
function home(){ return new URL("./",self.registration.scope).href; }
/* 받기도 실패하고 저장본도 없을 때: 브라우저 오류(ERR_FAILED) 대신 안내 화면 + 8초마다 자동 재시도 */
function offline(){ return new Response('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>북서울 Report</title>'+
  '<body style="margin:0;font-family:\'Noto Sans KR\',\'Malgun Gothic\',sans-serif;text-align:center;padding:70px 22px;color:#16203a;background:#eef2f8;word-break:keep-all">'+
  '<div style="font-size:52px">📶</div><h2 style="margin:12px 0 8px">연결이 잠깐 안 돼요</h2><p style="color:#5d6879;line-height:1.7;margin:0 0 20px">회사망이나 와이파이가 불안정하면 생길 수 있어요.<br>잠시 후 자동으로 다시 열어요.</p>'+
  '<button onclick="location.replace(\'./?t=\'+Date.now())" style="border:0;border-radius:14px;padding:13px 26px;font-size:16px;font-weight:800;color:#fff;background:#1f4fd8;cursor:pointer">다시 시도</button>'+
  '<script>setTimeout(function(){ location.replace("./?t="+Date.now()); },8000)<\/script></body></html>',{status:200,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}}); }
function plain(r){ return fetch(r).then(function(res){ if(!res.ok) throw 0; return res; }); }   /* 일반 받기(브라우저 기본 캐시 허용) */
self.addEventListener("fetch",function(e){
  var r=e.request, u=new URL(r.url);
  if(r.method!=="GET"||u.origin!==location.origin)return;
  var name=u.pathname.split("/").pop();
  /* 버전 확인용 요청(?t=)은 항상 서버에서 */
  if(u.searchParams.has("t")){
    e.respondWith(fetch(r,{cache:"no-store"}).then(function(res){
      if(res.ok && (name===""||name==="index.html")){ var cp=res.clone(); e.waitUntil(caches.open(C).then(function(c){ return save(c,cp); })); }
      return res; }).catch(function(){ if(!(name===""||name==="index.html")) return Response.error();
        return caches.match(home()).then(function(h){ return h || (r.mode==="navigate" ? plain(home()).catch(offline) : Response.error()); }); }));
    return;
  }
  if(r.mode==="navigate"){
    if(/\.html$/i.test(name) && !/^(index|404|risk|patrol|directmall|card|mail-setup|roleplay|roleplay-setup|roster|diag|vbrief|aitest|interp|branch|open|renew|daily|daily-view|meeting)\.html$/i.test(name)){ e.respondWith(Response.redirect(home()+u.hash,302)); return; }
    if(name!=="" && !/^index\.html$/i.test(name)){ e.respondWith(fetch(r,{cache:"no-store"}).catch(function(){return caches.match(r)})); return; }
    /* 작은 버전 파일로 먼저 확인 → 같으면 저장본, 다르면 새 화면을 끝까지 받아서 띄움 */
    e.respondWith(caches.open(C).then(function(c){
      return Promise.all([c.match(home()), cachedVer(c), srvVer(5000)]).then(function(a){
        var hit=a[0], cv=a[1], sv=a[2];
        if(hit && sv && cv===sv) return hit;                       /* 이미 최신 */
        if(hit && !sv) return hit;                                 /* 인터넷 없음·버전 확인 실패 → 저장본 (화면 쪽에서 다시 확인) */
        return fresh(c,90000).catch(function(){ return hit || plain(r).catch(offline); });   /* 새 버전 있음 또는 저장본 없음 — 실패하면 저장본 → 일반 받기 → 안내 화면 */
      });
    }));
    return;
  }
  e.respondWith(fetch(r,{cache:"no-store"}).then(function(res){ if(res.ok){var cp=res.clone(); caches.open(C).then(function(c){c.put(r,cp)});} return res; }).catch(function(){return caches.match(r,{ignoreSearch:true})}));
});

/* ===== 업데이트 아이콘 뱃지 =====
   앱이 꺼져 있어도 폰이 가끔(약 12시간 이상 간격) 깨워서 새 버전이 있는지 확인하고, 있으면 앱 아이콘에 숫자 뱃지를 붙입니다.
   앱을 열면 페이지 쪽에서 뱃지를 지웁니다. 지원하지 않는 폰에서는 조용히 아무 일도 하지 않습니다. */
function checkUpd(){
  return caches.open(C).then(function(c){ return Promise.all([cachedVer(c), srvVer(15000)]); }).then(function(a){
    if(a[0] && a[1] && a[0]!==a[1] && self.registration.setAppBadge) return self.registration.setAppBadge(1);
  }).catch(function(){});
}
self.addEventListener("periodicsync",function(e){ if(e.tag==="bsr-upd") e.waitUntil(checkUpd()); });

/* ===== 업데이트 푸시 알림 (앱이 꺼져 있어도 서버가 보내는 알림) ===== */
self.addEventListener("push",function(e){
  var d={}; try{ d=e.data?e.data.json():{}; }catch(x){}
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title||"북서울 Report 업데이트",{body:d.body||"새 내용이 반영되었어요",tag:d.tag||"bsr-upd",icon:"icon-192.png",badge:"badge-96.png",renotify:true}),
    self.registration.setAppBadge?self.registration.setAppBadge(1).catch(function(){}):0
  ]));
});
self.addEventListener("notificationclick",function(e){
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(function(ws){
    var tg=e.notification.tag||"", u=home()+"?t="+Date.now()+(/^noti-/.test(tg)?"#"+tg:"");
    for(var i=0;i<ws.length;i++){ if(ws[i].focus){ ws[i].navigate&&ws[i].navigate(u); return ws[i].focus(); } }
    return self.clients.openWindow(u);
  }));
});
