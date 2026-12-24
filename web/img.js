// 圖片轉 3D：去背、浮雕、立體公仔，以及 AI 看圖後用基本形狀拼出模型
import * as THREE from 'three';
import * as G from './geom.js';

export async function loadImg(file, max = 420) {
  const b = await createImageBitmap(file), k = Math.min(1, max / Math.max(b.width, b.height)), w = Math.max(2, Math.round(b.width * k)), h = Math.max(2, Math.round(b.height * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(b, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 100) n++;
  // 給 AI 看的版本：透明處補白
  const q = Math.min(1, 1024 / Math.max(b.width, b.height)), a = document.createElement('canvas'); a.width = Math.max(1, Math.round(b.width * q)); a.height = Math.max(1, Math.round(b.height * q)); const ag = a.getContext('2d'); ag.fillStyle = '#fff'; ag.fillRect(0, 0, a.width, a.height); ag.drawImage(b, 0, 0, a.width, a.height);
  return { d, w, h, clear: n > w * h * .01, ai: a, memo: new Map() };
}
const memo = (im, k, fn) => { if (!im.memo.has(k)) { if (im.memo.size > 24) im.memo.clear(); im.memo.set(k, fn()); } return im.memo.get(k); };

// 去背：從圖片邊緣往內找和背景相近的顏色
export const mask = (im, tol) => memo(im, 'm' + tol, () => {
  const { d, w, h } = im, m = new Uint8Array(w * h).fill(1);
  if (im.clear) { for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] >= 128 ? 1 : 0; }
  else if (tol > 0) {
    const edge = []; for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1);
    const med = k => edge.map(i => d[i * 4 + k]).sort((a, b) => a - b)[edge.length >> 1], bg = [med(0), med(1), med(2)], T = tol * 3.2;
    const far = i => Math.hypot(d[i * 4] - bg[0], d[i * 4 + 1] - bg[1], d[i * 4 + 2] - bg[2]);
    const q = edge.filter(i => far(i) < T); for (const i of q) m[i] = 0;
    while (q.length) { const i = q.pop(), x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < m.length && m[j] && far(j) < T) { m[j] = 0; q.push(j); } }
  }
  return m;
});

// 縮成 n 格，每格有沒有東西、平均顏色、亮度
const cells = (im, n, tol) => memo(im, `c${n},${tol}`, () => {
  const { d, w, h } = im, m = mask(im, tol), s = Math.max(w, h) / n, W = Math.max(1, Math.round(w / s)), H = Math.max(1, Math.round(h / s)), on = new Uint8Array(W * H), col = new Float32Array(W * H * 3);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    let c = 0, t = 0, r = [0, 0, 0]; const x1 = Math.max(Math.floor(i * w / W) + 1, Math.floor((i + 1) * w / W)), y1 = Math.max(Math.floor(j * h / H) + 1, Math.floor((j + 1) * h / H));
    for (let y = Math.floor(j * h / H); y < y1; y++) for (let x = Math.floor(i * w / W); x < x1; x++) { const p = y * w + x; t++; if (m[p]) { c++; for (let k = 0; k < 3; k++) r[k] += d[p * 4 + k]; } }
    if (c * 2 >= t) { on[j * W + i] = 1; for (let k = 0; k < 3; k++) col[(j * W + i) * 3 + k] = r[k] / c; }
  }
  // 去掉零星小塊
  const seen = new Int32Array(W * H), size = [0]; let id = 0, big = 0;
  for (let p = 0; p < on.length; p++) if (on[p] && !seen[p]) { id++; let c = 0; const q = [p]; seen[p] = id; while (q.length) { const a = q.pop(), x = a % W; c++; for (const b of [x ? a - 1 : -1, x < W - 1 ? a + 1 : -1, a - W, a + W]) if (b >= 0 && b < on.length && on[b] && !seen[b]) { seen[b] = id; q.push(b); } } size[id] = c; big = Math.max(big, c); }
  for (let p = 0; p < on.length; p++) if (on[p] && size[seen[p]] < big * .02) on[p] = 0;
  // 只有角碰到角的格子會讓模型破面，拿掉其中一格
  for (let again = 1; again;) { again = 0; for (let j = 0; j + 1 < H; j++) for (let i = 0; i + 1 < W; i++) { const a = j * W + i, b = a + 1, c = a + W, e = c + 1; if (on[a] && on[e] && !on[b] && !on[c]) { on[e] = 0; again = 1; } else if (on[b] && on[c] && !on[a] && !on[e]) { on[c] = 0; again = 1; } } }
  return { W, H, on, col };
});

// 把顏色歸成 k 種（多色列印和之後改色都比較好處理）
const quant = (im, key, C, k) => memo(im, `q${key},${k}`, () => {
  const ids = []; C.on.forEach((o, i) => { if (o) ids.push(i); }); const P = ids.map(i => [C.col[i * 3], C.col[i * 3 + 1], C.col[i * 3 + 2]]), D = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2, out = new Array(C.on.length).fill(null); if (!P.length) return out;
  const S = P.filter((_, i) => i % Math.ceil(P.length / 3000) === 0), cs = [S[S.length >> 1]], near = S.map(p => D(p, cs[0]));
  while (cs.length < k) { let b = 0; near.forEach((v, i) => { if (v > near[b]) b = i; }); if (near[b] < 60) break; cs.push(S[b]); S.forEach((p, i) => { near[i] = Math.min(near[i], D(p, S[b])); }); }
  const pick = p => { let b = 0, v = Infinity; cs.forEach((c, i) => { const q = D(p, c); if (q < v) { v = q; b = i; } }); return b; };
  for (let t = 0; t < 7; t++) { const s = cs.map(() => [0, 0, 0, 0]); for (const p of S) { const a = s[pick(p)]; a[0] += p[0]; a[1] += p[1]; a[2] += p[2]; a[3]++; } s.forEach((a, i) => { if (a[3]) cs[i] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; }); }
  const hex = cs.map(c => '#' + c.map(x => Math.round(x).toString(16).padStart(2, '0')).join('')); ids.forEach((i, j) => { out[i] = hex[pick(P[j])]; }); return out;
});

// 前後兩片加側牆，組成封閉實體。front、back：每個格點的 z
function sheet(C, colors, size, front, back, soft) {
  const { W, H, on } = C, N = W + 1, has = (i, j) => i >= 0 && j >= 0 && i < W && j < H && on[j * W + i], k = size / Math.max(W, H), idx = new Map(), v = [], f = [], c = [], pts = [];
  for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) if (has(i, j) || has(i - 1, j) || has(i, j - 1) || has(i - 1, j - 1)) { idx.set(j * N + i, pts.length); pts.push([i, j]); }
  let xy = pts.map(p => [p[0], p[1]]); const nb = pts.map(() => []), wall = [];
  const w4 = (i, j, a, b) => { wall.push([a, b, j * W + i]); const p = idx.get(a), q = idx.get(b); nb[p].push(q); nb[q].push(p); };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (has(i, j)) { const a = j * N + i, b = a + 1, e = a + N, g = e + 1; if (!has(i, j - 1)) w4(i, j, b, a); if (!has(i, j + 1)) w4(i, j, e, g); if (!has(i - 1, j)) w4(i, j, a, e); if (!has(i + 1, j)) w4(i, j, g, b); }
  for (let t = 0; t < soft; t++) xy = xy.map((p, i) => nb[i].length === 2 ? [p[0] * .5 + (xy[nb[i][0]][0] + xy[nb[i][1]][0]) * .25, p[1] * .5 + (xy[nb[i][0]][1] + xy[nb[i][1]][1]) * .25] : p);
  const n = pts.length; for (const F of [front, back]) pts.forEach((p, i) => v.push([(xy[i][0] - W / 2) * k, (H - xy[i][1]) * k, F(p[0], p[1])]));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (has(i, j)) { const [a, b, e, g] = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].map(p => idx.get(p[1] * N + p[0])), h = colors && colors[j * W + i]; f.push([a, e, g, b], [a + n, b + n, g + n, e + n]); c.push(h, h); }
  for (const [a, b, q] of wall) { const x = idx.get(a), y = idx.get(b); f.push([x, x + n, y + n, y]); c.push(colors && colors[q]); }
  if (!f.length) return null; const m = { v, f, c }, y0 = G.bounds(m).min[1]; for (const p of v) p[1] -= y0; return m;
}
// 格點上的亮度（可模糊）
const lum = (im, key, C, blur) => memo(im, `l${key},${blur}`, () => {
  const { W, H, on, col } = C, N = W + 1; let a = new Float32Array(N * (H + 1));
  for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) { let s = 0, n = 0; for (const [x, y] of [[i, j], [i - 1, j], [i, j - 1], [i - 1, j - 1]]) if (x >= 0 && y >= 0 && x < W && y < H && on[y * W + x]) { const p = (y * W + x) * 3; s += (col[p] * .3 + col[p + 1] * .59 + col[p + 2] * .11) / 255; n++; } a[j * N + i] = n ? s / n : -1; }
  for (let t = 0; t < blur; t++) { const b = a.slice(); for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) { const p = j * N + i; if (a[p] < 0) continue; let s = a[p] * 2, n = 2; for (const q of [i ? p - 1 : -1, i < W ? p + 1 : -1, p - N, p + N]) if (q >= 0 && q < a.length && a[q] >= 0) { s += a[q]; n++; } b[p] = s / n; } a = b; }
  return a;
});
// 膨脹高度：解 Poisson 方程，中間厚、邊緣薄
const dome = (im, key, C) => memo(im, 'd' + key, () => {
  const { W, H, on } = C, N = W + 1, a = new Float32Array(N * (H + 1)), at = (i, j) => i >= 0 && j >= 0 && i < W && j < H && on[j * W + i], I = [];
  for (let j = 1; j < H; j++) for (let i = 1; i < W; i++) if (at(i, j) && at(i - 1, j) && at(i, j - 1) && at(i - 1, j - 1)) I.push(j * N + i);
  const om = 2 / (1 + Math.PI / Math.max(12, Math.min(W, H))); for (let t = 0; t < 260; t++) for (const p of I) a[p] += om * ((a[p - 1] + a[p + 1] + a[p - N] + a[p + N] + 1) / 4 - a[p]);
  let mx = 1e-6; for (const x of a) mx = Math.max(mx, x); return a.map(x => Math.sqrt(Math.max(0, x) / mx));
});

export function relief(im, P) {
  const key = `${P.n},${P.tol}`, C = cells(im, P.n, P.tol), L = lum(im, key, C, P.blur), N = C.W + 1;
  let lo = 1, hi = 0; for (const x of L) if (x >= 0) { lo = Math.min(lo, x); hi = Math.max(hi, x); } const r = hi - lo || 1;
  return sheet(C, P.col ? quant(im, key, C, P.k) : null, P.s, (i, j) => { const t = (L[j * N + i] - lo) / r; return P.b + (P.inv ? 1 - t : t) * P.h; }, () => 0, im.clear || P.tol ? 4 : 0);
}
export function puff(im, P) {
  const key = `${P.n},${P.tol}`, C = cells(im, P.n, P.tol), D = dome(im, key, C), L = lum(im, key, C, 2), B = lum(im, key, C, 24), N = C.W + 1, rim = P.h * .06, k = P.h / 2 - rim;
  const z = (i, j, e) => { const p = j * N + i, u = D[p]; return rim + k * u + e * Math.min(1, u * 2.5) * (L[p] - B[p]) * P.e / 100 * P.h * .8; };
  return sheet(C, P.col ? quant(im, key, C, P.k) : null, P.s, (i, j) => Math.max(rim * .5, z(i, j, 1)), P.flat ? () => 0 : (i, j) => -z(i, j, 0), 5);
}

// ---- AI 拼模型 ----
const PROMPT = `You are a 3D modeller. Look at the image and rebuild its main subject as a clean, stylised, recognisable 3D model made of simple parts. Work out the whole object, including the sides and back that are not visible.

Reply with only one JSON object:
{"name":"繁體中文短名","parts":[{"name":"繁體中文部位名","shape":"roundbox","size":[x,y,z],"pos":[x,y,z],"rot":[0,0,0],"color":"#rrggbb","metal":0,"rough":0.6}]}

Rules
- Units are mm. Y is up, +X is the viewer's right, +Z points towards the viewer (the side seen in the image is the +Z side). The ground is y=0 and the lowest part touches it. Make the longest side of the whole model about 100.
- "size" is the full width, height, depth of the part before rotation. "pos" is the CENTRE of the part. "rot" is degrees, applied as X then Y then Z Euler angles (three.js 'XYZ' order) about the part's centre.
- shape is one of: box, roundbox, sphere (stretches to an ellipsoid), cylinder, cone, capsule, torus, tube, wedge (slopes down towards +Z), pyramid, heart, star, lathe, extrude. Cylinder, cone, capsule, tube, torus and lathe have a vertical Y axis; heart, star and extrude face +Z, with size z as thickness.
- lathe needs "profile": 3-24 [radius, height] pairs from bottom to top. Use it for bottles, cups, bulbs, wheels and any turned form.
- extrude needs "points": 3-40 [x, y] pairs outlining a flat silhouette, in order, not self-crossing. Use it for ears, wings, fins, leaves, hair, logos and any irregular flat form.
- Profile and points are scaled to fit size.
- Use 8 to 45 parts. Start with the large masses in the right proportions, then the features that make the subject recognisable (face, markings, handles, windows). Connected parts must overlap by 1-3 mm: nothing floats. Surface details such as eyes must stick out of the surface they sit on; check the surface position there from the part's size.
- Keep symmetrical things symmetrical. Take the colours from the image.
- If the image holds a scene, model the main subject only.`;
const num = (x, a, b, d) => { x = Number(x); return Number.isFinite(x) ? Math.max(a, Math.min(b, x)) : d; }, vec = (a, lo, hi, d) => [0, 1, 2].map(i => num(a?.[i], lo, hi, d));
function part(p) {
  const s = vec(p.size, .4, 400, 10), P = G.prims; let m;
  const list = (a, max) => (Array.isArray(a) ? a : []).filter(q => Array.isArray(q) && q.length > 1 && q.every(x => Number.isFinite(+x))).slice(0, max).map(q => [+q[0], +q[1]]);
  const up = m => G.mapV(m, q => [q[0], -q[2], q[1]]);
  switch (p.shape) {
    case 'roundbox': { m = P.box({ w: s[0], h: s[1], d: s[2] }); let r = { m, edges: G.sharpEdges(m) }, w = Math.min(...s) * .24; for (let i = 0; i < 2; i++) { r = G.bevel(r.m, r.edges, w); w *= .3; } m = r.m; break; }
    case 'sphere': m = P.sphere({ r: 10, n: 32 }); break;
    case 'cylinder': m = P.cylinder({ r: 10, h: 20, n: 36 }); break;
    case 'cone': m = P.cone({ r: 10, r2: 0, h: 20, n: 36 }); break;
    case 'capsule': { const r = Math.max(s[0], s[2]) / 2; m = P.capsule({ r: Math.min(r, s[1] / 2.05), h: s[1], n: 28 }); break; }
    case 'torus': m = P.torus({ r: Math.max(.1, (Math.max(s[0], s[2]) - s[1]) / 2), r2: s[1] / 2, n: 36 }); break;
    case 'tube': m = P.tube({ r: 10, r2: 8, h: 20, n: 36 }); break;
    case 'wedge': m = P.wedge({ w: 10, h: 10, d: 10 }); break;
    case 'pyramid': m = P.pyramid({ w: 10, h: 10 }); break;
    case 'heart': m = up(P.heart({ s: 20, h: 5 })); break;
    case 'star': m = up(P.star({ r: 10, r2: 4.5, h: 5, n: 5 })); break;
    case 'lathe': { const q = list(p.profile, 24).map(a => [Math.max(0, a[0]), a[1]]); if (q.length > 1 && q.some(a => a[0] > 0)) m = G.orient(G.lathe(q, 36)); break; }
    case 'extrude': { const q = list(p.points, 40).filter((a, i, l) => { const b = l[(i + 1) % l.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-6; }); if (q.length > 2) m = up(G.extrudeShape([{ pts: q.map(a => [a[0], -a[1]]) }], 5)); break; }
  }
  if (!m || !m.f.length) m = P.box({ w: 10, h: 10, d: 10 });
  const b = G.bounds(m), c = G.mul(G.add(b.min, b.max), .5); // 置中並撐滿指定尺寸
  m = G.mapV(m, q => q.map((x, i) => (x - c[i]) * (b.size[i] ? s[i] / b.size[i] : 1)));
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...vec(p.rot, -720, 720, 0).map(x => x * Math.PI / 180)));
  return { name: String(p.name || '零件').slice(0, 40), mesh: m, p: vec(p.pos, -400, 400, 0), q: q.toArray(), color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color.toLowerCase() : '#9aa5a1', metal: num(p.metal, 0, 1, 0), rough: num(p.rough, 0, 1, .6), smooth: !['box', 'wedge', 'pyramid', 'star'].includes(p.shape) };
}
export function buildParts(r) {
  const ps = (Array.isArray(r) ? r : r?.parts || []).filter(p => p && typeof p === 'object').slice(0, 80).map(part); if (!ps.length) throw { code: 'invalid_json' };
  return { name: String(r.name || 'AI 模型').slice(0, 30), parts: ps };
}
// App 裡用使用者自己的 Anthropic API 金鑰直接詢問 Claude
async function askAPI(prompt, blob, { signal, onText }) {
  const { key, model } = JSON.parse(window.AndroidApp.getAI() || '{}'); if (!key) throw { code: 'no_key' };
  const b64 = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(blob); });
  const res = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal, headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify({ model, max_tokens: 16000, stream: true, messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } }, { type: 'text', text: prompt }] }] }) });
  if (!res.ok) { const e = await res.json().catch(() => null), msg = e?.error?.message || ''; throw { code: res.status === 401 ? 'bad_key' : res.status === 429 || res.status === 529 ? 'rate_limited' : /credit|billing/i.test(msg) ? 'no_credit' : 'api', message: msg }; }
  const rd = res.body.getReader(), dec = new TextDecoder(); let buf = '', text = '';
  for (;;) { const { done, value } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); const L = buf.split('\n'); buf = L.pop(); for (const l of L) if (l.startsWith('data:')) { const j = JSON.parse(l.slice(5)); if (j.type === 'error') throw { code: 'api', message: j.error?.message }; if (j.delta?.type === 'text_delta') { text += j.delta.text; onText({ text }); } } }
  try { return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch { throw { code: 'invalid_json' }; }
}
export async function aiModel(im, hint, { signal, onCount }) {
  if (window.AndroidApp) { const b = await new Promise(r => im.ai.toBlob(r, 'image/jpeg', .9)); return buildParts(await askAPI(PROMPT + (hint ? '\n\nThe person adds this request about the model: ' + hint : ''), b, { signal, onText: ({ text }) => onCount((text.match(/"shape"/g) || []).length) })); }
  const sample = window.claude?.use ? await window.claude.use('sample') : null, lim = sample && await sample.limits().catch(() => null);
  if (!lim?.images) throw { code: 'images_unavailable' };
  const blob = await new Promise(r => im.ai.toBlob(r, 'image/jpeg', .9));
  return buildParts(await sample.json(PROMPT + (hint ? '\n\nThe person adds this request about the model: ' + hint : ''), { images: [blob], modelTier: 'complex', cache: false, signal, onText: ({ text }) => onCount((text.match(/"shape"/g) || []).length) }));
}
