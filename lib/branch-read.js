/* 지사 자료 올리기: 캡처 사진 · 엑셀을 AI 없이 폰 안에서 읽어 표로 바꾼다. 사진은 밖으로 보내지 않는다.
   글자 읽기는 ocr/worker.js(일일보고와 같은 것), 여기는 표 해석.
   BranchRead.photo(파일, {kind, names, step}) · BranchRead.sheet(SheetJS 시트, {kind, names}) → {kind, sub, month, period, date, rows, low:{"줄,칸":1}, masks, list} (kind가 ''면 무슨 표인지 모름)
   새 표나 새 칸 이름이 생기면 KIND(표 알아보기)와 COLS(칸 이름)에 더한다. 칸 순서는 branch.html의 VK와 같아야 한다 */
(function (G) {
  'use strict';
  let worker = null, no = 0; const wait = new Map();
  function stop(err) { if (worker) worker.terminate(); worker = null; for (const w of wait.values()) w[1](err); wait.clear(); }
  function ask(msg, bmp) {
    if (!worker) { worker = new Worker('ocr/worker.js?v=4');
      worker.onmessage = e => { const w = wait.get(e.data.id); wait.delete(e.data.id); if (w) e.data.err ? w[1](Error(e.data.err)) : w[0](e.data.ok); };
      worker.onerror = e => { if (e.preventDefault) e.preventDefault(); stop(Error('worker')); }; }
    const id = ++no;
    return new Promise((ok, bad) => { const t = setTimeout(() => stop(Error('timeout')), 300000);
      wait.set(id, [v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); bad(e); }]);
      worker.postMessage(Object.assign({ id, bmp }, msg), [bmp]); });
  }

  const BR = ['강남광역', '강북광역', '서초', '제주', '서강', '구로', '강서', '영등포', '남양주', '송파', '서울동부', '강동', '성북', '동서울', '서서울', '북서울'];
  const M6 = [['불필요'], ['발보율'], ['25분'], ['체감'], ['일괄|금융'], ['총출동']];
  const six = a => a.flatMap(([g]) => [[g, '목표'], [g, '실적'], [g, '달성|%$|률$']]);
  /* 칸 이름: [위 줄 이름, 칸 이름]. 위 줄 이름이 없으면 칸 이름만. 차례는 화면 왼쪽부터 */
  const COLS = {
    p: ['기기관련', '안전상품', '소프트', ['기기품질|', '^계$|소계|품질계'], ['서비스|', '출동'], ['서비스|', '^계$|소계|서비스계'], '^총?준수', '미준수', '전체', '처리율', '전월', ['1일|', '초과건|건수|^건'], ['1일|', '초과율|^율|%'], ['5일|', '초과건|건수|^건'], ['5일|', '초과율|^율|%'], '미완료'],
    c: ['기기관련', '안전상품', '소프트', ['기기품질|', '^계$|소계|품질계'], ['영업|', '관리'], ['영업|', '판매'], ['영업|', '^계$|소계|영업계'], ['서비스|', '공사'], ['서비스|', '출동'], ['서비스|', '^계$|소계|서비스계'], '30분|준수', '전체', '처리율|접촉률', '전월|증감', '전월'],
    l: ['10일이내', '10일이상', '30일', '50일', '100일', '^계$|합계|총계'],
    m: ['직계|직군|직무', ['기준|기한|처리|', '준수|내'], ['기준|기한|처리|', '전체|접수'], '^1일', '^5일', ['30분|접촉|', '준수|30분|내'], ['30분|접촉|', '전체|접수'], '24시간', '10일이내', '10일이상', '30일', '50일', '100일'],
    veh: ['파트장|담당'].concat(six(M6)),
    ppl: ['차량|호차'].concat(six(M6.slice(2))),
    tm: ['차량|호차', '건수|출동건|^건|횟수', '소요|합계?|시간', '15분', '20분'],
    ov: ['차량|호차', '25분', '전체|출동건|건수', '소요|합|시간', '15분', '20분'],
    drv: ['총?발생|건수|합계', '근무일|일수', '판정|등급|구분|성향'],
    tev: ['순위', '총점|합계', '불필요', '발보율', '25분', '체감출동|체감시간|체감', '금융|일괄', '출동료|청구', '만족도|체감', '응답률', '클레임', '30분|접촉', '24시간', '기한내|처리율|기준', '잠재', '차량사고', '안전사고', '가감'],
    bev: ['차량|호차', '가감|가점', '위험예지', '스티커|판넬', '운전|성향', '총점|점수|합계'],
    csp: ['직무|직계|직군', '발송', '응답(?!률)|답변', '만족|평점|평균']
  };
  const TEXT = { m: [0], veh: [0], ppl: [0], tm: [0], ov: [0], drv: [2], bev: [0, 4], csp: [0] };   // 글자 칸 (COLS 차례)
  const JOB = /^(서비스|기술|영업|공사|CS|관제)$/, ROUTE = /영상방문|요청출동|공사품질|S\/?W점검|영업|방문|출동|점검|콜|설치/;

  const nos = t => String(t == null ? '' : t).replace(/\s+/g, '');
  const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
  const L = b => b.x - b.w / 2, R = b => b.x + b.w / 2;
  function dist(a, b) { a = a.normalize('NFD'); b = b.normalize('NFD'); let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; } return p[b.length]; }
  /* 지사 이름. 한두 획 잘못 읽힌 것만 바로잡고 아니면 '' */
  function branch(t) { t = nos(t).replace(/[()·.]/g, '').replace(/지사$/, ''); if (/^(계|합계|총계|전체|소계)$/.test(t)) return '계'; if (BR.includes(t)) return t; if (t.length < 2 || t.length > 6 || /[^가-힣]/.test(t)) return '';
    const r = BR.map(b => [dist(t, b), b]).sort((a, b) => a[0] - b[0]); return r[0][0] <= (t.length > 2 ? 2 : 1) && r[1][0] > r[0][0] ? r[0][1] : ''; }
  const NOT = /^(개인별|차량별|지사별|성명|이름|사원명?|직무|서비스|기술|영업|공사|양호|주의|위험|합계|소계|총계|평균|전체|차량|지사|순위|총점|구분|판정|목표|실적|달성률?|주간|야간|요청출동|영상방문|칭찬|제안|기타|불만|미처리|처리중?|완료|접수|비고|파트장|팀장|지사장|월요일|근무|성과|점수|발송|응답|건수|담당)$/;
  const isName = t => /^[가-힣]{2,4}$/.test(t) && !NOT.test(t) && !BR.includes(t) && !/지사$|호$|률$|율$/.test(t);
  /* 이름은 짐작해서 바꾸지 않는다(사용자 지시). 명단의 이름과 한두 획만 다르면 잘못 읽었을 수 있으니 표시만 한다 */
  function person(t, names) { t = nos(t).replace(/[^가-힣]/g, ''); return [t, !t || names && names.length && !names.includes(t) && names.some(n => dist(t, n) <= 2) ? 1 : 0]; }
  /* 숫자. 숫자가 아니면 null */
  function num(t) { let s = nos(t).replace(/[Oo〇ㅇ]/g, '0').replace(/[lI|]/g, '1').replace(/[—–−一ㅡ~]/g, '-').replace(/[%점건분호개]/g, '').replace(/[△▲▽▼]/g, '-').replace(/[·:]/g, '.');
    if (/^#?D[I1]V|^#/.test(nos(t))) return null; if (/^-*$/.test(s)) return 0;
    if (/^-?\d{1,3}([.,]\d{3})+$/.test(s) && /,/.test(s)) s = s.replace(/[.,]/g, ''); s = s.replace(/,(?=\d{3}(\D|$))/g, '').replace(/,/g, '.').replace(/^\((.+)\)$/, '-$1'); return /^-?\d+(\.\d+)?$/.test(s) ? +s : null; }
  const p2 = n => String(n).padStart(2, '0');
  function day(t) { const m = /(20\d\d)\D{1,3}(\d{1,2})\D{1,3}(\d{1,2})/.exec(t) || /(?:^|\D)(20\d\d)(\d\d)(\d\d)(?!\d)/.exec(t); return m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31 ? `${m[1]}-${p2(m[2])}-${p2(m[3])}` : ''; }

  /* 캡처 위·아래 끝에 걸려 반쯤 잘린 글자 */
  const clipped = (b, B, hh) => !!B.H && b.h < hh * .85 && (b.y - b.h / 2 < hh * .2 || b.y + b.h / 2 > B.H - hh * .2);

  /* ===== 표 알아보기 ===== */
  function kindOf(T, B) {
    const br = new Set(B.map(b => branch(b.t)).filter(x => x && x !== '계')).size, nm = new Set(B.map(b => nos(b.t)).filter(isName)).size, n = re => (T.match(re) || []).length;
    const codes = B.filter(b => /^(A|B|D|AJ|G)$/.test(nos(b.t))).length;
    if (codes > 60 && (/근무/.test(T) || codes > 150)) return 'duty';
    if (/계약처명/.test(T) && /종료처리|발생일/.test(T)) return 'alm';
    if (n(/20\d\d[.\-]\d\d[.\-]\d\d/g) > 4 && (/사원명/.test(T) && /발송일/.test(T) || B.filter(b => JOB.test(nos(b.t))).length > 3 && n(/영상방문|요청출동|공사품질/g) > 2)) return 'cs';
    if (n(/목표/g) > 1 && /실적/.test(T) && n(/달성/g) > 1) return nm >= 5 && nm > B.filter(b => /^0?\d{2,3}호?$/.test(nos(b.t)) ).length * .4 && /성명|이름|개인/.test(T) ? 'ppl' : 'veh';
    if (br >= 4) { if (/접촉률|접촉율/.test(T) || /영업/.test(T) && /30분/.test(T)) return 'c'; if (/처리율|미준수/.test(T)) return 'p'; if (/미처리|10일이[내상]/.test(T)) return 'l'; }
    if (/차량사고/.test(T) && /안전사고/.test(T)) return 'tev';
    if (/위험예지/.test(T) || /판넬|스티커/.test(T) && /가감|총점/.test(T)) return 'bev';
    if (/10일이[내상]|24시간/.test(T) && nm >= 2) return 'm';
    if (/운전성향/.test(T) || n(/양호|주의/g) > 3 && /근무일|발생/.test(T)) return 'drv';
    if (/발송/.test(T) && /응답|답변/.test(T) && nm >= 2) return 'csp';
    if (/15분|20분|소요/.test(T)) return /25분/.test(T) ? 'ov' : 'tm';
    return '';
  }
  const subOf = T => /일괄|금융/.test(T) ? 'batch' : /체감/.test(T) ? 'cs' : 'total';

  /* ===== 글자 조각 다듬기: 기울기 펴기, 붙어 읽힌 칸 나누기 ===== */
  function prep(o) {
    let B = o.list.filter(b => b.t && nos(b.t) && (b.s == null || b.s > .25));
    const r = med(B.filter(b => b.w > b.h * 2.5).map(b => b.r || 0)); if (Math.abs(r) > .004) { const c = Math.cos(-r), s = Math.sin(-r); B = B.map(b => Object.assign({}, b, { x: b.x * c - b.y * s, y: b.x * s + b.y * c })); }
    const out = [];
    for (const b of B) {
      const t = b.t.trim(); let m, q = null;
      if (m = /^(0?\d{2,3}호?) ?([가-힣]{2,4})$/.exec(t)) { if (!/^(일|월|분|건|호|시간)|초과|이[상내]/.test(m[2])) q = [m[1], m[2]]; }
      else if (m = /^(\d) ?([가-힣].*)$/.exec(t)) { if (ROUTE.test(m[2])) q = [m[1], m[2]]; }
      else if (/^20\d\d[.\-]\d\d[.\-]\d\d\s+20\d\d[.\-]\d\d[.\-]\d\d$/.test(t) || /^[-\d.,%]+( +[-\d.,%]+)+$/.test(t)) q = t.split(/ +/);
      else if (/ /.test(t) && t.split(/ +/).some(x => JOB.test(x) || /^20\d\d[.\-]\d\d[.\-]\d\d$/.test(x) || /^[NT]\d{5,8}$/.test(x)) && !/[~()]/.test(t)) { const a = []; t.split(/ +/).forEach(x => { const k = JOB.test(x) || /^20\d\d|^[NT]\d{5}|지사$/.test(x); if (k || !a.length || a[a.length - 1][1]) a.push([x, k]); else a[a.length - 1][0] += ' ' + x; }); q = a.map(x => x[0]); }
      if (!q) { out.push(b); continue; }
      const len = q.reduce((a, x) => a + x.length, 0) + (q.length - 1) * .8; let x = L(b);
      q.forEach(s => { const w = b.w * s.length / len; out.push(Object.assign({}, b, { t: s, x: x + w / 2, w, cut: 1 })); x += w + b.w * .8 / len; });
    }
    return out;
  }

  /* ===== 지사별 · 사람별 · 차량별 숫자 표 ===== */
  function table(B, kind, ctx) {
    const byBr = /^[pcl]$/.test(kind), cols = COLS[kind], txt = TEXT[kind] || [], hh = med(B.map(b => b.h)) || 20;
    const key = b => { const t = nos(b.t); return byBr ? branch(t) : kind === 'veh' ? (/^0?\d{2,3}호?(차량?)?$/.test(t) ? t.replace(/\D/g, '').replace(/^0+/, '') : '') : isName(t) ? t : ''; };
    /* 이름이 세로로 가장 많이 늘어선 줄이 기준 칸 */
    const K = B.map(b => ({ b, k: key(b) })).filter(x => x.k); if (K.length < 1) return null;
    let col = [], sc = -1; const hname = byBr ? /지사/ : kind === 'veh' ? /차량|호차/ : /성명|이름|사원명/;
    for (const a of K) { const g = K.filter(x => Math.abs(x.b.x - a.b.x) < Math.max(a.b.w, hh * 2) * .75), u = new Set(g.map(x => x.k)).size;
      const s = u + (B.some(b => hname.test(nos(b.t)) && Math.abs(b.x - a.b.x) < a.b.w && b.y < a.b.y) ? 2.5 : 0) - a.b.x / 1e5; if (s > sc) { sc = s; col = g; } }
    col.sort((a, b) => a.b.y - b.b.y); const rows = []; for (const c of col) { const p = rows[rows.length - 1]; if (p && c.b.y - p.y < hh * .6) continue; rows.push({ k: c.k, y: c.b.y, b: c.b }); }
    const pitch = rows.length > 1 ? med(rows.slice(1).map((r, i) => r.y - rows[i].y)) : hh * 2, y0 = rows[0].y - pitch * .5, yN = rows[rows.length - 1].y + pitch * .5;
    const kx0 = Math.min(...col.map(c => L(c.b))), kx1 = Math.max(...col.map(c => R(c.b)));
    const rowOf = b => { let q = -1, d = 1e9; rows.forEach((r, i) => { const e = Math.abs(r.y - b.y); if (e < d) { d = e; q = i; } }); return d < Math.min(pitch * .5, hh * 1.1) ? q : -1; };
    /* 칸 경계: 줄마다 글자가 차지한 가로 범위를 겹쳐 보고 묶는다 */
    const val = b => num(b.t) !== null || /^(양호|주의|위험)$/.test(nos(b.t)) || txt.length && /^[A-Z가-힣()]{2,6}$/.test(nos(b.t));
    const D = B.filter(b => b.y > y0 && b.y < yN && L(b) > kx1 - hh * .3 && rowOf(b) >= 0 && val(b) && !(b.s < .5 && nos(b.t).length < 2));
    const C = []; const add = (b, hd) => { let m = null; for (const c of C) if (b.x > c.x0 - hh * .25 && b.x < c.x1 + hh * .25 || c.cx > L(b) && c.cx < R(b)) { if (!m || Math.abs(c.cx - b.x) < Math.abs(m.cx - b.x)) m = c; }
      if (m) { if (!hd) { m.n++; m.cx += (b.x - m.cx) / m.n; m.x0 = Math.min(m.x0, L(b)); m.x1 = Math.max(m.x1, R(b)); } } else C.push({ x0: L(b), x1: R(b), cx: b.x, n: 1, hd: !!hd }); };
    D.sort((a, b) => b.w - a.w || a.x - b.x).forEach(b => add(b));
    /* 제목 줄: 첫 자료 줄 바로 위. 표 제목처럼 혼자 긴 줄은 뺀다 */
    const top = B.filter(b => b.y < y0 && b.y > y0 - Math.max(pitch * 3.2, hh * 7) && R(b) > kx1 && b.w < hh * 14 && /[가-힣%比\d]/.test(b.t) && (b.s == null || b.s > .5) && !/조회|기간|기준\)?$|20\d\d/.test(b.t));
    const hl = []; [...top].sort((a, b) => b.y - a.y).forEach(b => { const q = hl.find(z => Math.abs(z.y - b.y) < hh * .45); if (q) q.a.push(b); else hl.push({ y: b.y, a: [b] }); });
    const leaf = hl[0] ? hl[0].a : []; const wordy = /준수|초과|목표|실적|달성|이내|이상|전체|계|률|율|건|점|판정|일수|발송|응답|만족|차량|직|미완료|분|사고|발생|위험|순위/;
    /* 묶음 이름(아래에 칸이 여럿)과 두 줄짜리 칸 이름 구별: 아래 줄의 글자 사이에 제 자리가 비어 있으면 칸 이름 */
    const isGrp = b => { if (leaf.some(q => q.x > L(b) && q.x < R(b))) return true; const l = leaf.filter(q => q.x < b.x).sort((p, q) => q.x - p.x)[0], r = leaf.filter(q => q.x > b.x).sort((p, q) => p.x - q.x)[0]; return !!l && !!r && L(r) - R(l) < b.w; };
    leaf.filter(b => wordy.test(nos(b.t))).forEach(b => add(b, 1));
    top.filter(b => !leaf.includes(b) && wordy.test(nos(b.t)) && !isGrp(b)).forEach(b => add(b, 1));
    C.sort((a, b) => a.cx - b.cx); if (!C.length) return null;
    /* 칸마다 제목 글자 모으기: 바로 위 이름(leaf)과 그 위 묶음 이름(grp) */
    const low = top.filter(b => C.some(c => Math.abs(c.cx - b.x) < Math.max(b.w / 2, (c.x1 - c.x0) / 2) + hh * .3));
    C.forEach(c => { const a = low.filter(b => Math.abs(b.x - c.cx) < Math.max(b.w * .5, hh * .9) && !C.some(d => d !== c && Math.abs(d.cx - b.x) < Math.abs(c.cx - b.x) - 1)).sort((p, q) => p.y - q.y); c.a = a; c.leaf = nos(a.map(b => b.t).join('')); });
    const grps = hl.length > 1 ? top.filter(b => !leaf.includes(b) && !/차량$|성명|파트장|지사$/.test(nos(b.t))) : [];
    C.forEach(c => { let g = null; grps.forEach(b => { if (!g || Math.abs(b.x - c.cx) < Math.abs(g.x - c.cx)) g = b; }); c.grp = g ? nos(grps.filter(b => Math.abs(b.x - g.x) < hh * 2.5).map(b => b.t).join('')) : ''; });
    /* 제목 차례대로 맞추기 */
    const tg = cols.map(c => Array.isArray(c) ? c : ['', c]), fits = (c, [g, l], ti) => {
      const isT = txt.includes(ti), tx = D.filter(b => b.x > c.x0 - 1 && b.x < c.x1 + 1), words = tx.filter(b => num(b.t) === null).length > tx.length / 2; let s = 0;
      if (c.leaf) s += new RegExp(l).test(c.leaf) ? 3 : g && !/\|$/.test(g) && new RegExp(g).test(c.leaf) && new RegExp(l).test(c.leaf) ? 3 : -2.2;
      if (g && c.grp) { const gg = g.replace(/\|$/, ''); if (new RegExp(gg).test(c.grp) || new RegExp(gg).test(c.leaf)) s += 2; else if (!/\|$/.test(g)) s -= 3; }
      if (tx.length && !(isT && /차량/.test(l)) && words !== isT) s -= 4; return s; };
    const nT = tg.length, nC = C.length, F = Array.from({ length: nT + 1 }, () => new Float64Array(nC + 1)), W = Array.from({ length: nT + 1 }, () => new Uint8Array(nC + 1));
    for (let i = 0; i <= nT; i++) for (let j = 0; j <= nC; j++) { if (!i && !j) continue; let b = -1e9, w = 0;
      if (i && j) { const v = F[i - 1][j - 1] + .8 + fits(C[j - 1], tg[i - 1], i - 1); if (v > b) { b = v; w = 1; } } if (i && F[i - 1][j] - .6 > b) { b = F[i - 1][j] - .6; w = 2; } if (j && F[i][j - 1] - .4 > b) { b = F[i][j - 1] - .4; w = 3; } F[i][j] = b; W[i][j] = w; }
    const map = Array(nT).fill(-1); for (let i = nT, j = nC; i || j;) { const w = W[i][j]; if (w === 1) { map[i - 1] = j - 1; i--; j--; } else if (w === 2) i--; else j--; }
    /* 칸 채우기 */
    const need = [], out = rows.map((r, ri) => { const mine = B.filter(b => rowOf(b) === ri && L(b) > kx1 - hh * .5);
      return Object.assign([r.k].concat(tg.map((_, ti) => { const c = C[map[ti]]; if (!c) return null; const isT = txt.includes(ti);
        const h = mine.filter(b => b.x > c.x0 - hh * .35 && b.x < c.x1 + hh * .35 && C.every(d => d === c || Math.abs(d.cx - b.x) >= Math.abs(c.cx - b.x)));
        if (isT) { const q = h.filter(b => /[가-힣A-Z\d]/.test(b.t)).map(b => nos(b.t)).join(''); return { t: q, s: h.length ? Math.min(...h.map(b => b.s == null ? 1 : b.s)) : 1, c }; }
        const g = h.map(b => ({ v: num(b.t), s: b.s == null ? 1 : b.s, n: nos(b.t).length, t: nos(b.t) })).filter(z => z.v !== null && !(z.n < 2 && z.s < .6)).sort((a, b) => b.n - a.n || b.s - a.s)[0];
        const k = g ? { v: g.v, s: g.s, t: g.t, c } : { v: null, s: 0, c }; if (!g || g.s < .9) need.push({ ri, ti: ti + 1, box: [Math.min(c.x0, c.cx - hh) - hh * .15, r.y - Math.min(pitch * .46, hh * .85), Math.max(c.x1 - c.x0, hh * 2) + hh * .3, Math.min(pitch * .92, hh * 1.7)] }); return k; })), { cut: clipped(r.b, B, hh) }); });
    /* 여러 줄을 합친 차량 칸은 가장 가까운 번호를 쓴다 */
    txt.forEach(ti => { const c = C[map[ti]]; if (!c || !/차량/.test(tg[ti][1])) return; const a = B.filter(b => b.y > y0 && b.y < yN && b.x > c.x0 - hh && b.x < c.x1 + hh && /^0?\d{2,3}호?$/.test(nos(b.t))); if (a.length && a.length < rows.length) out.forEach((r, i) => { const q = a.sort((p, z) => Math.abs(p.y - rows[i].y) - Math.abs(z.y - rows[i].y))[0]; if (!r[ti + 1].t) r[ti + 1] = { t: nos(q.t), s: .8 }; }); });
    if (kind === 'veh' || kind === 'ppl' || kind === 'tm' || kind === 'ov' || kind === 'bev') { /* 차량 칸이 이름 왼쪽에 있는 표 */ const ti = cols.findIndex(c => /차량/.test(Array.isArray(c) ? '' : c)); if (ti >= 0 && map[ti] < 0) { const a = B.filter(b => b.y > y0 && b.y < yN && R(b) < kx0 + hh * .5 && /^0?\d{2,3}호?$/.test(nos(b.t))); if (a.length) out.forEach((r, i) => { const q = a.sort((p, z) => Math.abs(p.y - rows[i].y) - Math.abs(z.y - rows[i].y))[0]; r[ti + 1] = { t: nos(q.t), s: 1 }; }); } }
    return { rows: out, need, map, head: C.map(c => c.grp + '/' + c.leaf), miss: cols.length - map.filter(x => x >= 0).length };
  }
  /* 다시 읽은 칸을 넣고 숫자로 마무리 */
  function finish(t, kind, got, ctx) {
    const txt = TEXT[kind] || [], low = {}, rows = [];
    t.need.forEach((n, i) => { const g = got && got[i], cell = t.rows[n.ri][n.ti]; if (!g) return; if (!g.t && g.ink && g.ink < .3) { g.t = '-'; g.s = .9; } const v = g.t ? num(g.t) : null;
      if (!g.ink) { if (cell.v === null) { cell.v = 0; cell.s = 1; cell.blank = 1; } }
      else if (v !== null && (cell.v === null || g.s > cell.s + .03 && nos(g.t).replace(/%/g, '').length >= nos(cell.t).replace(/%/g, '').length)) { cell.v = v; cell.s = g.s; cell.t = g.t; }
      else if (v !== null && v === cell.v) cell.s = Math.max(cell.s, g.s, .9); });
    t.rows.filter(r => r.slice(1).some((c, i) => c && (txt.includes(i) ? kind === 'm' && /직|CS|기술|영업/.test(c.t) : c.v !== null && !c.blank))).forEach(r => { const ri = rows.length, o = [r[0]]; if (r.cut) { o.cut = 1; low[ri + ',0'] = 1; }
      if (!/^[pcl]$|^veh$/.test(kind)) { const p = person(r[0], ctx.names); o[0] = p[0]; if (p[1]) low[ri + ',0'] = 1; }
      r.slice(1).forEach((c, i) => { const ci = i + 1; if (txt.includes(i)) { let s = c ? c.t || '' : ''; if (/차량/.test(String(COLS[kind][i]))) s = s.replace(/^(0\d\d)\d$/, '$1').replace(/\D/g, '').replace(/^0+/, ''); if (kind === 'm') s = s.replace(/\(직\)/, ''); if (c && c.s < .6) low[ri + ',' + ci] = 1; o.push(s); return; }
        if (!c) { o.push(null); return; } if (c.v === null) { low[ri + ',' + ci] = 1; o.push(null); return; } if (c.s < .7) low[ri + ',' + ci] = 1; o.push(c.blank && (kind === 'veh' || kind === 'ppl' || kind === 'csp' && i === 3) ? null : c.v); });
      rows.push(o); });
    fix(kind, rows); return { rows, low };
  }
  /* 소수점을 놓친 비율은 서로 맞춰 볼 수 있을 때만 바로잡는다 (964 → 96.4) */
  function fix(kind, rows) {
    const pct = { p: [1, 2, 3, 4, 5, 6, 10, 11], c: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 13, 15] }[kind]; if (pct) rows.forEach(r => pct.forEach(i => { if (r[i] > 100 && r[i] <= 1000 && Number.isInteger(r[i])) r[i] = r[i] / 10; }));
    if (kind === 'veh' || kind === 'ppl') rows.forEach(r => { for (let i = 2; i + 2 < r.length; i += 3) { const ok = (t, a) => t > 0 && Math.abs(Math.max(-900, Math.min(200, (2 - a / t) * 100)) - Math.min(200, r[i + 2])) <= 3; const t = r[i], a = r[i + 1]; if (t == null || a == null || r[i + 2] == null || ok(t, a)) continue;
      const u = [[t / 10, a], [t, a / 10], [t / 10, a / 10]].find(z => ok(z[0], z[1])); if (u) { r[i] = Math.round(u[0] * 10) / 10; r[i + 1] = Math.round(u[1] * 10) / 10; } } });
  }

  /* ===== 건별 목록: 고객체감 · 다발보 ===== */
  const HCS = ['사원명', '직무', '발송일', '답변일', '접수경로', '종합만족도', '서비스제공처', '종합의견'], HAL = ['담당차량', '계약번호', '계약처명', '발생일자', '루프번호', '종료처리', '조치일자'];
  function lines(B) { const hh = med(B.map(b => b.h)), a = [...B].sort((p, q) => p.y - q.y), o = []; for (const b of a) { const l = o[o.length - 1]; if (l && Math.abs(l.y - b.y) < hh * .5) { l.b.push(b); l.y += (b.y - l.y) / l.b.length; } else o.push({ y: b.y, b: [b] }); } o.forEach(l => l.b.sort((p, q) => p.x - q.x)); return o; }
  function csList(B, ctx) {
    const low = {}, rows = [], LN = lines(B), count = {}, hh = med(B.map(b => b.h));
    let skip = 0; LN.forEach(l => { const row = l.b.some(b => /^[NT]\d{5,8}/.test(nos(b.t))) || l.b.filter(b => day(b.t)).length; const dt = l.b.filter(b => day(b.t) && nos(b.t).length < 13); if (!dt.length) { if (row) skip++; return; } const d0 = dt[0], left = l.b.filter(b => b.x < d0.x), right = l.b.filter(b => b.x > d0.x && !dt.includes(b));
      const job = left.filter(b => JOB.test(nos(b.t))).pop(), nm = left.filter(b => (!job || b.x < job.x) && isName(nos(b.t)) && !/\*/.test(b.t)).pop(); if (!nm || d0.x - nm.x > (B.W || 1e9) * .3) { if (l.b.length > 3) skip++; return; }
      const route = right.find(b => ROUTE.test(nos(b.t)) && nos(b.t).length < 8), sc = route ? right.filter(b => b.x > route.x && /^\d{1,2}( |$)/.test(b.t.trim())).map(b => +b.t.trim().split(' ')[0]) : [];
      const no = left.findIndex(b => /^[A-Z]{1,2}\d{5,8}/.test(nos(b.t))); let shop = no >= 0 ? nos(left[no].t).replace(/^[A-Z]{1,2}\d+/, '') : ''; if (no >= 0 && !shop && left[no + 1] && !/\*/.test(left[no + 1].t)) shop = left[no + 1].t;
      const cm = right.filter(b => route && b.x > route.x && /[가-힣]/.test(b.t) && !/^(칭찬|제안|불만|기타|문의)$/.test(nos(b.t))).map(b => b.t).join(' ');
      const answered = dt[1] && dt[1].x - d0.x < d0.w * 3, top = sc.filter(v => v <= 10), q = answered ? (top.length > 1 ? top[1] : top[0] > 1 ? top[0] : null) : null;
      const r = [nos(nm.t), job ? nos(job.t) : '', day(d0.t), answered ? day(dt[1].t) : '', route ? nos(route.t).replace(/^\d+/, '') : '', q, shop, cm.replace(/^\d? ?(칭찬|제안|불만|기타|문의)( |$)/, '').slice(0, 80)], ri = rows.length; count[r[0]] = (count[r[0]] || 0) + 1;
      [[0, nm], [1, job], [2, d0]].forEach(([i, b]) => { if (b && b.s != null && b.s < .75) low[ri + ',' + i] = 1; }); if (answered && q == null) low[ri + ',5'] = 1; if (clipped(nm, B, hh)) { r.cut = 1; low[ri + ',0'] = 1; } if (!job && !/공사/.test(r[4])) low[ri + ',1'] = 1; rows.push(r); });
    /* 명단이 없으면 여러 번 나온 이름과 한 획 다른 한 번짜리 이름을 표시 */
    const common = ctx.names && ctx.names.length ? ctx.names : Object.keys(count).filter(k => count[k] >= 3);
    rows.forEach((r, i) => { if (!common.includes(r[0]) && common.some(k => dist(r[0], k) <= 1)) low[i + ',0'] = 1; });
    return { rows, low, head: HCS, skip };
  }
  function almList(B, ctx) {
    const LN = lines(B), hi = LN.findIndex(l => /계약처명/.test(nos(l.b.map(b => b.t).join(''))) && /종료|발생|차량/.test(nos(l.b.map(b => b.t).join('')))), keep = ctx.head;
    const W = [Math.min(...B.map(L)), Math.max(...B.map(R))]; let H;
    if (hi >= 0) { const f = re => LN[hi].b.find(b => re.test(nos(b.t))); H = [/담당차량|^차량|호차/, /계약번호/, /계약처명|서비스제공처/, /발생일/, /루프/, /종료처리|처리결과/, /조치일/].map(f).map(b => b && b.x); ctx.head = { H: LN[hi].b.map(b => [(b.x - W[0]) / (W[1] - W[0])]), K: H.map(x => x == null ? null : (x - W[0]) / (W[1] - W[0])), A: LN[hi].b.map(b => (b.x - W[0]) / (W[1] - W[0])) }; }
    else if (keep) H = keep.K.map(x => x == null ? null : W[0] + x * (W[1] - W[0])); else return { rows: [], low: {}, head: HAL, nohead: 1 };
    const all = hi >= 0 ? LN[hi].b.map(b => b.x) : keep.A.map(x => W[0] + x * (W[1] - W[0])), rows = [], low = {}; 
    LN.slice(hi + 1).forEach(l => { const r = HAL.map(() => ''); let s = 1; l.b.forEach(b => { let n = 0; all.forEach((x, i) => { const e = x > L(b) && x < R(b) ? Math.abs(x - b.x) * .2 : Math.abs(x - b.x); const e0 = all[n] > L(b) && all[n] < R(b) ? Math.abs(all[n] - b.x) * .2 : Math.abs(all[n] - b.x); if (e < e0) n = i; }); const k = H.findIndex(x => x != null && Math.abs(x - all[n]) < 1); if (k >= 0) { r[k] = (r[k] + ' ' + b.t).trim(); if (b.s < .7) s = 0; } });
      const d = l.b.map(b => day(b.t)).filter(Boolean); if (!d.length || !r[2]) return; r[0] = r[0].replace(/\D/g, '').replace(/^0+/, ''); r[1] = nos(r[1]); r[3] = day(r[3]) || d[0]; r[6] = day(r[6]); if (!s) low[rows.length + ',2'] = 1; rows.push(r); });
    return { rows, low, head: HAL };
  }

  /* ===== 근무표 ===== */
  function dutyGrid(B, T, ctx) {
    const hh = med(B.map(b => b.h)), N = B.filter(b => isName(nos(b.t))); let col = [], sc = -1;
    N.forEach(a => { const g = N.filter(b => Math.abs(b.x - a.x) < a.w * .6 && !/^(조석회|휴가|공가|경조휴가|교육출장|유동)/.test(nos(b.t))), q = g.length + (B.some(b => /성명|이름/.test(nos(b.t)) && Math.abs(b.x - a.x) < a.w) ? 3 : 0); if (q > sc) { sc = q; col = g; } });
    col.sort((a, b) => a.y - b.y); const hd = B.find(b => /^(성명|이름)$/.test(nos(b.t)) && Math.abs(b.x - (col[0] || b).x) < hh * 4); if (hd) col = col.filter(b => b.y > hd.y); if (col.length < 2) return null;
    /* 날짜 줄: 1~31이 같은 간격으로 놓인 줄을 찾는다 */
    let best = null; for (const l of lines(B)) { const a = l.b.filter(b => /^\d{1,2}$/.test(nos(b.t)) && +nos(b.t) >= 1 && +nos(b.t) <= 31 && b.x > col[0].x).map(b => [+nos(b.t), b.x]); if (a.length < 8 || l.y > col[0].y) continue;
      for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { const k = (a[j][1] - a[i][1]) / (a[j][0] - a[i][0]); if (!(k > hh * .5)) continue; const o = a[i][1] - k * a[i][0], n = a.filter(z => Math.abs(o + k * z[0] - z[1]) < k * .3).length; if (!best || n > best.n) best = { n, k, o, y: l.y, a }; } }
    if (!best || best.n < 8) return null; const g = best.a.filter(z => Math.abs(best.o + best.k * z[0] - z[1]) < best.k * .3), mx = g.reduce((a, z) => a + z[0], 0) / g.length, my = g.reduce((a, z) => a + z[1], 0) / g.length; best.k = g.reduce((a, z) => a + (z[0] - mx) * (z[1] - my), 0) / g.reduce((a, z) => a + (z[0] - mx) ** 2, 0); best.o = my - best.k * mx;
    const pitch = med(col.slice(1).map((b, i) => b.y - col[i].y)), cars = B.filter(b => R(b) < L(col[0]) + hh && (/^0?\d{2,3}호/.test(nos(b.t)) || /파트장|팀장/.test(nos(b.t)))).map(b => ({ y: b.y, t: nos(b.t) }));
    /* 사이에 빠진 줄(이름을 못 읽은 사람)은 자리를 비워 둔다 */
    const P = []; col.forEach((b, i) => { if (i) { const n = Math.round((b.y - col[i - 1].y) / pitch); for (let q = 1; q < n && n < 4; q++) P.push({ y: col[i - 1].y + (b.y - col[i - 1].y) * q / n, t: '' }); } P.push({ y: b.y, t: nos(b.t) }); });
    const ym = ctx.month || (() => { const q = nos(T), m = /(20\d\d)\D{0,2}(\d{1,2})월/.exec(q) || /(\d\d)[年년]\D?(\d{1,2})[월月]/.exec(q) || /20(\d\d)(0[1-9]|1[0-2]|[1-9])\D{0,3}(?:근무|무표|표)/.exec(q) || /(?:^|\D)(2\d)\D{0,2}(0[1-9]|1[0-2])\D{0,2}01\D{0,3}2\d/.exec(q); return m && +m[2] <= 12 && +m[2] ? (m[1].length === 2 ? '20' + m[1] : m[1]) + '-' + p2(m[2]) : ''; })();
    const days = ym ? new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate() : 31, x = d => best.o + best.k * d;
    /* 아래쪽 주간 · 야간 인원 줄 — 맞춰 보기용 */
    const foot = {}; B.forEach(b => { const t = nos(b.t); if (b.y > P[P.length - 1].y + pitch * .4 && b.y < P[P.length - 1].y + pitch * 4 && /^[AB]$/.test(t) && Math.abs(b.x - col[0].x) < col[0].w * 1.5) foot[t] = b.y; });
    const mask = [Math.min(...col.map(b => b.x)) + med(col.map(b => b.w)) * .62, best.y - pitch * 2, x(1) - best.k * .52, P[P.length - 1].y + pitch * .5];
    const rects = [], box = (d, y) => [x(d) - best.k * .46, y - pitch * .43, best.k * .92, pitch * .86]; P.forEach(p => { for (let d = 1; d <= days; d++) rects.push(box(d, p.y)); });
    const frects = []; ['A', 'B'].forEach(k => { if (foot[k] != null) for (let d = 1; d <= days; d++) frects.push(box(d, foot[k])); });
    const carOf = y => { const c = [...cars].sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0]; return c ? /파트장|팀장/.test(c.t) ? c.t : p2(c.t.replace(/\D/g, '').replace(/^0+/, '')) + '호' : ''; };
    return { P: P.map(p => ({ t: p.t, car: carOf(p.y) })), days, ym, rects, frects, foot: Object.keys(foot).sort(), mask, B, x, k: best.k };
  }
  function dutyDone(g, got, fgot, ctx) {
    const low = {}, rows = g.P.map((p, ri) => { const n = person(p.t, ctx.names), r = [p.car, n[0]]; if (n[1] || !p.t) low[ri + ',1'] = 1;
      for (let d = 0; d < g.days; d++) { const c = got[ri * g.days + d]; let t = ''; if (c && c.ink) { const pr = c.p || {}; t = c.t; const top = Math.max(pr.A || 0, pr.B || 0, pr.D || 0, pr.G || 0, pr.P || 0, pr.K || 0, pr.J || 0); let sure = c.raw >= .35;
        if (pr.A > .15 && pr.J > .15 || /^[AJ]$/.test(t) && c.wide > 1.1 && c.wide < 1.7) t = 'AJ';
        else if (t === 'I' || c.wide < .6 && top < .4 && !(t === 'J' && c.slant > -.67)) { t = '/'; sure = c.slant < -.6 || c.wide < .56; }   // 비스듬한 한 줄
        if (!sure) low[ri + ',' + (d + 2)] = 1; } r.push(t); } return r; });
    /* 아래 인원수와 날짜마다 맞춰 본다. 다른 날은 그 줄에서 자신 없는 칸을 표시 */
    const tot = {}; g.foot.forEach((k, i) => { tot[k] = fgot.slice(i * g.days, (i + 1) * g.days).map(c => c && /^\d{1,2}$/.test(c.t) && c.raw > .5 ? +c.t : null); }); const diff = [];
    for (let d = 0; d < g.days; d++) ['A', 'B'].forEach(k => { const w = tot[k] && tot[k][d]; if (w == null) return; const n = rows.filter(r => !/파트장|팀장/.test(r[0]) && r[d + 2].replace('*', '') === k).length, all = rows.filter(r => r[d + 2].replace('*', '') === k).length; if (n !== w && all !== w) diff.push([d + 1, k, w, n]); });
    return { rows, low, diff, checked: g.foot.length };
  }

  /* ===== 엑셀 시트를 사진과 같은 글자 조각으로 ===== */
  function sheetBoxes(ws, X) {
    const list = [], mg = {}; (ws['!merges'] || []).forEach(m => { mg[m.s.r + ',' + m.s.c] = m; });
    if (!ws['!ref']) return { list, w: 1, h: 1 }; const rg = X.utils.decode_range(ws['!ref']), eR = Math.min(rg.e.r, 1500), eC = Math.min(rg.e.c, 80), hid = (ws['!cols'] || []).map(c => c && c.hidden), hr = (ws['!rows'] || []).map(c => c && c.hidden);
    for (let r = rg.s.r; r <= eR; r++) for (let c = rg.s.c; c <= eC; c++) { if (hid[c] || hr[r]) continue; const q = ws[X.utils.encode_cell({ r, c })]; if (!q || q.v == null || q.v === '') continue; const m = mg[r + ',' + c], c1 = m ? m.e.c : c, r1 = m ? m.e.r : r;
      let t = q.v instanceof Date ? q.v.getFullYear() + '.' + p2(q.v.getMonth() + 1) + '.' + p2(q.v.getDate()) : typeof q.v === 'number' ? (/%/.test(q.z || '') || /%$/.test(q.w || '') ? String(Math.round(q.v * 1000) / 10) + '%' : String(Math.round(q.v * 100) / 100)) : String(q.v).replace(/\s+/g, ' ').trim(); if (!t) continue;
      list.push({ t, s: 1, r: 0, x: (c + c1 + 1) / 2 * 100, y: (r + r1 + 1) / 2 * 40, w: Math.min(96 * (c1 - c + 1), Math.max(40, t.length * 12)), h: 20 }); }
    return { list, w: (eC + 2) * 100, h: (eR + 2) * 40, sheet: 1 };
  }

  const textOf = B => B.map(b => b.t).join(' ').replace(/\s+/g, '');
  async function run(o, ctx, cells) {
    const B = prep(o); B.W = o.w; B.H = o.sheet ? 0 : o.h; const T = textOf([...B].sort((a, b) => a.y - b.y || a.x - b.x)), kind = ctx.kind || kindOf(T, B), sub = ctx.sub || (kind === 'tm' ? subOf(T) : '');
    /* 자료 줄의 날짜가 아니라 제목 쪽 기간 · 기준일 */
    const ttl = [...B].sort((a, b) => a.y - b.y).filter(b => b.y < o.h * .35 || o.sheet && b.y < 320).map(b => b.t).join(' '), pm = /(?:20\d\d[.\-\/] ?)?\d{1,2}[.\-\/] ?\d{1,2}\.? ?~ ?(?:20\d\d[.\-\/] ?)?\d{1,2}[.\-\/] ?\d{1,2}/.exec(ttl), mo = /(20\d\d)\D{0,3}(\d{1,2}) ?월/.exec(ttl) || /()(?:^|\D)(1[0-2]|[1-9]) ?월/.exec(ttl);
    const res = { kind, sub, period: pm ? pm[0] : '', date: pm ? '' : day(ttl), month: mo ? (mo[1] ? mo[1] + '-' : '') + p2(mo[2]) : '', rows: [], low: {} };
    if (!kind) return res;
    if (kind === 'cs' || kind === 'alm') { const r = kind === 'cs' ? csList(B, ctx) : almList(B, ctx); res.brs = [...new Set(B.map(b => nos(b.t)).filter(t => /지사$/.test(t)).map(t => t.replace(/지사$/, '')).filter(t => BR.includes(t)))]; return Object.assign(res, r); }
    if (kind === 'duty') { const g = dutyGrid(B, T, ctx); if (!g) return res; let got, fg; if (o.sheet) { const at = (rc) => { const b = B.find(q => q.x > rc[0] && q.x < rc[0] + rc[2] && q.y > rc[1] && q.y < rc[1] + rc[3]); return b ? { t: nos(b.t).toUpperCase(), ink: 1, raw: 1, p: {} } : { t: '', ink: 0 }; }; got = g.rects.map(at); fg = g.frects.map(at); } else { got = await cells(g.rects, 'ABDGJKPI/'); fg = await cells(g.frects, '0123456789'); }
      const r = dutyDone(g, got, fg, ctx); const q = g.mask; res.masks = [[q[1] / o.h * 1000, q[0] / o.w * 1000, q[3] / o.h * 1000, q[2] / o.w * 1000]].concat(B.filter(b => /\d{6,}|01\d[- ]?\d{3,4}/.test(nos(b.t)) && !/20\d\d/.test(b.t)).map(b => [(b.y - b.h / 2) / o.h * 1000, L(b) / o.w * 1000, (b.y + b.h / 2) / o.h * 1000, R(b) / o.w * 1000])); res.month = g.ym; return Object.assign(res, r); }
    const t = table(B, kind, ctx); if (!t) return res; res.head = t.head; res.lack = t.miss;
    const got = o.sheet ? t.need.map(() => ({ t: '', ink: 0, s: 1 })) : t.need.length && t.need.length < 700 ? await cells(t.need.map(n => n.box)) : null;
    return Object.assign(res, finish(t, kind, got, ctx));
  }
  async function bitmap(f) { let b = await createImageBitmap(f, { imageOrientation: 'from-image' }); const k = 3200 / Math.max(b.width, b.height); if (k < 1) { const s = await createImageBitmap(b, { resizeWidth: Math.round(b.width * k), resizeHeight: Math.round(b.height * k), resizeQuality: 'high' }); b.close(); b = s; } return b; }
  /* 한 번 읽은 글자(o)를 돌려주므로 종류만 바꿔 다시 맞출 때는 사진을 다시 읽지 않아도 된다 */
  async function photo(f, ctx = {}) { const o = ctx.ocr || await ask({ wide: 30, max: 2560 }, await bitmap(f));
    const res = await run(o, ctx, async (r, only) => { if (!r.length) return []; return ask({ rects: r.map(q => [q[0] / o.w, q[1] / o.h, q[2] / o.w, q[3] / o.h]), only }, await bitmap(f)); }); res.ocr = o; return res; }
  async function sheet(ws, X, ctx = {}) { return run(sheetBoxes(ws, X), ctx, null); }
  G.BranchRead = { photo, sheet, run, branch, num, _ask: ask };
})(typeof window === 'undefined' ? globalThis : window);
