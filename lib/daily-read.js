/* 일일 업무보고: 첨부 사진을 폰 안에서 읽어 건수로 바꾼다. 사진은 밖으로 보내지 않는다(사용자 결정). 글자 읽기는 ocr/worker.js, 여기는 표 해석.
   DailyRead.file(사진) → {w,h,list:[{x,y,w,h,r,t,s}]}, DailyRead.parse(결과, {cars, team, slot, now}) → {type:0 운전성향 | 1 루핑 | 2 공사일정 | 3 VOC | null, ...} */
const DailyRead = (() => {
  'use strict';
  let worker = null, no = 0;
  const wait = new Map();
  function start() {
    worker = new Worker('ocr/worker.js');
    worker.onmessage = e => { const w = wait.get(e.data.id); wait.delete(e.data.id); if (w) e.data.err ? w[1](Error(e.data.err)) : w[0](e.data.ok); };
    worker.onerror = e => { e.preventDefault?.(); stop(Error('worker')); };
  }
  function stop(err) { worker?.terminate(); worker = null; for (const w of wait.values()) w[1](err); wait.clear(); }
  async function file(f) {
    let bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
    const k = 3200 / Math.max(bmp.width, bmp.height);
    if (k < 1) { const s = await createImageBitmap(bmp, { resizeWidth: Math.round(bmp.width * k), resizeHeight: Math.round(bmp.height * k), resizeQuality: 'high' }); bmp.close(); bmp = s; }
    if (!worker) start();
    const id = ++no;
    return new Promise((ok, bad) => {
      const t = setTimeout(() => stop(Error('timeout')), 180000);
      wait.set(id, [v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); bad(e); }]);
      worker.postMessage({ id, bmp, wide: 14 }, [bmp]);
    });
  }

  const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
  /* 한글을 자모로 풀어 비슷한 글자(대/태, 견/건)를 가깝게 본다 */
  function dist(a, b) {
    a = a.normalize('NFD'); b = b.normalize('NFD'); let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; }
    return p[b.length];
  }
  /* 가장 비슷한 이름이 하나뿐일 때만 인정한다 */
  function person(t, names) {
    t = t.replace(/[^가-힣]/g, ''); if (t.length < 2 || t.length > 4) return '';
    if (t.length === 2) { const q = names.filter(n => n.length > 2 && n.endsWith(t)); if (q.length === 1) return q[0]; }
    const r = names.map(n => [dist(t, n), n]).sort((a, b) => a[0] - b[0]);
    return r.length && r[0][0] <= 2 && (r.length < 2 || r[1][0] > r[0][0]) ? r[0][1] : '';
  }
  const digits = t => t.replace(/[Oo〇]/g, '0').replace(/[lI|]/g, '1').replace(/B/g, '8');
  const carOf = (t, cars) => { const m = /^\D{0,1}0?(\d{2,3})(호|\D)?$/.exec(digits(t.replace(/\s/g, ''))); return m && cars.includes(m[1] + '호') ? m[1] + '호' : ''; };
  const p2 = n => String(n).padStart(2, '0');
  function dayOf(t, now) {
    const m = /(20\d\d)\D{1,2}(\d{1,2})\D{1,2}(\d{1,2})/.exec(digits(t)) || /(20\d\d)(\d\d)(\d\d)(?!\d)/.exec(digits(t)); if (!m) return '';
    const mo = +m[2], d = +m[3], y = Math.abs(m[1] - now.getFullYear()) > 1 ? now.getFullYear() : +m[1];
    return mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? `${y}-${p2(mo)}-${p2(d)}` : '';
  }
  const timeOf = t => { const n = t.replace(/\D/g, ''); if (/^\D*\d{1,2}\D+\d\d\D+\d\d\D*$/.test(t) && n.length > 4 && +n.slice(0, -4) < 24 && n.slice(-4, -2) < 60) return p2(n.slice(0, -4)) + ':' + n.slice(-4, -2);
    const m = /(?:^|\D)([01]?\d|2[0-3])\s?[:;.]\s?([0-5]\d)(?:[:;.]?[0-5]\d)?\D*$/.exec(digits(t)); return m ? `${p2(m[1])}:${m[2]}` : ''; };

  function parse(o, { cars, team, slot, now = new Date() }) {
    /* 사진이 기울어진 만큼 세로 위치를 바로잡는다 */
    const k = Math.tan(med(o.list.filter(b => b.w > b.h * 3).map(b => b.r)));
    const L = o.list.map(b => ({ ...b, t: b.t.replace(/\s+/g, ' '), v: b.y - k * b.x })), T = L.filter(b => b.t), all = T.map(b => b.t).join('\n'), names = Object.keys(team);
    const head = re => T.filter(b => re.test(b.t.replace(/\s/g, ''))).sort((a, b) => a.v - b.v)[0];
    /* 같은 칸(세로줄)에 있는 글자. 사진이 비스듬하면 아래로 갈수록 밀리므로 가까운 줄부터 따라 내려간다 */
    const below = (h, ok) => { let x = h.x; const r = []; for (const b of T.filter(b => b.v > h.v + h.h * .6 && ok(b.t)).sort((a, b) => a.v - b.v)) if (Math.abs(b.x - x) < Math.max(h.w, b.w) * .6) { r.push(b); x = x * .5 + b.x * .5; } return r; };
    /* 두 줄로 나뉜 칸은 한 건으로 센다 */
    const lines = r => { const v = r.map(b => b.v).sort((a, b) => a - b), g = v.slice(1).map((x, i) => x - v[i]), m = med(g); return v.length ? 1 + g.filter(x => x > m * .55).length : 0; };
    const nearRow = (b, vs) => { let m = 0; vs.forEach((v, i) => { if (Math.abs(v - b.v) < Math.abs(vs[m] - b.v)) m = i; }); return m; };

    if (/접수내용|접수코드|처리상태|처리상/.test(all)) {
      const all2 = T.filter(b => { const t = b.t.replace(/[^가-힣]/g, ''); return t.length <= 4 && (/^[처저치지차][리라려]/.test(t) || /^미[처저치]/.test(t) || /^.[처저]리$/.test(t) || /^미접[촉족]/.test(t)) && !/상|완/.test(t); });
      if (!all2.length) return { type: 3, voc: null };
      const hs = head(/^처리상/), cx = hs ? hs.x : med(all2.map(b => b.x)), st = all2.filter(b => Math.abs(b.x - cx) < o.w * .06).sort((a, b) => a.v - b.v).filter((b, i, a) => !i || b.v - a[i - 1].v > b.h * .7);
      const vs = st.map(b => b.v), pitch = med(vs.slice(1).map((v, i) => v - vs[i])) || o.h * .1, rows = st.map(b => ({ st: /^미|^.[처저]리$/.test(b.t.replace(/[^가-힣]/g, '')) ? 'todo' : 'ing', b: [] }));
      if (!rows.length) return { type: 3, voc: null };
      const hc = head(/차량|호차/);
      for (const b of T) if (!st.includes(b) && (b.x > cx + 5 || /^\D?\d{2,3}호$/.test(b.t) || hc && Math.abs(b.x - hc.x) < hc.w)) { const i = nearRow(b, vs); if (Math.abs(vs[i] - b.v) < pitch * .55) rows[i].b.push(b); }
      const nx = head(/다음|예정|약속/), hp = head(/최종|처리자|담당자/);
      /* 계약번호 줄이 더 많으면 못 읽은 건이 있다는 뜻 */
      const ids = lines(T.filter(b => b.x < cx && /^N[\dOB]{6,8}$/.test(b.t.replace(/\s/g, ''))));
      const odd = T.filter(b => Math.abs(b.x - cx) < o.w * .04 && b.v > vs[0] - pitch * 5 && !st.includes(b) && !/상태|완료|처리상/.test(b.t) && /^[가-힣]{2,4}$/.test(b.t) && b !== hs).length;
      return { type: 3, more: Math.max(ids - rows.length, odd, 0), voc: rows.map(r => {
        r.b.sort((a, b) => a.x - b.x);
        const by = h => (a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x), days = r.b.filter(b => dayOf(b.t, now)); if (nx) days.sort(by(nx));
        const d = days[0], hm = d && (timeOf(d.t.replace(/^.*20\d\d\D{1,2}\d{1,2}\D{1,2}\d{1,2}/, ' ')) || r.b.filter(b => b.x > d.x && !dayOf(b.t, now) && timeOf(b.t)).map(b => timeOf(b.t))[0]);
        const ps = r.b.filter(b => person(b.t, names)); hp ? ps.sort(by(hp)) : ps.reverse();
        const c = r.b.map(b => carOf(b.t, cars)).filter(Boolean).pop() || (ps[0] ? team[person(ps[0].t, names)] : '');
        return { c: c || '', st: r.st, at: d ? dayOf(d.t, now) + (hm ? 'T' + hm : '') : '' };
      }) };
    }
    if (/성향|총근무|총발생|운전/.test(all) && /양호|주의/.test(all)) {
      const st = T.filter(b => /^(주의|양호|[주추]의|양[호로효]|호)$/.test(b.t.replace(/[^가-힣]/g, ''))), who = [], miss = [];
      const vs = st.map(b => b.v), pitch = med(vs.slice().sort((a, b) => a - b).slice(1).map((v, i, a) => i ? v - a[i - 1] : 1e9).filter(x => x < 1e8)) || o.h * .05;
      for (const s of st) { if (!/의/.test(s.t)) continue; const n = T.filter(b => b.x < s.x && Math.abs(b.v - s.v) < pitch * .5).map(b => person(b.t, names)).filter(Boolean)[0]; n ? who.push(n) : miss.push(s); }
      return { type: 0, rows: st.length, who: [...new Set(who)], miss: miss.length };
    }
    if (/LOOPING|루핑|기간경과|조치일자/i.test(all) || !/공사일정|공사팀/.test(all) && (slot === 1 || /사업[장작]/.test(all))) return { type: 1 };
    if (/공사일정|공사팀|계약번호|계약처명/.test(all) || T.filter(b => /N\d{6,7}/.test(digits(b.t))).length > 1) {
      const col = [], add = r => { const g = r.filter(b => b.s > .6); if (r.length && g.length >= r.length * .6) col.push(lines(r)); };
      for (const re of [/^구분$/, /^공사[팀탐]$/, /^계약번호$/, /^의[뢰회로]자$/]) { const h = head(re); if (h) add(below(h, t => t.length > 1)); }
      add(T.filter(b => /N[\dOB]{6,8}/.test(b.t.replace(/\s/g, ''))));
      const n = Math.max(0, ...col); return { type: 2, work: n || null, sure: col.filter(x => x === n).length > 1 };
    }
    return { type: null };
  }
  return { file, parse };
})();
if (typeof module !== 'undefined') module.exports = DailyRead;
