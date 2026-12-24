// 動畫：每個物件有 keys（關鍵畫面 [{t,p,q,s}]）和 fx（現成動作），兩者疊加算出某一刻的姿勢
import * as THREE from 'three';

const TAU = Math.PI * 2, UP = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
const R = (ax, a) => new THREE.Matrix4().makeRotationAxis(UP[ax], a), T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), S = (x, y, z) => new THREE.Matrix4().makeScale(x, y, z), rad = d => d * Math.PI / 180;
// ord 小的先算：關節動作在內層，整體動作在外層。u 是 0–1 的循環進度
export const FX = {
  wave: { ord: 0, m: (f, u) => R(f.ax, rad(f.a) * (f.one ? (1 - Math.cos(TAU * f.n * u)) / 2 : Math.sin(TAU * f.n * u))) },
  pulse: { ord: 1, m: (f, u) => { const k = 1 + f.a / 100 * (1 - Math.cos(TAU * f.n * u)) / 2; return S(k, k, k); } },
  swing: { ord: 2, m: (f, u) => R(f.ax, rad(f.a) * Math.sin(TAU * f.n * u)) },
  pop: { ord: 3, m: (f, u, t) => { const x = Math.min(1, t / f.d) - 1, k = Math.max(.001, 1 + 2.7 * x ** 3 + 1.7 * x ** 2); return S(k, k, k); } },
  spin: { ord: 4, m: (f, u) => R(f.ax, TAU * f.n * u * (f.rev ? -1 : 1)) },
  bounce: { ord: 5, m: (f, u) => { const x = (u * f.n) % 1, h = 4 * x * (1 - x), k = Math.max(0, 1 - h * 5) * f.sq / 100; return T(0, h * f.a, 0).multiply(S(1 + k * .5, 1 - k, 1 + k * .5)); } },
  float: { ord: 6, m: (f, u) => T(0, f.a * (1 - Math.cos(TAU * f.n * u)) / 2, 0) },
  move: { ord: 7, m: (f, u) => { const d = f.a * Math.sin(TAU * f.n * u); return T(f.ax === 0 ? d : 0, f.ax === 1 ? d : 0, f.ax === 2 ? d : 0); } }
};
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
export function keyed(o, t) { // 只看關鍵畫面的姿勢
  const K = o.keys; if (!K?.length) return { p: o.p, q: o.q, s: o.s };
  if (t <= K[0].t) return K[0]; const z = K[K.length - 1]; if (t >= z.t) return z;
  const i = K.findIndex(k => k.t > t), a = K[i - 1], b = K[i]; let u = (t - a.t) / (b.t - a.t); u = u * u * (3 - 2 * u); const mix = (x, y) => x.map((v, j) => v + (y[j] - v) * u);
  return { p: mix(a.p, b.p), q: qa.fromArray(a.q).slerp(qb.fromArray(b.q), u).toArray(), s: mix(a.s, b.s) };
}
export function pose(o, t, len) {
  const k = keyed(o, t); if (!o.fx?.length) return k;
  const M = new THREE.Matrix4().compose(new THREE.Vector3(...k.p), new THREE.Quaternion(...k.q), new THREE.Vector3(...k.s)), u = len ? (t / len) % 1 : 0, end = t >= len ? 0 : u;
  for (const f of [...o.fx].sort((a, b) => FX[a.k].ord - FX[b.k].ord)) { const c = f.off.map((x, i) => k.p[i] + x); M.premultiply(T(-c[0], -c[1], -c[2])).premultiply(FX[f.k].m(f, end, t)).premultiply(T(...c)); }
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); M.decompose(p, q, s); return { p: p.toArray(), q: q.toArray(), s: s.toArray() };
}
export const moving = o => !!(o.keys?.length > 1 || o.fx?.length);
const v3 = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite);
export function clean(o) { // 讀進來的專案檔先檢查
  const keys = (Array.isArray(o.keys) ? o.keys : []).filter(k => k && Number.isFinite(k.t) && v3(k.p, 3) && v3(k.q, 4) && v3(k.s, 3)).sort((a, b) => a.t - b.t);
  const fx = (Array.isArray(o.fx) ? o.fx : []).filter(f => f && FX[f.k] && v3(f.off, 3) && ['a', 'n', 'ax', 'd', 'sq'].every(k => f[k] === undefined || Number.isFinite(f[k])));
  return { keys: keys.length ? keys : undefined, fx: fx.length ? fx : undefined };
}
// GLB 用的動畫軌
export function tracks(o, len, node, k = .001) {
  const n = Math.ceil(len * 30), t = [], P = [], Q = [], Sc = []; let last = new THREE.Quaternion();
  for (let i = 0; i <= n; i++) { const x = i / n * len, r = pose(o, x, len), q = new THREE.Quaternion(...r.q); if (i && q.dot(last) < 0) q.set(-q.x, -q.y, -q.z, -q.w); last = q; t.push(x); P.push(...r.p.map(v => v * k)); Q.push(...q.toArray()); Sc.push(...r.s); }
  return [new THREE.VectorKeyframeTrack(node + '.position', t, P), new THREE.QuaternionKeyframeTrack(node + '.quaternion', t, Q), new THREE.VectorKeyframeTrack(node + '.scale', t, Sc)].map(x => x.optimize());
}

// 逐格輸出影片。draw(秒) 要把那一刻畫在 canvas 上
export async function video({ canvas, seconds, fps = 30, draw, onProgress, signal }) {
  const w = canvas.width, h = canvas.height, n = Math.round(seconds * fps), stop = () => { if (signal.aborted) throw { code: 'cancelled' }; };
  if (self.VideoEncoder) for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42002a', 'avc1.42001f']) {
    const cfg = { codec, width: w, height: h, bitrate: 8e6, framerate: fps }; if (!(await VideoEncoder.isConfigSupported(cfg).catch(() => ({}))).supported) continue;
    const { Muxer, ArrayBufferTarget } = await import('mp4-muxer'), mux = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width: w, height: h, frameRate: fps }, fastStart: 'in-memory' }); let err;
    const enc = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: e => err = e }); enc.configure(cfg);
    try {
      for (let i = 0; i < n; i++) { stop(); if (err) throw err; draw(i / fps); const f = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) }); enc.encode(f, { keyFrame: i % 60 === 0 }); f.close(); onProgress(i / n); while (enc.encodeQueueSize > 4) await new Promise(r => setTimeout(r, 4)); if (i % 3 === 0) await new Promise(r => setTimeout(r)); }
      await enc.flush(); if (err) throw err; mux.finalize(); return { blob: new Blob([mux.target.buffer], { type: 'video/mp4' }), ext: 'mp4' };
    } finally { if (enc.state !== 'closed') enc.close(); }
  }
  // 沒有編碼器的瀏覽器：即時錄影
  const type = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => self.MediaRecorder?.isTypeSupported(t)); if (!type) throw { code: 'no_video' };
  const rec = new MediaRecorder(canvas.captureStream(fps), { mimeType: type, videoBitsPerSecond: 8e6 }), parts = [], done = new Promise(r => rec.onstop = r); rec.ondataavailable = e => parts.push(e.data); draw(0); rec.start(); const t0 = performance.now();
  try { for (let t = 0; t < seconds; t = (performance.now() - t0) / 1000) { stop(); draw(t); onProgress(t / seconds); await new Promise(r => requestAnimationFrame(r)); } } finally { rec.stop(); }
  await done; return { blob: new Blob(parts, { type }), ext: type.includes('mp4') ? 'mp4' : 'webm' };
}
