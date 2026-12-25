/* 일일 업무보고: 첨부 사진을 폰 안에서 읽어 건수로 바꾼다. 사진은 밖으로 보내지 않는다(사용자 결정). 글자 읽기는 ocr/worker.js, 여기는 표 해석.
   DailyRead.file(사진) → {w,h,list:[{x,y,w,h,r,t,s}]}, DailyRead.parse(결과, {cars, team, slot, now}) → {type:0 운전성향 | 1 루핑 | 2 공사일정 | 3 VOC | null, ...} */
const DailyRead = (() => {
  'use strict';
  let worker = null, no = 0;
  const wait = new Map();
  function start() {
    worker = new Worker('ocr/worker.js?v=3');
    worker.onmessage = e => { const w = wait.get(e.data.id); wait.delete(e.data.id); if (w) e.data.err ? w[1](Error(e.data.err)) : w[0](e.data.ok); };
    worker.onerror = e => { e.preventDefault?.(); stop(Error('worker')); };
  }
  function stop(err) { worker?.terminate(); worker = null; for (const w of wait.values()) w[1](err); wait.clear(); }
  async function file(f, { max, turn = 0 } = {}) {
    let bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
    const k = 3200 / Math.max(bmp.width, bmp.height);
    if (k < 1) { const s = await createImageBitmap(bmp, { resizeWidth: Math.round(bmp.width * k), resizeHeight: Math.round(bmp.height * k), resizeQuality: 'high' }); bmp.close(); bmp = s; }
    if (turn) { const c = new OffscreenCanvas(bmp.height, bmp.width), g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.rotate(turn * Math.PI / 180); g.drawImage(bmp, -bmp.width / 2, -bmp.height / 2); bmp.close(); bmp = c.transferToImageBitmap(); }
    if (!worker) start();
    const id = ++no;
    return new Promise((ok, bad) => {
      const t = setTimeout(() => stop(Error('timeout')), 180000);
      wait.set(id, [v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); bad(e); }]);
      worker.postMessage({ id, bmp, wide: 14, max }, [bmp]);
    });
  }
  /* 한 번에 다 못 읽으면 더 크게, 그래도 무슨 표인지 모르면 옆으로 돌려서 다시 읽고 가장 많이 읽은 결과를 쓴다 */
  async function best(f, ctx) {
    const score = o => { const c = ctx(), r = parse(o, c), n = r.type === 3 ? (r.voc || []).length : r.type === 2 ? r.work || 0 : r.type === 0 ? r.rows : (r.list || []).length;
      return { o, r, p: r.type === null ? 0 : r.type === 1 ? 50 + n : n ? 100 + n - (r.more || 0) * .5 : 1, done: n > 0 && !r.more && !r.miss && r.sure !== false && (r.type !== 2 || r.strong) }; };
    let a = score(await file(f)); if (a.done) return a.o;
    const again = async q => { try { const b = score(await file(f, q)); if (b.p > a.p) a = b; } catch (e) { if (e.message === 'timeout') throw e; } };
    await again({ max: 2560 });
    for (const turn of [90, 270]) if (a.p < 50) await again({ turn });
    return a.o;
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

  /* ===== 눌렀을 때 보이는 목록: 표의 칸 글자를 짧게 정리한다. 정해 둔 낱말로만 고르고, 못 읽은 칸은 비워 둔다(지어내지 않기) ===== */
  /* 접수내용에서 요점. 위에 있는 것이 먼저, 두 개까지 */
  const TOPIC = [[/카메라위치변경|카메라.{0,8}(이전|옮)/, '카메라 위치 변경'], [/판[넬널]|스티커/, '판넬·스티커 전달'], [/락시간|잠[기그]는시간/, '락 시간 변경'], [/사고영상|영상.{0,4}백업/, '사고 영상 백업'], [/녹화.{0,30}(안|못|확인)/, '녹화 영상 확인'],
    [/(핸드폰|휴대폰|폰에서|앱에서).{0,20}(안|못)(나|보|떠|뜨|되|돼)/, '휴대폰에서 화면 안 나옴'], [/모니터.{0,25}(안|못)(나|보|떠|뜨)/, '모니터 화면 안 나옴'], [/(화면|영상|카메라|cctv).{0,20}(안|못)(나|보|떠|뜨)/i, '화면 안 나옴'],
    [/(점주|사업자|업자|명의|대표자?)(님)?[이가]?.{0,3}(바[뀌뀐뀜]|변경)/, '점주·사업자 변경'], [/\d+개.*(정정|수정)/, '수량 정정 요청'], [/[갯개]수|수량/, '설치 수량 확인'], [/재설정|설정값|설정을|설정.{0,5}(변경|바꾸|바꿔)/, '설정 변경'],
    [/배선|선끊|선이?끊/, '배선 점검'], [/철거|해지/, '철거·해지 문의'], [/추가설치|증설|이전설치/, '추가·이전 설치 문의'], [/요금|계산서|청구|납부/, '요금 문의'], [/오경보|오작동|경보|알람/, '경보 문의'], [/배터리|건전지/, '배터리 점검'], [/지문|출입카드|카드등록|카드추가/, '출입 등록 문의'], [/비상벨/, '비상벨 문의'], [/감지기/, '감지기 문의'], [/고장|불량|안된다|안됨|안돼|점검요/, '기기 점검 요청']];
  const cut = (t, n) => t.length > n ? t.slice(0, n).trim() + '…' : t;
  const tidy = t => t.replace(/[★☆*]/g, '').replace(/\s+/g, ' ').trim();
  function gist(code, body) {
    const c = cut(tidy(code.replace(/\[[^\]]*\]?/g, ' ')), 24), t = body.replace(/\s/g, '');
    /* 막연한 말(…문의, 점검 요청)은 더 또렷한 것이 없을 때만 */
    let hit = TOPIC.filter(([re]) => re.test(t)).map(x => x[1]).filter((x, i, a) => !(/안 나옴$/.test(x) && a.slice(0, i).some(y => /안 나옴$/.test(y)))); const sharp = hit.filter(x => !/문의$|점검 요청$/.test(x)); hit = (sharp.length ? sharp : hit).slice(0, 2);
    if (/[가-힣]{3}/.test(c)) return /^(부속기기|[본분]체점[검겹]|기기점검|기타.*)$/.test(c.replace(/\s/g, '')) && sharp.length ? `${c}, ${sharp[0]}` : c;
    if (hit.length) return hit.join(', ');
    /* 아는 낱말이 없으면 앞부분을 그대로. 연락처는 뺀다 */
    return cut(tidy(body.replace(/\S*@\S*/g, ' ').replace(/0\d{1,2}[-. ]?\d{3,4}[-. ]?\d{4}/g, ' ').replace(/\[[^\]]*\]/g, ' ')), 32);
  }
  /* 자주 나오는 말은 비슷하게 잘못 읽힌 것까지 바로잡는다 */
  const known = t => t.replace(/[가-힣]책합[의외]서? ?작?성?/g, '면책합의서 작성').replace(/^최종?[.,] ?(?=\d)/, '최종, ').replace(/(\d)[.,] ?(?=\d)/g, '$1, ').replace(/기기교체/g, '기기 교체').replace(/추가진행/g, '추가 진행').replace(/보상(?=생성)/g, '보상 ');
  const act = t => { t = tidy(known(t)).replace(/(명일|금일|익일|확인후|방문|처리|서류)(?=[가-힣])/g, '$1 ').replace(/확인 ?후/, '확인 후'); return /^(처리 ?예정|처리 ?중)?$/.test(t) ? '' : cut(t, 28); };
  /* 표의 칸 나누기. 제목 줄 글자마다 그 칸 글자들의 왼쪽 끝을 찾아 경계로 삼는다. rowOf(글자) → 줄 번호 또는 -1. 돌려주는 값: get(줄, 제목인지 묻는 함수) → 글자들 */
  function grid(T, hv, rowOf, y) {
    const hh = med(T.map(b => b.h)), hd = T.filter(b => Math.abs(y(b) - hv) < hh * 1.1 && /[가-힣]{2}/.test(b.t) && rowOf(b) < 0).sort((a, b) => a.x - b.x), left = b => b.x - b.w / 2, inR = T.filter(b => !hd.includes(b) && b.s > .5 && b.h < hh * 1.7 && rowOf(b) >= 0);
    const L = hd.map(h => { const c = inR.filter(b => left(b) < h.x && h.x < b.x + b.w / 2 && !hd.some(q => q !== h && left(b) < q.x && q.x < b.x + b.w / 2)).map(left).sort((a, b) => a - b); return c.length ? Math.min(c[c.length >> 2], left(h) + h.w * .3) : left(h); });
    const colOf = b => { let r = -1; L.forEach((x, i) => { if (x - hh * .7 <= left(b)) r = i; }); return r; };
    return { hd, get: (i, is) => { const c = hd.findIndex(is); return c < 0 ? [] : inR.filter(b => rowOf(b) === i && colOf(b) === c).sort((a, b) => Math.abs(y(a) - y(b)) < hh * .5 ? a.x - b.x : y(a) - y(b)).map(b => b.t); }, past: (i, x) => inR.filter(b => rowOf(b) === i && left(b) > x).sort((a, b) => y(a) - y(b)) };
  }
  const like = (w, n) => b => dist(b.t.replace(/[^가-힣]/g, ''), w) <= n, isSite = b => like('계약처명', 3)(b) || like('제공처명', 3)(b);
  const site = a => cut(tidy(a.join('')).replace(/^[^가-힣A-Za-z0-9(]+/, ''), 26);
  /* 줄 높이가 제각각인 표: 글자가 칸 가운데에 있으므로 위에서부터 경계를 맞춰 간다. 어긋나면 가운데 값으로 */
  function edges(c, top) { const e = [top]; for (let i = 0; i < c.length; i++) { const mid = i < c.length - 1 ? (c[i] + c[i + 1]) / 2 : 2 * c[i] - e[i], b = 2 * c[i] - e[i]; e.push(i < c.length - 1 && !(b > c[i] + 4 && b < c[i + 1] - 4) ? mid : b); } return v => { for (let i = 0; i < c.length; i++) if (v >= e[i] && v < e[i + 1]) return i; return -1; }; }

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

    const work = /공사일정|공사[팀탐]/.test(all), isSt = b => { const t = b.t.replace(/[^가-힣]/g, ''); return t.length <= 4 && (/^[처저치지차][리라려]/.test(t) || /^미[처저치]/.test(t) || /^.[처저]리$/.test(t) || /^미접[촉족]/.test(t)) && !/상|완/.test(t); }, all2 = T.filter(isSt);
    /* 제목 줄이 안 찍혔거나 못 읽어도, VOC 칸에 넣었거나 처리중이 여러 줄이면 VOC로 본다 */
    if (/접수내용|접수코드|처리상태|처리상/.test(all) || !work && !/LOOPING|루핑|기간경과/i.test(all) && (all2.length > 1 || slot === 3 && (all2.length || /방문|접수|약속|처리자/.test(all)))) {
      const idT = T.filter(b => /^\D?N[\dOB]{6,8}/.test(b.t.replace(/\s/g, ''))).sort((a, b) => a.v - b.v).filter((b, i, a) => !i || b.v - a[i - 1].v > b.h * .7), ix = med(idT.map(b => b.x)), idR = idT.filter(b => Math.abs(b.x - ix) < o.w * .06);
      const hs = head(/^처리상/), cx = hs ? hs.x : all2.length ? med(all2.map(b => b.x)) : ix + o.w * .3, st = all2.filter(b => Math.abs(b.x - cx) < o.w * .06).sort((a, b) => a.v - b.v).filter((b, i, a) => !i || b.v - a[i - 1].v > b.h * .7);
      let rows = st.map(b => ({ v: b.v, st: /^미|^.[처저]리$/.test(b.t.replace(/[^가-힣]/g, '')) ? 'todo' : 'ing', b: [] })), more = 0;
      const gap = a => med(a.slice(1).map((r, i) => r.v - a[i].v)), step = (idR.length > 1 ? gap(idR) : 0) || gap(rows) || o.h * .1;
      /* 계약번호는 있는데 처리상태를 못 읽은 줄도 한 건으로 센다 (처리중이 기본) */
      for (const b of idR) if (!rows.some(r => Math.abs(r.v - b.v) < step * .5)) {
        /* 옆 칸 글자와 한 덩어리로 붙어 읽힌 처리중도 알아본다 */
        const t = T.filter(q => Math.abs(q.v - b.v) < step * .5 && Math.abs(q.x - cx) < q.w / 2 && !/상태/.test(q.t)).map(q => /(미처리|처리중)\s*$/.exec(q.t) || /^\s*(미처리|처리중)/.exec(q.t)).filter(Boolean)[0];
        rows.push({ v: b.v, st: t && t[1] === '미처리' ? 'todo' : 'ing', b: [] }); if (!t) more++;
      }
      /* 접수·진행 같은 다른 말이 적힌 줄도 마찬가지 (완료는 뺀다) */
      const top = Math.min(...rows.map(r => r.v)) - step * 1.6;
      for (const b of T) if (all2.length && b.v > top && Math.abs(b.x - cx) < o.w * .04 && b !== hs && /^[가-힣]{2,4}$/.test(b.t) && !/상태|완료|처리상/.test(b.t) && !rows.some(r => Math.abs(r.v - b.v) < b.h * .9)) { rows.push({ v: b.v, st: 'ing', b: [] }); more++; }
      rows.sort((a, b) => a.v - b.v);
      if (!rows.length) return { type: 3, voc: null };
      const vs = rows.map(r => r.v), pitch = gap(rows) || o.h * .1;
      const hc = head(/차량|호차|담당차/), near = b => { const m = hc && Math.abs(b.x - hc.x) < b.w / 2 + hc.w / 2 && /0?(\d{2,3})$/.exec(digits(b.t.replace(/\s/g, ''))), c = m && [m[1], m[1].slice(-2)].map(x => x + '호').find(x => cars.includes(x)); return c || ''; };
      for (const b of T) if (!st.includes(b) && (b.x > cx + 5 || /^\D?\d{2,3}호$/.test(b.t) || hc && Math.abs(b.x - hc.x) < hc.w)) { const i = nearRow(b, vs); if (Math.abs(vs[i] - b.v) < pitch * .55) rows[i].b.push(b); }
      const h0 = head(/^접수내용|^제공처명|^계약처명|^처리상/), at = edges(vs, h0 && h0.v < vs[0] ? Math.max(h0.v + h0.h * .55, 2 * vs[0] - (vs.length > 1 ? (vs[0] + vs[1]) / 2 : vs[0] + pitch)) : vs[0] - pitch / 2), G = h0 && grid(T, h0.v, b => at(b.v), b => b.v);
      const cell = (i, is) => G ? G.get(i, is) : [];
      const nx = head(/다음|예정|약속/), hp = head(/최종|처리자|담당자/);
      return { type: 3, more, voc: rows.map((r, i) => {
        r.b.sort((a, b) => a.x - b.x);
        const by = h => (a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x), days = r.b.filter(b => dayOf(b.t, now)); if (nx) days.sort(by(nx));
        const d = days[0], hm = d && (timeOf(d.t.replace(/^.*20\d\d\D{1,2}\d{1,2}\D{1,2}\d{1,2}/, ' ')) || r.b.filter(b => b.x > d.x && !dayOf(b.t, now) && timeOf(b.t)).map(b => timeOf(b.t))[0]);
        const ps = r.b.filter(b => person(b.t, names)); hp ? ps.sort(by(hp)) : ps.reverse();
        const c = r.b.map(b => carOf(b.t, cars)).filter(Boolean).pop() || r.b.map(near).filter(Boolean)[0] || (ps[0] ? team[person(ps[0].t, names)] : '');
        const more = { n: site(cell(i, isSite)), q: gist(cell(i, b => /^접수코드/.test(b.t)).join(' '), cell(i, b => /^접수내용/.test(b.t)).join(' ').replace(/(처리중|미처리)\s*$/, '')), m: act(cell(i, b => /^처리내용/.test(b.t)).join(' ')) };
        for (const k in more) if (!more[k]) delete more[k];
        return { c: c || '', st: r.st, at: d ? dayOf(d.t, now) + (hm ? 'T' + hm : '') : '', ...more };
      }) };
    }
    if (/성향|총근무|총발생|운전/.test(all) && /양호|주의/.test(all)) {
      const st = T.filter(b => /^(주의|양호|[주추]의|양[호로효]|호)$/.test(b.t.replace(/[^가-힣]/g, ''))), who = [], miss = [], avg = {};
      const vs = st.map(b => b.v), pitch = med(vs.slice().sort((a, b) => a - b).slice(1).map((v, i, a) => i ? v - a[i - 1] : 1e9).filter(x => x < 1e8)) || o.h * .05;
      for (const s of st) { if (!/의/.test(s.t)) continue; const n = T.filter(b => b.x < s.x && Math.abs(b.v - s.v) < pitch * .5).map(b => person(b.t, names)).filter(Boolean)[0]; n ? who.push(n) : miss.push(s);
        /* 총발생 ÷ 근무일이 적힌 평균과 맞을 때만 믿는다 */
        if (n) { const q = T.filter(b => b.x < s.x && Math.abs(b.v - s.v) < pitch * .5 && /^\d+(\.\d)?$/.test(b.t)).sort((a, b) => a.x - b.x).map(b => +b.t).slice(-3); /* 근무일이 앞 칸인 표 */ if (q.length === 3 && q[0] && [1, 10].some(k => Math.abs(q[1] / q[0] - q[2] / k) < .06)) [q[0], q[1]] = [q[1], q[0]]; /* 5.7의 점을 놓쳐 57로 읽힌 것 */ if (q.length === 3 && q[1] && Math.abs(q[0] / q[1] - q[2] / 10) < .06) q[2] /= 10; const a = q[q.length - 1]; if (q.length === 3 && q[1] && Math.abs(q[0] / q[1] - a) < .06) avg[n] = `평균 ${a.toFixed(1)}건 (${q[1]}일 동안 ${q[0]}건)`; else if (q.length && T.some(b => b.t === a.toFixed(1))) avg[n] = `평균 ${a.toFixed(1)}건`; } }
      return { type: 0, rows: st.length, who: [...new Set(who)], miss: miss.length, avg };
    }
    if (/LOOPING|루핑|기간경과|조치일자/i.test(all) || !/공사일정|공사팀/.test(all) && (slot === 1 || /사업[장작]/.test(all))) {
      const id = T.filter(b => /^N[\dA-Z]{6,8}$/.test(b.t.replace(/\s/g, ''))).sort((a, b) => a.v - b.v), ix = med(id.map(b => b.x)), c = id.filter(b => Math.abs(b.x - ix) < o.w * .06).map(b => b.v), hs = T.filter(b => c.length && b.v < c[0] && isSite(b)).sort((a, b) => b.v - a.v)[0] || T.filter(b => c.length && b.v < c[0] && c[0] - b.v < b.h * 4 && b.x > ix + b.w * .6).sort((a, b) => a.x - b.x)[0];
      if (!c.length || !hs) return { type: 1, list: [] };
      const gap = med(c.slice(1).map((v, i) => v - c[i])) || (c[0] - hs.v) * .8, rowOf = b => { const i = nearRow(b, c); return Math.abs(c[i] - b.v) < gap * .5 ? i : -1; }, G = grid(T, hs.v, rowOf, b => b.v);
      return { type: 1, list: c.map((_, i) => { const due = G.get(i, like('완료시한', 3)).map(t => dayOf(t, now)).filter(Boolean)[0], g = T.filter(b => rowOf(b) === i && b.x < ix), why = act(G.get(i, like('지연사유', 3)).join(' ').replace(/^기타\s*/, ''));
        const r = { id: digits((id.find(b => b.v === c[i]) || { t: '' }).t.replace(/\s/g, '')), n: site(G.get(i, b => b === hs)), c: g.map(b => carOf(b.t, cars)).filter(Boolean).pop(), due, b: known(tidy(G.get(i, b => /^블[럭록]$/.test(b.t)).join(' '))), w: why }; for (const k in r) if (!r[k]) delete r[k]; return r; }) };
    }
    if (slot === 3 && !work) return { type: 3, voc: null };
    if (/공사일정|공사팀|계약번호|계약처명/.test(all) || T.filter(b => /N\d{6,7}/.test(digits(b.t))).length > 1) {
      /* 한 칸에만 있는 글자(화면 워터마크, 두 줄로 나뉜 글, 표 밖의 글)까지 세면 건수가 늘어난다.
         구분·계약번호·출고·공사팀·의뢰자 칸의 같은 높이에 둘 이상 글자가 있는 줄만 한 건으로 센다 */
      /* 표 아래 손글씨 메모는 인쇄 글자보다 훨씬 크다 */
      const big = med(T.map(b => b.h)) * 1.6, hs = [/^구분$/, /^계약번호$/, /^출고$/, /^공사[팀탐]$/, /^의[뢰회로]자$/, /^착공일/].map(head), H = hs.filter(Boolean).sort((a, b) => a.x - b.x), ids = T.filter(b => /N[\dOB]{6,8}/.test(b.t.replace(/\s/g, '')));
      const a = H[0], z = H[H.length - 1], tilt = a && z && Math.abs(z.x - a.x) > o.w * .2 && Math.abs(z.v - a.v) < a.h * 2 ? (z.v - a.v) / (z.x - a.x) : 0, up = b => b.v - tilt * b.x;
      let cols = hs.map((h, i) => h ? below(h, t => t.length > 1 && (i !== 1 || /\d{4}/.test(digits(t)))).filter(b => b.s > .5 && b.h < big) : []); if (!cols[1].length) cols[1] = ids;
      /* 한 글자가 옆 칸에도 걸리면 가까운 칸 하나에만 둔다 */
      const far = (b, i) => hs[i] ? Math.abs(b.x - hs[i].x) : o.w;
      cols = cols.map((c, i) => c.filter(b => !cols.some((q, j) => j !== i && q.includes(b) && (far(b, j) < far(b, i) || far(b, j) === far(b, i) && j < i))));
      const full = cols.filter(c => c.length);
      if (full.length < 2) { const n = Math.max(0, ...full.map(lines)); return { type: 2, strong: work, work: n || null, sure: false }; }
      const step = med(full.map(c => { const v = c.map(up).sort((x, y) => x - y); return med(v.slice(1).map((x, i) => x - v[i])); }).filter(Boolean)) || o.h, rows = [];
      cols.forEach((c, i) => c.forEach(b => { const v = up(b), r = rows.filter(r => Math.abs(r.v - v) < step * .5).sort((x, y) => Math.abs(x.v - v) - Math.abs(y.v - v))[0]; if (r) { r.c.add(i); r.a.push(v); r.v = r.a.reduce((x, y) => x + y) / r.a.length; } else rows.push({ v, a: [v], c: new Set([i]) }); }));
      let ok = rows.filter(r => r.c.size > 1);
      /* 착공일자가 거의 모든 줄에 있으면, 날짜도 계약번호도 없는 줄은 표 밖의 메모로 본다 */
      if (ok.filter(r => r.c.has(5)).length >= ok.length * .7) ok = ok.filter(r => r.c.has(5) || r.c.has(1));
      const weak = rows.length - ok.length;
      const hc = hs.find(Boolean), oc = ok.map(r => r.v).sort((a, b) => a - b), rowOf = b => { const i = nearRow({ v: up(b) }, oc); return oc.length && Math.abs(oc[i] - up(b)) < step * .5 ? i : -1; }, G = hc && oc.length ? grid(T, up(hc), rowOf, up) : null;
      const rx = G && G.hd.filter(b => /^의[뢰회로]자$|높이|장비/.test(b.t)).pop(), one = t => tidy(t.join(' '));
      const list = G ? oc.map((_, i) => { const kd = one(G.get(i, b => b.t === '구분')).replace(/[^가-힣]/g, ''), r = { n: site(G.get(i, isSite)), k: /^변[추주]가$/.test(kd) ? '변추가' : cut(kd, 6), tm: cut(one(G.get(i, b => /^공사[팀탐]$/.test(b.t))), 14), m: cut(one(G.get(i, b => /특이사항/.test(b.t))), 24),
        /* 작업 내용은 오른쪽 끝의 긴 칸. 숫자만 있는 칸은 건너뛴다 */
        w: cut(tidy(known((rx ? G.past(i, rx.x + rx.w) : []).filter(b => /[가-힣]{2}/.test(b.t)).map(b => b.t.replace(/\?+$/, '') + (b.x + b.w / 2 > o.w * .985 ? '…' : '')).join(' ').replace(/_/g, ' '))), 40) }; for (const k in r) if (!r[k]) delete r[k]; return r; }) : [];
      return { type: 2, list, strong: work, work: ok.length || null, sure: !weak && ok.every(r => r.c.size >= Math.min(3, full.length)) };
    }
    return { type: null };
  }
  /* 읽은 루핑 줄이 고정 건과 같은 것인지: 계약번호가 같거나, 차량이 어긋나지 않으면서 이름이 비슷하면 같은 건 */
  const same = (a, f) => !!a.id && a.id.replace(/^\D/, '') === f.id.replace(/^\D/, '') || !!a.n && (!a.c || a.c === f.c) && dist(a.n, f.n) <= Math.max(3, f.n.normalize('NFD').length * .4);
  return { file, best, parse, same };
})();
if (typeof module !== 'undefined') module.exports = DailyRead;
