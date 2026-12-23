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
onmessage = async e => { const { id, bmp, wide, max } = e.data; try { postMessage({ id, ok: await read(bmp, wide, max) }); } catch (x) { postMessage({ id, err: String(x && x.message || x) }); } finally { bmp.close?.(); } };
