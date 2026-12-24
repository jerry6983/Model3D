// 多邊形網格運算。網格 = { v:[[x,y,z]...], f:[[頂點編號...]...], c:[顏色或 null...] }
// 每個函式都回傳新的網格，不改動傳入的資料（復原功能靠這點運作）。
import { ShapeUtils, Vector2 } from 'three';

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const norm = a => { const l = len(a); return l > 1e-12 ? mul(a, 1 / l) : [0, 0, 0]; };
export const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const centroid = ps => { let s = [0, 0, 0]; for (const p of ps) s = add(s, p); return mul(s, 1 / (ps.length || 1)); };

const K = 1e8; // 邊的鍵值：小編號 * K + 大編號
export const ekey = (a, b) => a < b ? a * K + b : b * K + a;
export const everts = k => [Math.floor(k / K), k % K];

export const mk = (v, f, c) => ({ v, f, c: c || f.map(() => null) });

export function faceNormal(v, f) { // Newell 法，凹多邊形也適用
  let x = 0, y = 0, z = 0;
  for (let i = 0, n = f.length; i < n; i++) {
    const a = v[f[i]], b = v[f[(i + 1) % n]];
    x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]);
  }
  const l = Math.hypot(x, y, z);
  return l > 1e-14 ? [x / l, y / l, z / l] : [0, 0, 0];
}

const topoCache = new WeakMap();
export function topo(m) { // 只跟面的連接方式有關，所以用 f 當快取鍵
  let t = topoCache.get(m.f);
  if (t) return t;
  const edges = new Map(), vf = [];
  m.f.forEach((f, fi) => {
    for (let i = 0; i < f.length; i++) {
      const a = f[i], b = f[(i + 1) % f.length], k = ekey(a, b);
      const e = edges.get(k); e ? e.push(fi) : edges.set(k, [fi]);
      (vf[a] || (vf[a] = [])).push(fi);
    }
  });
  topoCache.set(m.f, t = { edges, vf });
  return t;
}

// 多邊形切成三角形（回傳面內的角編號）
export function triangulate(v, f) {
  if (f.length === 3) return [[0, 1, 2]];
  const n = faceNormal(v, f);
  if (f.length === 4) {
    const p = f.map(i => v[i]);
    const ok = (a, b, c) => dot(cross(sub(p[b], p[a]), sub(p[c], p[a])), n) > 0;
    if (ok(0, 1, 2) && ok(0, 2, 3)) return [[0, 1, 2], [0, 2, 3]];
    return [[1, 2, 3], [1, 3, 0]];
  }
  if (f.length < 130) { const t = convexTris(v, f, n); if (t) return t; }
  const u = norm(Math.abs(n[0]) > .8 ? cross([0, 1, 0], n) : cross([1, 0, 0], n)), w = cross(n, u);
  return ShapeUtils.triangulateShape(f.map(i => new Vector2(dot(v[i], u), dot(v[i], w))), []);
}

// 凸多邊形：逐一切角，保留共線的點，匯出才不會有縫
function convexTris(v, f, n) {
  const ar = (a, b, c) => dot(cross(sub(v[f[b]], v[f[a]]), sub(v[f[c]], v[f[a]])), n), L = f.map((_, i) => i), out = [];
  let tot = 0; for (let i = 1; i + 1 < L.length; i++) tot += ar(0, i, i + 1);
  const eps = tot * 1e-7; for (let i = 0; i < L.length; i++) if (ar(i, (i + 1) % L.length, (i + 2) % L.length) < -eps) return null;
  while (L.length > 3) {
    let best = -1, q = 0, ba = 0;
    for (let i = 0; i < L.length; i++) {
      const a = L[(i + L.length - 1) % L.length], b = L[i], c = L[(i + 1) % L.length], A = ar(a, b, c); if (A <= eps || tot - A <= eps) continue;
      const w = A / Math.max(...[[a, b], [b, c], [c, a]].map(([x, y]) => { const d = sub(v[f[x]], v[f[y]]); return dot(d, d); }));
      if (w > q) { q = w; best = i; ba = A; }
    }
    if (best < 0) return null;
    out.push([L[(best + L.length - 1) % L.length], L[best], L[(best + 1) % L.length]]); L.splice(best, 1); tot -= ba;
  }
  out.push(L); return out;
}
// 布林運算後，邊上多出的點要補進相鄰的三角形，模型才會封閉
export function sealT(m) {
  const b = bounds(m), tol = Math.max(...b.size) * 4e-5;
  for (let pass = 0; pass < 3; pass++) {
    const { edges } = topo(m), open = [...edges].filter(e => e[1].length === 1), bv = [...new Set(open.flatMap(e => everts(e[0])))], ins = new Map();
    if (!open.length) break;
    for (const [k] of open) {
      const [i, j] = everts(k), A = m.v[i], d = sub(m.v[j], A), L = len(d); if (!L) continue; const on = [];
      for (const p of bv) if (p !== i && p !== j) { const q = sub(m.v[p], A), t = dot(q, d) / L; if (t > tol && t < L - tol && len(sub(q, mul(d, t / L))) < tol) on.push([t, p]); }
      if (on.length) ins.set(k, { i, pts: on.sort((x, y) => x[0] - y[0]).map(x => x[1]) });
    }
    if (!ins.size) break;
    const f = [], c = [];
    m.f.forEach((g, fi) => { const h = insertPts(g, (a, b) => { const e = ins.get(ekey(a, b)); return e ? (e.i === a ? e.pts : [...e.pts].reverse()) : null; }); if (h === g) { f.push(g); c.push(m.c[fi]); } else for (const t of triangulate(m.v, h)) { f.push(t.map(x => h[x])); c.push(m.c[fi]); } });
    m = compact({ v: m.v, f, c }).m;
  }
  return m;
}

export function compact(m) { // 移除沒用到的頂點和壞掉的面
  const f = [], c = [];
  m.f.forEach((face, i) => {
    const g = face.filter((x, j) => x !== face[(j + 1) % face.length]);
    if (g.length > 2 && new Set(g).size > 2) { f.push(g); c.push(m.c[i]); }
  });
  const map = new Map(), v = [];
  const nf = f.map(g => g.map(i => { let j = map.get(i); if (j === undefined) { map.set(i, j = v.length); v.push(m.v[i]); } return j; }));
  return { m: { v, f: nf, c }, map };
}

export function weld(m, eps) {
  const b = bounds(m); eps = eps || Math.max(b.size[0], b.size[1], b.size[2]) * 1e-5 || 1e-6;
  const grid = new Map(), rep = [], v = [];
  m.v.forEach((p, i) => {
    const q = p.map(x => Math.floor(x / eps));
    let hit = -1;
    for (let x = -1; x < 2 && hit < 0; x++) for (let y = -1; y < 2 && hit < 0; y++) for (let z = -1; z < 2 && hit < 0; z++) {
      const h = grid.get((q[0] + x) + ',' + (q[1] + y) + ',' + (q[2] + z));
      if (h !== undefined && len(sub(v[h], p)) <= eps) hit = h;
    }
    if (hit < 0) { hit = v.length; v.push(p); grid.set(q.join(), hit); }
    rep[i] = hit;
  });
  return compact({ v, f: m.f.map(f => f.map(i => rep[i])), c: m.c }).m;
}

export function bounds(m) {
  const a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity];
  for (const p of m.v) for (let i = 0; i < 3; i++) { if (p[i] < a[i]) a[i] = p[i]; if (p[i] > b[i]) b[i] = p[i]; }
  if (!m.v.length) return { min: [0, 0, 0], max: [0, 0, 0], size: [0, 0, 0] };
  return { min: a, max: b, size: sub(b, a) };
}
export const mapV = (m, fn) => ({ v: m.v.map(fn), f: m.f, c: m.c });
export const flip = m => ({ v: m.v, f: m.f.map(f => [...f].reverse()), c: m.c });
export function concat(ms) {
  const v = [], f = [], c = [];
  for (const m of ms) { const o = v.length; for (const p of m.v) v.push(p); m.f.forEach((g, i) => { f.push(g.map(x => x + o)); c.push(m.c[i]); }); }
  return { v, f, c };
}

// ---- 基本形狀（單位 mm，底部貼在 y=0）----
const ring = (r, y, n, off = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + off; return [Math.cos(a) * r, y, -Math.sin(a) * r]; });

// 輪廓 [半徑, 高度] 由下往上繞一圈；半徑 0 會收成一點
export function lathe(profile, n) {
  const v = [], f = [], rows = profile.map(([r, y]) => {
    if (r < 1e-6) { v.push([0, y, 0]); return [v.length - 1]; }
    const o = v.length; v.push(...ring(r, y, n)); return Array.from({ length: n }, (_, i) => o + i);
  });
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) {
    const a = rows[j], b = rows[j + 1], k = (i + 1) % n;
    if (a.length === 1 && b.length === 1) continue;
    if (a.length === 1) f.push([a[0], b[k], b[i]]);
    else if (b.length === 1) f.push([a[i], a[k], b[0]]);
    else f.push([a[i], a[k], b[k], b[i]]);
  }
  const lo = rows[0], hi = rows[rows.length - 1];
  if (lo.length > 1) f.push([...lo].reverse());
  if (hi.length > 1) f.push([...hi]);
  return mk(v, f);
}
// 2D 輪廓往上長成立體。loops：[{pts:[[x,z]...], holes:[[[x,z]...]...]}]
export function extrudeShape(loops, h) {
  const v = [], f = [];
  for (const { pts, holes = [] } of loops) {
    const V = a => a.map(p => new Vector2(p[0], -p[1]));
    let o = V(pts); if (ShapeUtils.area(o) < 0) o.reverse();
    const hs = holes.map(x => { const q = V(x); if (ShapeUtils.area(q) > 0) q.reverse(); return q; });
    const all = [o, ...hs], base = v.length, n = all.reduce((s, l) => s + l.length, 0);
    for (const y of [0, h]) for (const l of all) for (const p of l) v.push([p.x, y, -p.y]);
    if (!hs.length) { const t = o.map((_, i) => base + n + i); f.push(t, t.map(i => i - n).reverse()); }
    else for (const t of ShapeUtils.triangulateShape(o, hs)) { f.push(t.map(i => base + n + i)); f.push([base + t[2], base + t[1], base + t[0]]); }
    let s = base;
    for (const l of all) { for (let i = 0; i < l.length; i++) { const a = s + i, b = s + (i + 1) % l.length; f.push([a, b, b + n, a + n]); } s += l.length; }
  }
  return mk(v, f);
}
const star = (n, R, r) => Array.from({ length: n * 2 }, (_, i) => { const a = i / n * Math.PI - Math.PI / 2, q = i % 2 ? r : R; return [Math.cos(a) * q, Math.sin(a) * q]; });
const heart = () => Array.from({ length: 40 }, (_, i) => { const t = i / 40 * Math.PI * 2; return [Math.sin(t) ** 3 * 10.6, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * .66]; });

export const prims = {
  box: ({ w, h, d }) => { const x = w / 2, z = d / 2; return mk([[-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z], [-x, h, z], [x, h, z], [x, h, -z], [-x, h, -z]], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]]); },
  sphere: ({ r, n }) => { const k = Math.max(4, Math.round(n / 2)); return lathe(Array.from({ length: k + 1 }, (_, i) => { const a = i / k * Math.PI; return [i % k ? Math.sin(a) * r : 0, r - Math.cos(a) * r]; }), n); },
  cylinder: ({ r, h, n }) => lathe([[r, 0], [r, h]], n),
  cone: ({ r, r2, h, n }) => lathe([[r, 0], [r2, h]], n),
  capsule: ({ r, h, n }) => { const k = Math.max(2, Math.round(n / 4)), p = [], m = Math.max(h - 2 * r, .01); for (let i = 0; i <= k; i++) { const a = i / k * Math.PI / 2; p.push([i ? Math.sin(a) * r : 0, r - Math.cos(a) * r]); } for (let i = 0; i <= k; i++) { const a = i / k * Math.PI / 2; p.push([i < k ? Math.cos(a) * r : 0, r + m + Math.sin(a) * r]); } return lathe(p, n); },
  tube: ({ r, r2, h, n }) => { const a = Math.min(r2, r * .98), A = lathe([[r, 0], [r, h]], n), f = A.f.slice(0, n), v = [...ring(r, 0, n), ...ring(r, h, n), ...ring(a, 0, n), ...ring(a, h, n)]; for (let i = 0; i < n; i++) { const k = (i + 1) % n; f.push([2 * n + k, 2 * n + i, 3 * n + i, 3 * n + k], [n + i, n + k, 3 * n + k, 3 * n + i], [k, i, 2 * n + i, 2 * n + k]); } return mk(v, f); },
  torus: ({ r, r2, n }) => { const k = Math.max(6, Math.round(n / 2)), v = [], f = []; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i / n * Math.PI * 2, b = j / k * Math.PI * 2, q = r + Math.cos(b) * r2; v.push([Math.cos(a) * q, r2 + Math.sin(b) * r2, -Math.sin(a) * q]); } for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = (i + 1) % n, b = (j + 1) % k; f.push([i * k + j, a * k + j, a * k + b, i * k + b]); } return mk(v, f); },
  wedge: ({ w, h, d }) => { const x = w / 2, z = d / 2; return mk([[-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z], [x, h, -z], [-x, h, -z]], [[0, 1, 4, 5], [1, 2, 4], [2, 3, 5, 4], [3, 0, 5], [3, 2, 1, 0]]); },
  pyramid: ({ w, h }) => { const x = w / 2; return mk([[-x, 0, x], [x, 0, x], [x, 0, -x], [-x, 0, -x], [0, h, 0]], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4], [3, 2, 1, 0]]); },
  stairs: ({ w, h, d, n }) => { const p = [[-d / 2, 0]]; for (let i = 0; i < n; i++) p.push([-d / 2 + d * i / n, h * (i + 1) / n], [-d / 2 + d * (i + 1) / n, h * (i + 1) / n]); p.push([d / 2, 0]); const k = p.length, v = [-1, 1].flatMap(s => p.map(q => [s * w / 2, q[1], -q[0]])), f = [p.map((_, i) => i).reverse(), p.map((_, i) => i + k)]; for (let i = 0; i < k; i++) { const j = (i + 1) % k; f.push([i, j, j + k, i + k]); } return orient(mk(v, f)); },
  star: ({ r, r2, h, n }) => extrudeShape([{ pts: star(n, r, r2) }], h),
  heart: ({ s, h }) => extrudeShape([{ pts: heart().map(p => [p[0] * s / 21, p[1] * s / 21]) }], h),
  plane: ({ w, d, n }) => { const v = [], f = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) v.push([(i / n - .5) * w, 0, (j / n - .5) * d]); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; f.push([a + n + 1, a + n + 2, a + 1, a]); } return mk(v, f); },
};

export function volume(m) { let s = 0; for (const f of m.f) for (const [a, b, c] of triangulate(m.v, f)) s += dot(m.v[f[a]], cross(m.v[f[b]], m.v[f[c]])); return s / 6; }
export const orient = m => volume(m) < 0 ? flip(m) : m;

// ---- 編輯運算 ----
// 擠出與內縮共用：把選到的面抬高 d、往內縮 t
export function ringOp(m, sel, { d = 0, t = 0, each = false }) {
  const { edges } = topo(m), ids = [...sel], v = m.v.slice(), f = m.f.slice(), c = m.c.slice();
  const groups = each ? ids.map(i => [i]) : components(m, sel);
  for (const g of groups) {
    const inG = new Set(g), next = new Map(), prev = new Map(), nv = new Map(); let open = true;
    for (const fi of g) {
      const fc = m.f[fi], n = faceNormal(m.v, fc);
      for (let i = 0; i < fc.length; i++) {
        const a = fc[i], b = fc[(i + 1) % fc.length];
        nv.set(a, add(nv.get(a) || [0, 0, 0], n));
        const own = edges.get(ekey(a, b));
        if (own.filter(x => inG.has(x)).length === 1) { next.set(a, b); prev.set(b, a); if (own.length > 1) open = false; }
      }
    }
    const map = new Map();
    for (const [a, s] of nv) {
      const n = norm(s); let p = m.v[a];
      if (t && next.has(a) && prev.has(a)) {
        const i1 = norm(cross(n, sub(p, m.v[prev.get(a)]))), i2 = norm(cross(n, sub(m.v[next.get(a)], p)));
        p = add(p, mul(add(i1, i2), t / Math.max(.25, 1 + dot(i1, i2))));
      }
      let k = d; if (d && !each) { const own = g.filter(fi => m.f[fi].includes(a)); k = d / Math.max(.4, own.reduce((q, fi) => q + dot(n, faceNormal(m.v, m.f[fi])), 0) / own.length); }
      map.set(a, v.length); v.push(add(p, mul(n, k)));
    }
    if (open && next.size && d) for (const fi of g) { f.push([...m.f[fi]].reverse()); c.push(m.c[fi]); }
    for (const fi of g) {
      const fc = m.f[fi];
      for (let i = 0; i < fc.length; i++) {
        const a = fc[i], b = fc[(i + 1) % fc.length];
        if (next.get(a) === b) { f.push([a, b, map.get(b), map.get(a)]); c.push(m.c[fi]); }
      }
      f[fi] = fc.map(x => map.get(x));
    }
  }
  return compactKeepFaces({ v, f, c });
}
function compactKeepFaces(m) { // 面的編號不變，選取才不會跑掉
  const map = new Map(), v = [];
  return { v, f: m.f.map(g => g.map(i => { let j = map.get(i); if (j === undefined) { map.set(i, j = v.length); v.push(m.v[i]); } return j; })), c: m.c };
}
export function components(m, sel) {
  const { edges } = topo(m), left = new Set(sel), out = [];
  while (left.size) {
    const s = left.values().next().value, g = [s], q = [s]; left.delete(s);
    while (q.length) { const f = m.f[q.pop()]; for (let i = 0; i < f.length; i++) for (const o of edges.get(ekey(f[i], f[(i + 1) % f.length]))) if (left.has(o)) { left.delete(o); g.push(o); q.push(o); } }
    out.push(g);
  }
  return out;
}
export function coplanar(m, fi, cos = .9999) {
  const { edges } = topo(m), n = faceNormal(m.v, m.f[fi]), out = new Set([fi]), q = [fi];
  while (q.length) { const f = m.f[q.pop()]; for (let i = 0; i < f.length; i++) for (const o of edges.get(ekey(f[i], f[(i + 1) % f.length]))) if (!out.has(o) && dot(n, faceNormal(m.v, m.f[o])) > cos) { out.add(o); q.push(o); } }
  return out;
}

// 沿四邊形走一圈，切出新的環線
export function loopWalk(m, key) {
  const { edges } = topo(m), [a0, b0] = everts(key), strip = [], seen = new Set(), rungs = new Map([[key, [a0, b0]]]);
  for (const start of edges.get(key) || []) {
    let a = a0, b = b0, fi = start;
    while (fi !== undefined && !seen.has(fi) && m.f[fi].length === 4) {
      const f = m.f[fi]; let i = f.indexOf(a), x, y, fwd;
      if (f[(i + 1) % 4] === b) { fwd = true; y = f[(i + 2) % 4]; x = f[(i + 3) % 4]; }
      else { i = f.indexOf(b); fwd = false; x = f[(i + 2) % 4]; y = f[(i + 3) % 4]; }
      seen.add(fi); strip.push({ fi, a, b, x, y, fwd });
      const k = ekey(x, y), was = rungs.has(k); if (!was) rungs.set(k, [x, y]);
      if (was) break;
      const cur = fi; fi = edges.get(k).find(o => o !== cur); a = x; b = y;
    }
  }
  return { strip, rungs };
}
export function loopCut(m, key, n, slide) {
  const { strip, rungs } = loopWalk(m, key), v = m.v.slice(), pts = new Map(), newE = new Set();
  for (const [k, [a, b]] of rungs) pts.set(k, Array.from({ length: n }, (_, i) => { v.push(lerp(m.v[a], m.v[b], n === 1 ? slide : (i + 1) / (n + 1))); return v.length - 1; }));
  const line = (a, b) => { const [r0] = rungs.get(ekey(a, b)), p = pts.get(ekey(a, b)); return [a, ...(r0 === a ? p : [...p].reverse()), b]; };
  const cut = new Set(strip.map(s => s.fi)), f = [], c = [];
  m.f.forEach((g, i) => { if (!cut.has(i)) { f.push(insertPts(g, (a, b) => rungs.has(ekey(a, b)) ? line(a, b).slice(1, -1) : null)); c.push(m.c[i]); } });
  for (const { fi, a, b, x, y, fwd } of strip) {
    const P = line(a, b), Q = line(x, y);
    for (let i = 0; i <= n; i++) { f.push(fwd ? [P[i], P[i + 1], Q[i + 1], Q[i]] : [P[i + 1], P[i], Q[i], Q[i + 1]]); c.push(m.c[fi]); if (i) newE.add(ekey(P[i], Q[i])); }
  }
  return { m: { v, f, c }, edges: newE };
}
function insertPts(g, get) {
  let out = null;
  for (let i = 0; i < g.length; i++) { const p = get(g[i], g[(i + 1) % g.length]); if (p && !out) out = g.slice(0, i); if (out) { out.push(g[i]); if (p) out.push(...p); } }
  return out || g;
}

export function subdivide(m, sel, smooth) { // sel 為 null 代表整個物件；smooth 用 Catmull-Clark 平滑
  const { edges, vf } = topo(m), all = !sel, v = m.v.slice(), f = [], c = [], mid = new Map(), cen = new Map(), out = new Set();
  const has = i => all || sel.has(i);
  m.f.forEach((g, i) => { if (has(i)) { cen.set(i, v.length); v.push(centroid(g.map(x => m.v[x]))); } });
  for (const [k, fs] of edges) if (fs.some(has)) {
    const [a, b] = everts(k); let p = lerp(m.v[a], m.v[b], .5);
    if (smooth && fs.length === 2) p = centroid([m.v[a], m.v[b], v[cen.get(fs[0])], v[cen.get(fs[1])]]);
    mid.set(k, v.length); v.push(p);
  }
  if (smooth) {
    const ve = []; for (const [k, fs] of edges) for (const x of everts(k)) (ve[x] || (ve[x] = [])).push([k, fs.length]);
    m.v.forEach((p, i) => {
      if (!vf[i]) return;
      const bd = ve[i].filter(e => e[1] === 1), other = k => { const [a, b] = everts(k); return m.v[a === i ? b : a]; };
      if (bd.length) { if (bd.length === 2) v[i] = add(mul(p, .75), mul(add(other(bd[0][0]), other(bd[1][0])), .125)); return; }
      const n = ve[i].length, F = centroid(vf[i].map(x => v[cen.get(x)])), R = centroid(ve[i].map(e => lerp(p, other(e[0]), .5)));
      v[i] = mul(add(add(F, mul(R, 2)), mul(p, n - 3)), 1 / n);
    });
  }
  m.f.forEach((g, i) => {
    if (!has(i)) { f.push(insertPts(g, (a, b) => mid.has(ekey(a, b)) ? [mid.get(ekey(a, b))] : null)); c.push(m.c[i]); return; }
    for (let j = 0; j < g.length; j++) { const a = g[j]; out.add(f.length); f.push([a, mid.get(ekey(a, g[(j + 1) % g.length])), cen.get(i), mid.get(ekey(g[(j + g.length - 1) % g.length], a))]); c.push(m.c[i]); }
  });
  return { m: { v, f, c }, faces: out };
}

// 邊倒角：把選到的邊換成斜面
export function bevel(m, selE, w) {
  const { edges, vf } = topo(m), S = new Set([...selE].filter(k => edges.get(k)?.length === 2)), v = m.v.slice(), slid = new Map(), nextSel = new Set();
  if (!S.size) return { m, edges: nextSel };
  const touched = new Set([...S].flatMap(everts)), F = m.f.map(g => g.slice()), need = new Map(), f = [], c = [], cornerOf = new Map();
  const slide = (a, b, along) => { // a 沿著 a→b 滑動，與被選的邊 along 保持距離 w
    const k = a + '>' + b;
    if (!slid.has(k)) { const e = sub(m.v[b], m.v[a]), L = len(e), s = Math.max(.3, len(cross(norm(e), norm(sub(m.v[along], m.v[a]))))); slid.set(k, v.length); v.push(lerp(m.v[a], m.v[b], Math.min(.48, w / s / (L || 1)))); }
    return slid.get(k);
  };
  for (const a of touched) for (const fi of vf[a]) { // 先算只有一側被選到的角
    const g = m.f[fi], i = g.indexOf(a), p = g[(i + g.length - 1) % g.length], n = g[(i + 1) % g.length], sp = S.has(ekey(p, a)), sn = S.has(ekey(a, n));
    if (sp && !sn) slide(a, n, p); if (sn && !sp) slide(a, p, n);
  }
  const want = (a, p, q) => { if (p === q) return; const l = need.get(a) || need.set(a, []).get(a), r = l.findIndex(e => e[0] === p && e[1] === q); r >= 0 ? l.splice(r, 1) : l.push([q, p]); };
  m.f.forEach((g, fi) => {
    const out = [];
    g.forEach((a, i) => {
      if (!touched.has(a)) return void out.push(a);
      const p = g[(i + g.length - 1) % g.length], n = g[(i + 1) % g.length], sp = S.has(ekey(p, a)), sn = S.has(ekey(a, n));
      let P, Q;
      if (sp && sn) {
        const N = faceNormal(m.v, g), i1 = norm(cross(N, sub(m.v[a], m.v[p]))), i2 = norm(cross(N, sub(m.v[n], m.v[a]))), lim = Math.min(len(sub(m.v[a], m.v[p])), len(sub(m.v[n], m.v[a]))) * .48;
        P = Q = v.length; v.push(add(m.v[a], mul(add(i1, i2), Math.min(w, lim) / Math.max(.25, 1 + dot(i1, i2)))));
      } else if (sp) P = Q = slide(a, n, p); else if (sn) P = Q = slide(a, p, n);
      else { P = slid.get(a + '>' + p) ?? a; Q = slid.get(a + '>' + n) ?? a; }
      out.push(P); if (Q !== P) out.push(Q);
      cornerOf.set(fi + ':' + a, P); want(a, P, Q);
    });
    F[fi] = out;
  });
  F.forEach((g, i) => { f.push(g); c.push(m.c[i]); });
  for (const k of S) {
    let [a, b] = everts(k), [A, B] = edges.get(k); const g = m.f[A];
    if (g[(g.indexOf(a) + 1) % g.length] !== b) [a, b] = [b, a];
    const Aa = cornerOf.get(A + ':' + a), Ab = cornerOf.get(A + ':' + b), Ba = cornerOf.get(B + ':' + a), Bb = cornerOf.get(B + ':' + b);
    f.push([Ab, Aa, Ba, Bb]); c.push(m.c[A]); nextSel.add(ekey(Aa, Ab)); nextSel.add(ekey(Ba, Bb));
    want(a, Aa, Ba); want(b, Bb, Ab);
  }
  for (const [a, l] of need) { // 角落的洞補成一個面
    while (l.length) {
      const loop = [l[0][0]]; let e = l.shift();
      while (e[1] !== loop[0]) { loop.push(e[1]); const j = l.findIndex(x => x[0] === e[1]); if (j < 0) break; e = l.splice(j, 1)[0]; }
      if (loop.length > 2) { f.push(loop); c.push(m.c[vf[a][0]]); loop.forEach((x, i) => nextSel.add(ekey(x, loop[(i + 1) % loop.length]))); }
    }
  }
  const r = compact({ v, f, c }), es = new Set();
  for (const k of nextSel) { const [a, b] = everts(k).map(x => r.map.get(x)); if (a !== undefined && b !== undefined) es.add(ekey(a, b)); }
  return { m: r.m, edges: es };
}
export function sharpEdges(m, deg = 30) {
  const { edges } = topo(m), N = m.f.map(f => faceNormal(m.v, f)), cos = Math.cos(deg * Math.PI / 180), out = new Set();
  for (const [k, fs] of edges) if (fs.length === 2 && dot(N[fs[0]], N[fs[1]]) < cos) out.add(k);
  return out;
}

export const deleteFaces = (m, sel) => compact({ v: m.v, f: m.f.filter((_, i) => !sel.has(i)), c: m.c.filter((_, i) => !sel.has(i)) }).m;
export function mergeVerts(m, sel) {
  const ids = [...sel], p = centroid(ids.map(i => m.v[i])), v = m.v.slice(); v[ids[0]] = p;
  return compact({ v, f: m.f.map(f => f.map(i => sel.has(i) ? ids[0] : i)), c: m.c }).m;
}
export function boundaryLoops(m) {
  const { edges } = topo(m), nx = new Map(), out = [];
  m.f.forEach(f => f.forEach((a, i) => { const b = f[(i + 1) % f.length]; if (edges.get(ekey(a, b)).length === 1) nx.set(b, a); }));
  while (nx.size) { const s = nx.keys().next().value, l = [s]; let c = nx.get(s); nx.delete(s); while (c !== s && nx.has(c)) { l.push(c); const n = nx.get(c); nx.delete(c); c = n; } if (c === s && l.length > 2) out.push(l); }
  return out;
}
export const fillHoles = m => { const l = boundaryLoops(m); return { m: { v: m.v, f: [...m.f, ...l], c: [...m.c, ...l.map(() => null)] }, n: l.length }; };
export function makeFace(m, sel) { // 用選到的點補一個面
  const hole = boundaryLoops(m).find(l => l.length === sel.size && l.every(i => sel.has(i)));
  let g = hole;
  if (!g) {
    const ids = [...sel], o = centroid(ids.map(i => m.v[i])), { edges, vf } = topo(m); let n = [0, 0, 0];
    for (let i = 0; i < ids.length && len(n) < 1e-9; i++) for (let j = i + 1; j < ids.length; j++) { const q = cross(sub(m.v[ids[i]], o), sub(m.v[ids[j]], o)); if (len(q) > len(n)) n = q; }
    n = norm(n); const u = norm(sub(m.v[ids[0]], o)), w = cross(n, u), ang = i => { const d = sub(m.v[i], o); return Math.atan2(dot(d, w), dot(d, u)); };
    g = ids.sort((a, b) => ang(a) - ang(b));
    const same = g.some((a, i) => { const b = g[(i + 1) % g.length]; return (edges.get(ekey(a, b)) || []).some(fi => { const f = m.f[fi]; return f[(f.indexOf(a) + 1) % f.length] === b; }); });
    if (same) g.reverse();
  }
  return { v: m.v, f: [...m.f, g], c: [...m.c, null] };
}
export function smoothVerts(m, ids, k) {
  const { edges } = topo(m), nb = new Map(); for (const i of ids) nb.set(i, []);
  for (const e of edges.keys()) { const [a, b] = everts(e); nb.get(a)?.push(b); nb.get(b)?.push(a); }
  const v = m.v.slice(); for (const [i, l] of nb) if (l.length) v[i] = lerp(m.v[i], centroid(l.map(x => m.v[x])), k);
  return { v, f: m.f, c: m.c };
}
export function mirrored(m, ax, at = 0) { return flip(mapV(m, p => { const q = [...p]; q[ax] = 2 * at - q[ax]; return q; })); }

// ---- 點陣圖描邊：文字和剪影圖片轉成輪廓 ----
export function trace(a, W, H, th = 128) { // a：每像素 0–255；用 marching squares 求次像素輪廓
  const at = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : a[y * W + x], nx = new Map(), P = new Map();
  const ip = (p, q) => (th - p) / (q - p);
  const pt = (x, y, e) => { // e：0 上 1 右 2 下 3 左
    const [k, f] = e === 0 ? [`h${x},${y}`, () => [x + ip(at(x, y), at(x + 1, y)), y]] : e === 2 ? [`h${x},${y + 1}`, () => [x + ip(at(x, y + 1), at(x + 1, y + 1)), y + 1]] : e === 3 ? [`v${x},${y}`, () => [x, y + ip(at(x, y), at(x, y + 1))]] : [`v${x + 1},${y}`, () => [x + 1, y + ip(at(x + 1, y), at(x + 1, y + 1))]];
    if (!P.has(k)) P.set(k, f()); return k;
  };
  const T = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 0], [1, 2]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[2, 0]], 10: [[0, 1], [2, 3]], 11: [[2, 1]], 12: [[1, 3]], 13: [[1, 0]], 14: [[0, 3]] };
  for (let y = -1; y < H; y++) for (let x = -1; x < W; x++) {
    const i = (at(x, y) >= th) | (at(x + 1, y) >= th) << 1 | (at(x + 1, y + 1) >= th) << 2 | (at(x, y + 1) >= th) << 3;
    for (const [s, e] of T[i] || []) nx.set(pt(x, y, s), pt(x, y, e));
  }
  const loops = [];
  while (nx.size) { const s = nx.keys().next().value, l = []; let k = s; while (nx.has(k)) { l.push(P.get(k)); const n = nx.get(k); nx.delete(k); k = n; } if (l.length > 5) loops.push(l); }
  return loops;
}
export function simplify(l, eps) { // Douglas-Peucker，封閉曲線
  let far = 0, fd = 0; l.forEach((p, i) => { const d = Math.hypot(p[0] - l[0][0], p[1] - l[0][1]); if (d > fd) { fd = d; far = i; } });
  const run = (a, b, pts) => { let k = -1, m = eps; const [x1, y1] = pts[a], [x2, y2] = pts[b], L = Math.hypot(x2 - x1, y2 - y1) || 1; for (let i = a + 1; i < b; i++) { const d = Math.abs((x2 - x1) * (y1 - pts[i][1]) - (x1 - pts[i][0]) * (y2 - y1)) / L; if (d > m) { m = d; k = i; } } return k < 0 ? [pts[a]] : [...run(a, k, pts), ...run(k, b, pts)]; };
  const q = [...l, l[0]]; return [...run(0, far, q), ...run(far, l.length, q)];
}
const area2 = l => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const inside = (p, l) => { let r = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > p[1] !== l[j][1] > p[1] && p[0] < (l[j][0] - l[i][0]) * (p[1] - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) r = !r; return r; };
export function nest(loops, minA = 4) { // 分出外框與孔
  const L = loops.filter(l => l.length > 2 && Math.abs(area2(l)) > minA).map(pts => ({ pts, A: Math.abs(area2(pts)) })).sort((a, b) => b.A - a.A), out = [];
  L.forEach((l, i) => { const par = L.slice(0, i).filter(o => inside(l.pts[0], o.pts)); if (par.length % 2) par[par.length - 1].node?.holes.push(l.pts); else out.push(l.node = { pts: l.pts, holes: [] }); });
  return out;
}
