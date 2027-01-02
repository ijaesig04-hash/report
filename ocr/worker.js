/* 일일 업무보고: 사진 속 글자를 폰 안에서만 읽는다(사진은 어디에도 보내지 않는다 — 사용자 결정).
   PP-OCRv5 글자 찾기(det)·한글 읽기(rec) 모델을 onnxruntime-web으로 돌린다. 출처와 사용 조건은 README.md */
'use strict';
importScripts('ort.wasm.min.js');
/* 처음 한 번만 받고 폰에 보관한다. 이름이 bs-report-v7로 시작해야 sw.js가 지우지 않는다. 모델을 바꾸면 끝 번호를 올린다 */
const STORE = 'bs-report-v7-daily-ocr-1';
let ready = null;
async function file(name) {
  const c = await caches.open(STORE).catch(() => null), key = new URL(name, location.href).href;
  let r = c && await c.match(key);
  if (!r) { r = await fetch(key); if (!r.ok) throw Error('model ' + r.status); if (c) await c.put(key, r.clone()).catch(() => {}); }
  return r.arrayBuffer();
}
async function load() {
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = new URL('./', location.href).href;
  const [wasm, det, rec, dict] = await Promise.all(['ort-wasm-simd-threaded.wasm', 'det.onnx', 'rec.onnx', 'dict.txt'].map(file));
  ort.env.wasm.wasmBinary = wasm;
  const words = [...new TextDecoder().decode(dict).replace(/\n$/, '').split('\n').map(x => x.replace(/\r$/, '')), ' ']; // 첫 줄은 빈칸(글자 없음), 마지막은 띄어쓰기
  const open = m => ort.InferenceSession.create(new Uint8Array(m), { executionProviders: ['wasm'] });
  return { det: await open(det), rec: await open(rec), words };
}
const canvas = (w, h) => { const c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; return [c, g]; };
/* 모델 입력: 채널 순서 BGR */
function tensor(g, w, h, mean, std) {
  const p = g.getImageData(0, 0, w, h).data, n = w * h, t = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) t[k * n + i] = (p[i * 4 + 2 - k] / 255 - mean[k]) / std[k];
  return new ort.Tensor('float32', t, [1, 3, h, w]);
}
/* 글자 줄 찾기: 확률 지도에서 이어진 덩어리를 묶고, 기운 만큼 돌린 네모로 만든다 */
function boxes(p, w, h) {
  const seen = new Uint8Array(w * h), out = [], q = new Int32Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || p[s] < .3) continue;
    let a = 0, b = 0, sum = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
    q[b++] = s; seen[s] = 1;
    while (a < b) {
      const i = q[a++], x = i % w, y = (i / w) | 0; sum += p[i]; sx += x; sy += y; sxx += x * x; sxy += x * y;
      for (const [j, ok] of [[i - 1, x > 0], [i + 1, x < w - 1], [i - w, y > 0], [i + w, y < h - 1]]) if (ok && !seen[j] && p[j] >= .3) { seen[j] = 1; q[b++] = j; }
    }
    if (b < 12 || sum / b < .5) continue;
    const cx = sx / b, cy = sy / b, vx = sxx / b - cx * cx, k = vx > 30 ? (sxy / b - cx * cy) / vx : 0, r = Math.abs(k) < .5 ? Math.atan(k) : 0, co = Math.cos(r), si = Math.sin(r);
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (let i = 0; i < b; i++) { const x = q[i] % w - cx, y = ((q[i] / w) | 0) - cy, u = x * co + y * si, v = y * co - x * si; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
    const bw = u1 - u0 + 1, bh = v1 - v0 + 1, d = bw * bh * 1.6 / (2 * (bw + bh)); if (bh < 3) continue;
    const mu = (u0 + u1) / 2, mv = (v0 + v1) / 2;
    out.push({ x: cx + mu * co - mv * si, y: cy + mu * si + mv * co, w: bw + 2 * d, h: bh + 2 * d, r });
  }
  return out;
}
async function read(bmp, wide, max = 1600) {
  const M = await (ready ||= load().catch(e => { ready = null; throw e; }));
  const s = Math.min(max > 1600 ? 2 : 1, max / Math.max(bmp.width, bmp.height)) * (Math.max(bmp.width, bmp.height) < 1000 ? 1.6 : 1), w = Math.max(32, Math.round(bmp.width * s / 32) * 32), h = Math.max(32, Math.round(bmp.height * s / 32) * 32);
  const [, g] = canvas(w, h); g.drawImage(bmp, 0, 0, w, h);
  const o = await M.det.run({ [M.det.inputNames[0]]: tensor(g, w, h, [.406, .456, .485], [.225, .224, .229]) }), list = boxes(o[M.det.outputNames[0]].data, w, h), out = [], fx = bmp.width / w, fy = bmp.height / h;
  for (const b of list) {
    /* 접수내용처럼 긴 문장은 건수와 상관없어 건너뛴다 */
    if (b.w / b.h > wide) { out.push({ ...b, t: '' }); continue; }
    const W = Math.max(48, Math.min(960, Math.ceil(48 * b.w / b.h / 8) * 8)), [, c] = canvas(W, 48);
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, 48); c.scale(W / b.w, 48 / b.h); c.translate(b.w / 2, b.h / 2); c.rotate(-b.r); c.translate(-b.x, -b.y); c.scale(1 / fx, 1 / fy); c.drawImage(bmp, 0, 0);
    const z = (await M.rec.run({ [M.rec.inputNames[0]]: tensor(c, W, 48, [.5, .5, .5], [.5, .5, .5]) }))[M.rec.outputNames[0]], [, T, C] = z.dims, d = z.data;
    let t = '', last = 0, sc = 0, n = 0;
    for (let i = 0; i < T; i++) { let m = 0, v = -1; for (let j = 0; j < C; j++) if (d[i * C + j] > v) { v = d[i * C + j]; m = j; } if (m && m !== last) { t += M.words[m] || ''; sc += v; n++; } last = m; }
    out.push({ ...b, t: t.trim(), s: n ? sc / n : 0 });
  }
  return { w, h, list: out };
}
/* 표의 칸만 골라 다시 읽기(branch.html): rects=[[x,y,w,h]…](사진 크기 대비 0~1), only=그 칸에 나올 수 있는 글자(없으면 아무 글자).
   돌려주는 값: t 글자, s 확신, ink 칸 안에 글자가 차지한 높이 비율(0이면 빈칸) */
async function cells(bmp, rects, only) {
  const M = await (ready ||= load().catch(e => { ready = null; throw e; })), out = [];
  const ids = only ? [...only].map(c => M.words.indexOf(c)).filter(i => i > 0) : null;
  for (const [x, y, w, h] of rects) {
    const sx = x * bmp.width, sy = y * bmp.height, sw = Math.max(2, w * bmp.width), sh = Math.max(2, h * bmp.height), iw = Math.max(8, Math.min(900, Math.round(sw * 48 / sh))), [, g] = canvas(iw, 48);
    g.drawImage(bmp, sx, sy, sw, sh, 0, 0, iw, 48);
    /* 바탕색과 많이 다른 점이 글자. 가장 긴 덩어리만 잡아 칸 선을 잘라낸다 */
    const d = g.getImageData(0, 0, iw, 48).data, grey = i => d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11, bright = i => Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]), back = f => { const q = new Uint32Array(32); for (let i = 0; i < iw * 48; i++) q[f(i) >> 3]++; return q.indexOf(Math.max(...q)) * 8 + 4; };
    /* 진한 색을 칠한 칸(빨강 바탕에 검정 글자)은 가장 밝은 색 하나로 보면 글자가 드러난다 */
    let lum = grey, bg = back(grey), dark = bg < 135; if (dark) { lum = bright; bg = back(bright); } let y0, y1, x0, x1, n, sx1, sy1, sxx, syy, sxy;
    const scan = lim => { y0 = 99; y1 = -1; x0 = 9999; x1 = -1; n = sx1 = sy1 = sxx = syy = sxy = 0;
      for (let yy = 5; yy < 43; yy++) for (let xx = 2; xx < iw - 2; xx++) if (Math.abs(lum(yy * iw + xx) - bg) > lim) { n++; sx1 += xx; sy1 += yy; sxx += xx * xx; syy += yy * yy; sxy += xx * yy; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; } };
    scan(55); if (n < 10) { scan(36); if (n < 30) n = 0; }
    /* 비스듬한 한 줄(/)이면 -1에 가깝다 */
    const slant = n ? (sxy / n - sx1 / n * sy1 / n) / Math.sqrt(Math.max(1e-6, (sxx / n - (sx1 / n) ** 2) * (syy / n - (sy1 / n) ** 2))) : 0;
    if (n < 10) { out.push({ t: '', s: 1, ink: 0 }); continue; }
    const ink = (y1 - y0 + 1) / 48;
    if (!ids && ink < .16) { out.push({ t: '-', s: .95, ink }); continue; }
    /* 글자 하나짜리 칸은 떨어져 있는 티끌과 옆 칸 선을 빼고 가장 큰 덩어리만 남긴다 */
    if (ids) { const cols = new Uint16Array(iw); for (let yy = 5; yy < 43; yy++) for (let xx = 2; xx < iw - 2; xx++) if (Math.abs(lum(yy * iw + xx) - bg) > 55) cols[xx]++;
      let q = [0, 0, 0], a = -1, gap = 0, sum = 0; for (let xx = 0; xx <= iw; xx++) { const v = xx < iw && cols[xx] < 37 ? cols[xx] : 0; if (v > 1) { if (a < 0) a = xx, sum = 0; sum += v; gap = 0; } else if (a >= 0 && (++gap > 4 || xx === iw)) { const e = xx - gap, mid = 1 - Math.abs((a + e) / 2 / iw - .5); if (sum * mid > q[0]) q = [sum * mid, a, e]; a = -1; } }
      if (q[0]) { x0 = q[1]; x1 = q[2]; y0 = 99; y1 = -1; const rw = new Uint16Array(48); for (let yy = 5; yy < 43; yy++) for (let xx = x0; xx <= x1; xx++) if (Math.abs(lum(yy * iw + xx) - bg) > 55) rw[yy]++; for (let yy = 5; yy < 43; yy++) if (rw[yy] > 1 && rw[yy] < (x1 - x0 + 1) * 1.01) { y0 = Math.min(y0, yy); y1 = Math.max(y1, yy); } if (y1 < 0) { y0 = 5; y1 = 42; } } }
    /* 글자만 남기고 둘레에 여백을 둔다 */
    const bw = x1 - x0 + 1, bh = Math.max(y1 - y0 + 1, 14), pad = bh * .3, cw = bw + pad * 2, ch = bh + pad * 2, W = Math.max(48, Math.min(640, Math.ceil(48 * cw / ch / 8) * 8)), [, c] = canvas(W, 48), k = sh / 48, kx = sw / iw;
    c.fillStyle = `rgb(${d[0]},${d[1]},${d[2]})`; { const q = ((24 * iw + 2) * 4); c.fillStyle = `rgb(${d[q]},${d[q + 1]},${d[q + 2]})`; } c.fillRect(0, 0, W, 48);
    const dw = Math.min(W, 48 * cw / ch); c.drawImage(bmp, sx + (x0 - pad) * kx, sy + (y0 - pad) * k, cw * kx, ch * k, (W - dw) / 2, 0, dw, 48);
    if (dark) { const q = c.getImageData(0, 0, W, 48); for (let i = 0; i < q.data.length; i += 4) q.data[i] = q.data[i + 1] = q.data[i + 2] = Math.max(q.data[i], q.data[i + 1], q.data[i + 2]); c.putImageData(q, 0, 0); }
    const z = (await M.rec.run({ [M.rec.inputNames[0]]: tensor(c, W, 48, [.5, .5, .5], [.5, .5, .5]) }))[M.rec.outputNames[0]], [, T, C] = z.dims, v = z.data;
    let t = '', last = 0, sc = 0, m = 0;
    if (ids) { /* 정해진 글자 안에서만 고른다 */
      const best = ids.map(j => { let b = 0; for (let i = 0; i < T; i++) b = Math.max(b, v[i * C + j]); return b; }), all = best.reduce((a, b) => a + b, 0) || 1, ord = best.map((b, i) => [b, only[i]]).sort((a, b) => b[0] - a[0]);
      out.push({ t: ord[0][1], s: ord[0][0] / all, raw: ord[0][0], alt: ord[1]?.[1], ink, wide: bw / bh, slant, p: Object.fromEntries(ord.map(q => [q[1], q[0]])) }); continue;
    }
    for (let i = 0; i < T; i++) { let a = 0, b = -1; for (let j = 0; j < C; j++) if (v[i * C + j] > b) { b = v[i * C + j]; a = j; } if (a && a !== last) { t += M.words[a] || ''; sc += b; m++; } last = a; }
    out.push({ t: t.trim(), s: m ? sc / m : 0, ink });
  }
  return out;
}
onmessage = async e => { const { id, bmp, wide, max, rects, only } = e.data; try { postMessage({ id, ok: rects ? await cells(bmp, rects, only) : await read(bmp, wide, max) }); } catch (x) { postMessage({ id, err: String(x && x.message || x) }); } finally { bmp.close?.(); } };
