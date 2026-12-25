/* 일일보고 직원 화면을 바로 여는 장치: 저장해 둔 화면을 먼저 보여 주고, 뒤에서 새것을 받아 둔다.
   새 버전은 화면 쪽(fresh)이 확인해 ?v= 를 붙여 다시 열므로 ?v= 가 붙은 요청은 늘 서버에서 받는다. 보고 내용은 여기서 다루지 않는다 */
'use strict';
const C = 's1-view-1';
const put = async (key, res) => { if (!res.ok || res.redirected) return; const c = await caches.open(C), p = new URL(key).pathname; for (const k of await c.keys()) if (new URL(k.url).pathname === p && k.url !== key) await c.delete(k); await c.put(key, res); };
addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil(caches.keys().then(L => Promise.all(L.filter(k => k.startsWith(C.replace(/\d+$/, '')) && k !== C).map(k => caches.delete(k))))));
addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return;
  const nav = r.mode === 'navigate', keep = u.searchParams.has('v') || /\.(woff2|png)$/.test(u.pathname), key = nav ? u.origin + u.pathname : u.href;
  if (!nav && !keep && !/\.css$/.test(u.pathname)) return;
  const net = () => fetch(nav ? key : r, nav || !keep ? { cache: 'no-store' } : {}).then(res => { const x = res.clone(); e.waitUntil(put(key, x).catch(() => {})); return res; });
  e.respondWith(caches.open(C).then(c => c.match(key)).then(hit => {
    if (!hit || nav && u.searchParams.has('v')) return net().catch(x => { if (hit) return hit; throw x; });
    if (nav || !keep) e.waitUntil(net().catch(() => {}));
    return hit;
  }));
});
