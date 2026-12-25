import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import * as G from './geom.js';
import { importFiles, exportFile } from './io.js';
import { pose, keyed, moving, clean, video } from './anim.js';
import { loadImg, mask, relief, puff, aiModel, buildParts } from './img.js';

const $ = id => document.getElementById(id), stage = $('stage'), canvas = $('gl');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const APP = window.AndroidApp; // 只有在 Android App 裡才有
// 專業版（只有上架的 App 會鎖；網頁版和測試版全部開放）
const shop = () => APP ? JSON.parse(APP.shop()) : { paywall: false, ok: true };
const PRO = () => shop().ok, tag = () => PRO() ? '' : '〔專業版〕';
const HOT = '#1d62f0'; // 選取色：和薄荷綠桌面、暖色模型都分得開

// ---- 圖示 ----
const IC = {
  play: 'M7 4v16l13-8z', pause: 'M8 4v16M16 4v16', key: 'M12 4l8 8-8 8-8-8z', keyx: 'M12 4l8 8-8 8-8-8zM9.500 9.500l5 5M14.500 9.500l-5 5', prev: 'M18 5l-9 7 9 7zM6 5v14', next: 'M6 5l9 7-9 7zM18 5v14', back: 'M4 12a8 8 0 1 0 3-6.200M4 4v5h5', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 3', film: 'M3 5h18v14H3zM7 5v14M17 5v14M3 9.500h4M3 14.500h4M17 9.500h4M17 14.500h4', bounce: 'M3 20h18M12 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6M12 13v4M9.500 15l2.500 2.500 2.500-2.500', wave: 'M6 20l7-9M13 11l5-7M15 14c2 0 4-1 5-3M8 6c-2 0-4 1-5 3', swing: 'M12 20V8M12 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4M5 9c-1 2-1 4 0 6M19 9c1 2 1 4 0 6', float: 'M8 4h8v8H8zM4 17c3-3 5 3 8 0s5 3 8 0', pop: 'M9 9h6v6H9zM4 4l3 3M20 4l-3 3M4 20l3-3M20 20l-3-3', walk: 'M3 12h18M6 9l-3 3 3 3M18 9l3 3-3 3',
  menu: 'M4 6h16M4 12h16M4 18h16', undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', redo: 'm15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3', help: 'M12 17v.01M9 9a3 3 0 1 1 4 2.8c-.7.3-1 .8-1 1.7M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18', x: 'M6 6l12 12M18 6 6 18', ok: 'm5 12 5 5L20 7',
  pick: 'M5 3l14 8-6 2-2 6z', move: 'M12 3v18M3 12h18M12 3 9 6m3-3 3 3M12 21l-3-3m3 3 3-3M3 12l3-3m-3 3 3 3M21 12l-3-3m3 3-3 3', rot: 'M20 12a8 8 0 1 1-3-6.2M20 3v5h-5', scale: 'M4 20 20 4M14 4h6v6M4 14v6h6', multi: 'M4 4h10v10H4zM18 9v9a2 2 0 0 1-2 2H9', boxs: 'M4 8V4h4M12 4h0M16 4h4v4M20 12h0M20 16v4h-4M12 20h0M8 20H4v-4M4 12h0', snap: 'M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4M14 8h4', axis: 'M12 13V3M12 13l8 5M12 13l-8 5', xray: 'M12 5C6 5 2 12 2 12s4 7 10 7 10-7 10-7-4-7-10-7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  add: 'M12 5v14M5 12h14', dup: 'M8 8h12v12H8zM4 16V4h12', del: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', uni: 'M9 15a6 6 0 1 1 5.6-8A6 6 0 1 1 9 15z', cut: 'M15 9a6 6 0 1 0-6 6M15 9a6 6 0 1 1-6 6M15 9a6 6 0 0 0-6 6', int: 'M9 3a6 6 0 1 0 0 12A6 6 0 0 0 9 3zM15 9a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM10 12l3-3M11.500 14l3-3', join: 'M4 4h8v8H4zM12 12h8v8h-8zM12 8h4v4', bev: 'M4 20V10l6-6h10v16z', cc: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c4 5 4 13 0 18M12 3c-4 5-4 13 0 18', mir: 'M12 3v18M9 7 3 17h6zM15 7l6 10h-6z', arr: 'M3 9h5v6H3zM10 9h5v6h-5zM17 9h4v6h-4', drop: 'M12 3v12M8 11l4 4 4-4M4 20h16', split: 'M4 5h6v14H4zM14 5h6v14h-6z', hole: 'M4 4h16v16H4zM9 9l6 6M15 9l-6 6', cen: 'M12 4v4M12 16v4M4 12h4M16 12h4M12 11v2M11 12h2', focus: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
  ext: 'M5 14h14v6H5zM12 11V3M8 7l4-4 4 4', inset: 'M4 4h16v16H4zM8 8h8v8H8zM4 4l4 4M20 4l-4 4M4 20l4-4M20 20l-4-4', sub: 'M4 4h16v16H4zM12 4v16M4 12h16', paint: 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z', all: 'M4 4h16v16H4zM8 12l3 3 5-6', inv: 'M4 4h16v16H4zM4 20 20 4v16z', grow: 'M9 9h6v6H9zM12 6V3M12 21v-3M6 12H3M21 12h-3', loop: 'M4 4h16v16H4zM2 12h20', weld: 'M4 4l6 6M20 4l-6 6M4 20l6-6M20 20l-6-6M12 11v2M11 12h2', smooth: 'M3 15c4-10 6-10 9-3s5 7 9-3',
  grab: 'M8 12V6a1.500 1.500 0 0 1 3 0v5V4.500a1.500 1.500 0 0 1 3 0V11 6a1.500 1.500 0 0 1 3 0v8a6 6 0 0 1-6 6c-4 0-5-3-7-7 1.500-1.500 3-.5 4 1', infl: 'M4 18c4 0 4-10 8-10s4 10 8 10M12 5V2', dent: 'M4 8c4 0 4 10 8 10s4-10 8-10M12 9V3', flat: 'M3 18h18M6 14h12M12 4v7M9 8l3 3 3-3', sym: 'M12 3v18M8 8l-4 4 4 4M16 8l4 4-4 4', props: 'M4 7h10M18 7h2M16 5v4M4 17h4M12 17h8M10 15v4',
  open: 'M3 19V5h6l2 3h10v11z', save: 'M12 3v12M8 11l4 4 4-4M4 17v4h16v-4', fresh: 'M6 3h8l4 4v14H6zM12 10v6M9 13h6', eye: 'M12 5C6 5 2 12 2 12s4 7 10 7 10-7 10-7-4-7-10-7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6', lock: 'M6 11h12v9H6zM9 11V7a3 3 0 0 1 6 0v4', cam: 'M3 8h4l2-3h6l2 3h4v11H3zM12 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  box: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9', sphere: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12c3 4 15 4 18 0', cylinder: 'M5 6c0-4 14-4 14 0v12c0 4-14 4-14 0zM5 6c0 4 14 4 14 0', cone: 'M12 3 4.500 17c0 5 15 5 15 0zM4.500 17c1-3 14-3 15 0', capsule: 'M7 8a5 5 0 0 1 10 0v8a5 5 0 0 1-10 0zM7 8c1 3 9 3 10 0', tube: 'M4 7c0-5 16-5 16 0v10c0 5-16 5-16 0zM4 7c0 5 16 5 16 0M8.500 7c0-2 7-2 7 0s-7 2-7 0', torus: 'M12 5C6 5 2 8 2 12s4 7 10 7 10-3 10-7-4-7-10-7M8 11c1 3 7 3 8 0M9 12c1-2 5-2 6 0', wedge: 'M3 18h13l5-5V5zM16 18V9.500L21 5M3 18', pyramid: 'M12 3 3 17l9 4 9-4zM12 3v18', stairs: 'M3 20h18V5h-6v5H9v5H3z', star: 'm12 3 2.700 5.800 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3.100 1.200-6.200L3 9.600l6.300-.8z', heart: 'M12 20C2 13 3 5 8 5c2 0 4 2 4 4 0-2 2-4 4-4 5 0 6 8-4 15z', plane: 'M7 7h14l-4 10H3zM12 12h0', magic: 'M5 19 15 9M13 7l4 4M17 3v4M15 5h4M6 4v4M4 6h4M19 14v4M17 16h4', relief: 'M3 19h18M3 15c3 0 3-7 6-7s3 4 5 4 2-3 4-3 2 6 3 6', text: 'M5 6V4h14v2M12 4v16M9 20h6', img: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01', pen: 'M4 18 8 6l10 2 2 9zM8 6h.01M18 8h.01'
};
const paint = e => e.style.setProperty('--v', (e.value - e.min) / (e.max - e.min) * 100 + '%'), paintAll = b => b.querySelectorAll('input[type=range]').forEach(paint);
addEventListener('input', e => { if (e.target.type === 'range') paint(e.target); }, true);
const icon = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>`;

// ---- 場景 ----
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, .5, 6000);
camera.position.set(95, 105, 165);
{ const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .55; }
const sun = new THREE.DirectionalLight('#fff4e4', 2.1); sun.position.set(80, 170, 90); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150, near: 10, far: 500 }); sun.shadow.normalBias = .6; scene.add(sun);
const mat = (() => { // 薄荷綠工作桌：中間是 200 mm 的墊子（每格 10 mm），外圍桌面往遠處淡出
  const g0 = new THREE.Group(), S = 2048, u = S / 20, mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return [c, c.getContext('2d')]; };
  const grid = (g, a, b) => { for (let i = 0; i <= 20; i++) for (const s of [0, 1]) { g.strokeStyle = i % 5 ? a : b; g.lineWidth = i % 5 ? 2.5 : 6; g.beginPath(); s ? (g.moveTo(i * u, 0), g.lineTo(i * u, S)) : (g.moveTo(0, i * u), g.lineTo(S, i * u)); g.stroke(); } };
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const [c1, a] = mk(); a.fillStyle = '#a0c9b4'; a.fillRect(0, 0, S, S); grid(a, '#6a9f8666', '#55907499');
  a.fillStyle = '#3f7a5e'; a.font = '700 38px system-ui,sans-serif'; a.textBaseline = 'middle'; for (let i = 5; i < 20; i += 5) { const t = i * 10 - 100; a.textAlign = 'left'; a.fillText(t, i * u + 10, S - 32); if (t) a.fillText(-t, 12, i * u - 28); }
  const [c2, b] = mk(); b.fillStyle = '#b3d3c2'; b.fillRect(0, 0, S, S); grid(b, '#8fb8a300', '#8fb8a3aa');
  const M = (c, x) => new THREE.MeshStandardMaterial({ map: tex(c), roughness: .95, envMapIntensity: .6, ...x });
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), M(c1, { fog: false })), t2 = M(c2, { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 }); t2.map.wrapS = t2.map.wrapT = THREE.RepeatWrapping; t2.map.repeat.set(12, 12); t2.map.offset.set(.5, .5);
  const side = new THREE.Mesh(new THREE.BoxGeometry(200, 1.6, 200), new THREE.MeshStandardMaterial({ color: '#6fa58b', roughness: .9, fog: false })); side.position.y = -.9;
  const desk = new THREE.Mesh(new THREE.CircleGeometry(1200, 64), t2); desk.position.y = -1.7; pad.position.y = -.05;
  for (const o of [pad, desk]) { o.rotation.x = -Math.PI / 2; o.receiveShadow = true; } g0.add(desk, side, pad); g0.userData.tint = [pad, desk, side]; scene.add(g0); return g0;
})();
const orbit = new OrbitControls(camera, canvas); orbit.enableDamping = true; orbit.dampingFactor = .16; orbit.target.set(0, 26, 0); orbit.maxDistance = 3000; orbit.minDistance = 5;
orbit.addEventListener('change', () => dirty = true);
const tc = new TransformControls(camera, canvas), pivot = new THREE.Object3D(); scene.add(pivot, tc.getHelper()); tc.setSize(matchMedia('(pointer:coarse)').matches ? 1.05 : .85);
tc.addEventListener('change', () => dirty = true);
let dirty = true;
const wall = (a, b) => { const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'), r = g.createRadialGradient(128, 190, 10, 128, 190, 360); r.addColorStop(0, a); r.addColorStop(1, b); g.fillStyle = r; g.fillRect(0, 0, 256, 512); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const WALL = {}, isDark = () => { const c = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g).map(Number); return c[0] + c[1] + c[2] < 380; };
const theme = () => {
  const d = isDark(); if (APP && $('load').hidden) APP.ready(getComputedStyle($('bar')).backgroundColor);
  scene.background = WALL[d] ||= d ? wall('#4a4035', '#1f1b16') : wall('#fff9ea', '#eadcc0'); scene.fog = new THREE.Fog(d ? '#332c24' : '#f4ead4', 330, 900);
  for (const o of mat.userData.tint) { o.userData.c ||= o.material.color.clone(); o.material.color.copy(o.userData.c).multiplyScalar(d ? .42 : 1); } dirty = true;
};
theme(); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', theme);
const themeMo = new MutationObserver(theme); themeMo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
const sizeRo = new ResizeObserver(() => { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; if (busy) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); for (const l of fat) l.material.resolution.set(w, h); shift(); dirty = true; });
const fat = [];
let busy = false, anim = false, playing = false, T = 0, lastT = 0;
function frame() { requestAnimationFrame(frame); if (busy) return; const now = performance.now(); if (playing) { T = (T + Math.min(.1, (now - lastT) / 1000)) % doc.len; applyPose(); showTime(); } lastT = now; if (fly) fly(); orbit.update(); if (dirty) { dirty = false; renderer.render(scene, camera); } }

// ---- 文件狀態 ----
const PAL = ['#f2f0ea', '#9aa5a1', '#2b3331', '#ff6a3d', '#ffc53d', '#4bb074', '#3d9be0', '#7a63d1', '#e2557b', '#ffb8a0', '#b9824f', '#7ad1c8', '#8a2f22', '#ffe9b0', '#c7dcef', '#111111'];
let doc = { name: '小機器人', len: 4, objs: [] }, sel = [], mode = 'obj', sub = new Set(), hist = [], hi = -1, op = null, uid = 1;
let tool = 'translate', multi = false, boxSel = false, snap = false, local = true, xray = false, autoCo = true, brush = 'grab', bSize = 18, bPow = 50, sym = false, fast = false, drawing = null;
const obj = id => doc.objs.find(o => o.id === id), act = () => obj(sel[sel.length - 1]);
const newObj = (name, mesh, x = {}) => ({ id: uid++, name, mesh, color: '#ff6a3d', metal: 0, rough: .55, alpha: 1, smooth: true, show: true, lock: false, p: [0, 0, 0], q: [0, 0, 0, 1], s: [1, 1, 1], ...x });
const upd = (id, patch) => { doc.objs = doc.objs.map(o => o.id === id ? { ...o, ...patch } : o); };
const matOf = o => new THREE.Matrix4().compose(new THREE.Vector3(...o.p), new THREE.Quaternion(...o.q), new THREE.Vector3(...o.s));
const fromMat = M => { const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); M.decompose(p, q, s); return { p: p.toArray(), q: q.toArray(), s: s.toArray() }; };
const V = new THREE.Vector3(), W = new THREE.Vector3();
const apply = (m, M) => { const r = G.mapV(m, p => V.fromArray(p).applyMatrix4(M).toArray()); return M.determinant() < 0 ? G.flip(r) : r; };
const worldMesh = o => apply(o.mesh, matOf(o));
// 動畫模式下物件「現在」的位置：有關鍵畫面就用時間軸上的
const cur = o => anim ? { ...o, ...keyed(o, T) } : o;
function setPose(id, n) {
  const o = obj(id), t = Math.round(T * 100) / 100;
  if (anim && (o.keys || t > 0)) { const K = (o.keys || [{ t: 0, p: o.p, q: o.q, s: o.s }]).filter(k => Math.abs(k.t - t) > .02); K.push({ t, p: n.p, q: n.q, s: n.s }); K.sort((a, b) => a.t - b.t); return upd(id, { keys: K, ...(t === 0 ? n : {}) }); }
  let keys = o.keys; // 平常模式移動物件時，整段動畫一起搬
  if (keys) { const same = o.s.every((x, i) => Math.abs(x - n.s[i]) < 1e-9), D = matOf({ ...n }).multiply(matOf(o).invert()); keys = keys.map(k => same ? { t: k.t, ...fromMat(D.clone().multiply(matOf(k))) } : { t: k.t, p: k.p.map((x, i) => x + n.p[i] - o.p[i]), q: k.q, s: k.s.map((x, i) => x * n.s[i] / o.s[i]) }); }
  upd(id, { p: n.p, q: n.q, s: n.s, ...(keys ? { keys } : {}) });
}
function applyPose() { for (const o of doc.objs) { const w = views.get(o.id); if (!w) continue; const k = anim ? pose(o, T, doc.len) : o; w.mesh.position.fromArray(k.p); w.mesh.quaternion.fromArray(k.q); w.mesh.scale.fromArray(k.s); w.mesh.updateMatrixWorld(); } dirty = true; }
const snapState = () => ({ name: doc.name, len: doc.len, objs: doc.objs, sel: [...sel], mode, sub: new Set(sub) });
function restore(s) { doc = { name: s.name, len: s.len, objs: s.objs }; sel = [...s.sel]; mode = s.mode; sub = new Set(s.sub); refresh(); }
function commit() { hist = hist.slice(Math.max(0, hi - 59), hi + 1); hist.push(snapState()); hi = hist.length - 1; refresh(); autosave(); }
function step(d) { if (drawing) return endDraw(false); if (op) return closeOp(false); if (hist[hi + d]) { hi += d; restore(hist[hi]); autosave(); } }

// ---- 自動儲存（這台裝置的瀏覽器）----
const idb = () => new Promise((r, j) => { const q = indexedDB.open('model-editor', 1); q.onupgradeneeded = () => q.result.createObjectStore('d'); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error); });
let st; const autosave = () => { clearTimeout(st); st = setTimeout(async () => { try { (await idb()).transaction('d', 'readwrite').objectStore('d').put(doc, 'doc'); } catch { } }, 350); };
const loadSaved = async () => { try { const d = await idb(); return await new Promise(r => { const q = d.transaction('d').objectStore('d').get('doc'); q.onsuccess = () => r(q.result); q.onerror = () => r(); }); } catch { } };
export const validDoc = d => d && Array.isArray(d.objs) && d.objs.every(o => o && o.mesh && Array.isArray(o.mesh.v) && Array.isArray(o.mesh.f) && o.mesh.f.every(f => Array.isArray(f) && f.every(i => o.mesh.v[i])));
function useDoc(d) { doc = { name: String(d.name || '未命名').slice(0, 60), len: d.len >= .5 && d.len <= 30 ? d.len : 4, objs: d.objs.map(o => newObj('', null, { ...o, id: uid++, name: String(o.name || '物件'), color: /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : '#ff6a3d', mesh: G.mk(o.mesh.v, o.mesh.f, o.mesh.c), ...clean(o) })) }; T = 0; sel = []; sub.clear(); mode = 'obj'; }

// ---- 把網格轉成畫面 ----
const triCache = new WeakMap(), lin = new Map(), views = new Map();
const rgb = h => { let c = lin.get(h); if (!c) { const k = new THREE.Color(h); lin.set(h, c = [k.r, k.g, k.b]); } return c; };
function tris(m) { let t = triCache.get(m.f); if (!t || !fast) triCache.set(m.f, t = m.f.map(f => G.triangulate(m.v, f))); return t; }
function buildGeo(o, geo) {
  const m = o.mesh, T = tris(m), N = m.f.map(f => G.faceNormal(m.v, f)), { vf } = G.topo(m); let n = 0; for (const t of T) n += t.length;
  const pos = new Float32Array(n * 9), nor = new Float32Array(n * 9), col = new Float32Array(n * 9), av = new Float32Array(n * 9), tf = new Int32Array(n), base = rgb(o.color);
  const VN = m.v.map((_, i) => { let s = [0, 0, 0]; for (const f of vf[i] || []) s = G.add(s, N[f]); return G.norm(s); });
  let k = 0, t = 0;
  m.f.forEach((f, fi) => {
    const nf = N[fi], c = m.c[fi] ? rgb(m.c[fi]) : base;
    const cn = o.smooth ? f.map(a => { let s = [0, 0, 0]; for (const g of vf[a]) if (G.dot(nf, N[g]) > .74) s = G.add(s, N[g]); return G.norm(s); }) : null;
    for (const tri of T[fi]) { tf[t++] = fi; for (const j of tri) { pos.set(m.v[f[j]], k); nor.set(cn ? cn[j] : nf, k); av.set(VN[f[j]], k); col.set(c, k); k += 3; } }
  });
  if (!geo || geo.attributes.position.count !== n * 3) { geo?.dispose(); geo = new THREE.BufferGeometry(); for (const [a, d] of [['position', pos], ['normal', nor], ['color', col], ['av', av]]) geo.setAttribute(a, new THREE.BufferAttribute(d, 3)); }
  else for (const [a, d] of [['position', pos], ['normal', nor], ['color', col], ['av', av]]) { geo.attributes[a].array.set(d); geo.attributes[a].needsUpdate = true; }
  geo.computeBoundingSphere(); geo.computeBoundingBox(); geo.userData.tf = tf; return geo;
}
const outlineMat = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { c: { value: new THREE.Color(HOT) }, w: { value: .006 } }, vertexShader: 'attribute vec3 av;uniform float w;void main(){vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);vec4 q=projectionMatrix*vec4(normalize(normalMatrix*av),0.);float a=projectionMatrix[1][1]/projectionMatrix[0][0];vec2 d=q.xy;d.x*=a;d=normalize(d+1e-6);d.x/=a;p.xy+=d*w*p.w;gl_Position=p;}', fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);}' });
function sync() {
  const live = new Set();
  for (const o of doc.objs) {
    live.add(o.id); let w = views.get(o.id);
    if (!w) { const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })); mesh.castShadow = mesh.receiveShadow = true; mesh.userData.id = o.id; const line = new THREE.Mesh(mesh.geometry, outlineMat); line.raycast = () => { }; mesh.add(line); scene.add(mesh); views.set(o.id, w = { mesh, line, rec: {} }); }
    if (w.rec !== o) {
      if (w.rec.mesh !== o.mesh || w.rec.color !== o.color || w.rec.smooth !== o.smooth) w.mesh.geometry = w.line.geometry = buildGeo(o, w.rec.mesh && w.mesh.geometry);
      w.mesh.position.fromArray(o.p); w.mesh.quaternion.fromArray(o.q); w.mesh.scale.fromArray(o.s); w.mesh.visible = o.show; w.mesh.updateMatrixWorld();
      const M = w.mesh.material; M.metalness = o.metal; M.roughness = o.rough; w.rec = o;
    }
    const M = w.mesh.material, see = xray && mode !== 'obj' && sel.includes(o.id), a = see ? Math.min(.5, o.alpha) : o.alpha;
    if (M.opacity !== a || M.transparent !== a < 1) { M.opacity = a; M.transparent = a < 1; M.depthWrite = a >= 1; M.needsUpdate = true; }
    w.line.visible = mode === 'obj' && sel.includes(o.id);
  }
  for (const [id, w] of views) if (!live.has(id)) { scene.remove(w.mesh); w.mesh.geometry.dispose(); w.mesh.material.dispose(); views.delete(id); }
  if (anim || doc.objs.some(moving)) applyPose(); dirty = true;
}

// 點線面的標示
const ov = new THREE.Group(); ov.matrixAutoUpdate = false; scene.add(ov);
const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 14, 0, 7); g.fill(); return new THREE.CanvasTexture(c); })();
const wire = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#10201b', transparent: true, opacity: .6 }));
const dots = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 9, sizeAttenuation: false, vertexColors: true, map: dotTex, alphaTest: .5 }));
const mkFat = (w, c) => { const l = new LineSegments2(new LineSegmentsGeometry(), new LineMaterial({ color: c, linewidth: w })); l.frustumCulled = false; l.raycast = () => { }; fat.push(l); return l; };
const hotE = mkFat(4, HOT), hotF = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: HOT, transparent: true, opacity: .62, side: THREE.DoubleSide, depthWrite: false })), pen = mkFat(3, '#ffffff'), brushRing = new THREE.Mesh(new THREE.RingGeometry(.96, 1, 48), new THREE.MeshBasicMaterial({ color: HOT, side: THREE.DoubleSide, depthTest: false, transparent: true }));
brushRing.visible = false; brushRing.renderOrder = 9; for (const o of [wire, dots, hotF]) o.frustumCulled = false;
ov.add(wire, dots, hotE, hotF); scene.add(pen, brushRing); pen.visible = false; pen.material.depthTest = false; pen.renderOrder = 8;
const setPos = (g, a, n = 'position') => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), 3));
const setFat = (l, a) => { l.visible = a.length > 0; if (a.length) { l.geometry.dispose(); l.geometry = new LineSegmentsGeometry(); l.geometry.setPositions(a); } };
const hidden = new WeakMap(); // 三角網格裡同平面的對角線不顯示
function flatEdges(m) { let s = hidden.get(m); if (s || fast) return s || hidden.last || new Set(); s = new Set(); if (m.f.length < 60000) for (const [k, fs] of G.topo(m).edges) if (fs.length === 2 && m.f[fs[0]].length === 3 && m.f[fs[1]].length === 3 && G.dot(G.faceNormal(m.v, m.f[fs[0]]), G.faceNormal(m.v, m.f[fs[1]])) > .9999) s.add(k); hidden.set(m, s); hidden.last = s; return s; }
function overlay() {
  const o = act(), on = mode !== 'obj' && o && o.show; ov.visible = !!on; if (!on) return;
  ov.matrix.copy(matOf(o)); ov.matrixWorldNeedsUpdate = true; const m = o.mesh;
  for (const x of [wire, dots, hotE, hotF]) x.material.depthTest = !xray;
  wire.visible = mode !== 'sculpt' || m.f.length < 3000; wire.material.opacity = mode === 'sculpt' ? .16 : .6;
  if (wire.visible) { const a = [], h = autoCo ? flatEdges(m) : new Set(); for (const k of G.topo(m).edges.keys()) if (!h.has(k)) { const [p, q] = G.everts(k); a.push(...m.v[p], ...m.v[q]); } wire.geometry.dispose(); wire.geometry = new THREE.BufferGeometry(); setPos(wire.geometry, a); }
  dots.visible = mode === 'v';
  if (dots.visible) { const p = [], c = [], h = rgb(HOT); m.v.forEach((v, i) => { p.push(...v); c.push(...(sub.has(i) ? h : [.01, .05, .04])); }); dots.geometry.dispose(); dots.geometry = new THREE.BufferGeometry(); setPos(dots.geometry, p); setPos(dots.geometry, c, 'color'); }
  setFat(hotE, mode === 'e' ? [...sub].flatMap(k => { const [a, b] = G.everts(k); return m.v[a] && m.v[b] ? [...m.v[a], ...m.v[b]] : []; }) : []);
  hotF.visible = mode === 'f' && sub.size > 0;
  if (hotF.visible) { const a = [], T = tris(m); for (const i of sub) for (const t of T[i] || []) for (const j of t) a.push(...m.v[m.f[i][j]]); hotF.geometry.dispose(); hotF.geometry = new THREE.BufferGeometry(); setPos(hotF.geometry, a); }
}
const selVerts = () => { const m = act()?.mesh, s = new Set(); if (!m) return s; for (const k of sub) if (mode === 'v') s.add(k); else for (const i of mode === 'e' ? G.everts(k) : m.f[k] || []) s.add(i); return s; };

// 操作把手
function gizmo() {
  tc.detach(); const o = act() && cur(act());
  if (!o || playing || tool === 'none' || op || drawing || mode === 'sculpt' || sel.some(id => obj(id).lock)) return;
  pivot.quaternion.identity(); pivot.scale.set(1, 1, 1);
  if (mode === 'obj') { if (sel.length === 1) { pivot.position.fromArray(o.p); if (local || tool === 'scale') pivot.quaternion.fromArray(o.q); } else { const c = sel.map(id => cur(obj(id))).reduce((s, x) => G.add(s, x.p), [0, 0, 0]); pivot.position.fromArray(G.mul(c, 1 / sel.length)); } }
  else {
    if (!sub.size) return; const M = matOf(o); pivot.position.fromArray(G.centroid([...selVerts()].map(i => o.mesh.v[i]))).applyMatrix4(M);
    if (mode === 'f' && local) { const n = G.norm([...sub].reduce((s, i) => G.add(s, G.faceNormal(o.mesh.v, o.mesh.f[i])), [0, 0, 0])); if (G.len(n)) pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V.fromArray(n).applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(M)).normalize()); }
  }
  pivot.updateMatrixWorld(); tc.setMode(tool); tc.setSpace(local || tool === 'scale' ? 'local' : 'world');
  tc.setTranslationSnap(snap ? 1 : null); tc.setRotationSnap(snap ? Math.PI / 12 : null); tc.setScaleSnap(snap ? .1 : null); tc.attach(pivot);
}
let drag = null, gizmoHit = false;
tc.addEventListener('mouseDown', () => { gizmoHit = true; const o = act(); drag = { P: pivot.matrixWorld.clone().invert(), objs: sel.map(id => [id, matOf(cur(obj(id)))]), o, vs: mode === 'obj' ? null : [...selVerts()], M: matOf(o) }; fast = true; });
tc.addEventListener('dragging-changed', e => orbit.enabled = !e.value);
tc.addEventListener('objectChange', () => {
  if (!drag) return; pivot.updateMatrixWorld(); const D = pivot.matrixWorld.clone().multiply(drag.P);
  if (!drag.vs) for (const [id, M] of drag.objs) setPose(id, fromMat(D.clone().multiply(M)));
  else { const L = drag.M.clone().invert().multiply(D).multiply(drag.M), v = drag.o.mesh.v.slice(); for (const i of drag.vs) v[i] = V.fromArray(v[i]).applyMatrix4(L).toArray(); upd(drag.o.id, { mesh: { v, f: drag.o.mesh.f, c: drag.o.mesh.c } }); }
  sync(); overlay(); info(pivot);
});
tc.addEventListener('mouseUp', () => { if (!drag) return; const ch = doc.objs !== hist[hi]?.objs; drag = null; fast = false; if (ch) { if (anim && T > 0) toast(`已記錄 ${T.toFixed(1)} 秒的畫面`); if (mode !== 'obj') { const o = act(); upd(o.id, { mesh: { ...o.mesh } }); } commit(); } });

// ---- 點選 ----
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
const at = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r.width, r.height]; };
function cast([x, y, w, h], ids) {
  ray.setFromCamera(ptr.set(x / w * 2 - 1, 1 - y / h * 2), camera);
  const ms = doc.objs.filter(o => o.show && !o.lock && (!ids || ids.includes(o.id))).map(o => views.get(o.id).mesh), h1 = ray.intersectObjects(ms, false)[0];
  return h1 && { id: h1.object.userData.id, face: h1.object.geometry.userData.tf[h1.faceIndex], point: h1.point, dist: h1.distance };
}
const toScreen = (p, M, w, h) => { V.fromArray(p).applyMatrix4(M).project(camera); return [(V.x + 1) * w / 2, (1 - V.y) * h / 2, V.z]; };
function seen(p, o, M, w, h) { if (xray) return true; const s = toScreen(p, M, w, h), hit = cast([s[0], s[1], w, h], [o.id]); return !hit || hit.dist > V.fromArray(p).applyMatrix4(M).distanceTo(camera.position) * .996 - .05; }
function pickSub(pos, o) {
  const [x, y, w, h] = pos, M = matOf(o), m = o.mesh, R = 26;
  if (mode === 'f') return cast(pos, [o.id])?.face;
  const c = [];
  if (mode === 'v') m.v.forEach((p, i) => { const s = toScreen(p, M, w, h), d = Math.hypot(s[0] - x, s[1] - y); if (s[2] < 1 && d < R) c.push([d, i, p]); });
  else { const S = m.v.map(p => toScreen(p, M, w, h)), hid = autoCo ? flatEdges(m) : new Set(); for (const k of G.topo(m).edges.keys()) { if (hid.has(k)) continue; const [a, b] = G.everts(k), A = S[a], B = S[b], dx = B[0] - A[0], dy = B[1] - A[1], t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (y - A[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(A[0] + dx * t - x, A[1] + dy * t - y); if (d < R && A[2] < 1 && B[2] < 1) c.push([d, k, G.lerp(m.v[a], m.v[b], t)]); } }
  c.sort((a, b) => a[0] - b[0]); return c.slice(0, 10).find(q => seen(q[2], o, M, w, h))?.[1];
}
const expand = (m, fi) => autoCo && m.f[fi].length === 3 ? G.coplanar(m, fi) : new Set([fi]);
function tap(e) {
  const pos = at(e), many = multi || e.shiftKey || e.ctrlKey || e.metaKey;
  if (drawing) return drawTap(pos);
  if (op) closeOp(true);
  if (mode === 'obj' || !act()) {
    const id = cast(pos)?.id; if (!id) { if (!many) sel = []; } else if (many) sel = sel.includes(id) ? sel.filter(x => x !== id) : [...sel, id]; else sel = [id];
    return refresh();
  }
  if (mode === 'sculpt') { const id = cast(pos)?.id; if (id) sel = [id]; return refresh(); }
  const o = act(), k = pickSub(pos, o);
  if (k === undefined) { const id = cast(pos)?.id; if (id && id !== o.id) { sel = [id]; sub.clear(); } else if (!many) sub.clear(); return refresh(); }
  const ks = mode === 'f' ? expand(o.mesh, k) : new Set([k]), had = sub.has(k); if (!many) sub = ks; else for (const x of ks) had ? sub.delete(x) : sub.add(x);
  refresh();
}
function boxPick(x0, y0, x1, y1, add) {
  const w = canvas.clientWidth, h = canvas.clientHeight, inb = s => s[2] < 1 && s[0] >= x0 && s[0] <= x1 && s[1] >= y0 && s[1] <= y1;
  if (mode === 'obj') { const s = doc.objs.filter(o => o.show && !o.lock && inb(toScreen(G.centroid(o.mesh.v), matOf(o), w, h))).map(o => o.id); sel = add ? [...new Set([...sel, ...s])] : s; return refresh(); }
  const o = act(); if (!o) return; const M = matOf(o), m = o.mesh; if (!add) sub.clear();
  const S = m.v.map(p => inb(toScreen(p, M, w, h))), N = new THREE.Matrix3().getNormalMatrix(M);
  const front = m.f.map(f => xray || W.fromArray(G.faceNormal(m.v, f)).applyMatrix3(N).dot(V.fromArray(m.v[f[0]]).applyMatrix4(M).sub(camera.position)) < 0), vf = G.topo(m).vf;
  if (mode === 'v') S.forEach((s, i) => { if (s && vf[i]?.some(f => front[f])) sub.add(i); });
  if (mode === 'e') for (const [k, fs] of G.topo(m).edges) { const [a, b] = G.everts(k); if (S[a] && S[b] && fs.some(f => front[f])) sub.add(k); }
  if (mode === 'f') m.f.forEach((f, i) => { if (front[i] && f.every(a => S[a])) sub.add(i); });
  refresh();
}
// 雕刻
let stroke = null;
function startStroke(pos) {
  const o = act(); if (!o || o.lock) return false; const hit = cast(pos, [o.id]); if (!hit) return false;
  const M = matOf(o), b = new THREE.Box3().setFromBufferAttribute(views.get(o.id).mesh.geometry.attributes.position).applyMatrix4(M).getSize(new THREE.Vector3()).length();
  stroke = { o, M, I: M.clone().invert(), r: b * bSize / 100, m: o.mesh, start: o.mesh, hit: hit.point.clone(), pos, dist: hit.dist, set: null }; fast = true;
  if (brush === 'grab') stroke.set = near(hit.point); else dab(pos); return true;
}
function near(pt) { const { m, M, r } = stroke, out = [], cs = sym ? [1, -1] : [1]; const c = pt.clone().applyMatrix4(stroke.I); for (const s of cs) { const q = new THREE.Vector3(c.x * s, c.y, c.z).applyMatrix4(M); m.v.forEach((p, i) => { const d = V.fromArray(p).applyMatrix4(M).distanceTo(q); if (d < r) { const t = 1 - d / r; out.push([i, t * t * (3 - 2 * t), s]); } }); } return out; }
function dab(pos) {
  const hit = cast(pos, [stroke.o.id]); if (!hit) return; stroke.hit = hit.point; const list = near(hit.point), { m, r } = stroke, k = bPow / 100;
  const v = m.v.slice(), { vf } = G.topo(m), M3 = new THREE.Matrix3().setFromMatrix4(stroke.M), unit = r / (V.fromArray(stroke.o.s).length() / 1.732);
  if (brush === 'smooth') { const s = G.smoothVerts(m, list.map(x => x[0]), 1).v; for (const [i, w] of list) v[i] = G.lerp(m.v[i], s[i], w * Math.min(1, k * 1.2)); }
  else {
    const nrm = i => G.norm((vf[i] || []).reduce((s, f) => G.add(s, G.faceNormal(m.v, m.f[f])), [0, 0, 0]));
    if (brush === 'flat') for (const s of sym ? [1, -1] : [1]) { const L = list.filter(x => x[2] === s); if (!L.length) continue; const c = G.centroid(L.map(x => m.v[x[0]])), n = G.norm(L.reduce((a, x) => G.add(a, G.mul(nrm(x[0]), x[1])), [0, 0, 0])); for (const [i, w] of L) v[i] = G.sub(m.v[i], G.mul(n, G.dot(G.sub(m.v[i], c), n) * w * k)); }
    else for (const [i, w] of list) v[i] = G.add(m.v[i], G.mul(nrm(i), (brush === 'dent' ? -1 : 1) * w * k * unit * .07));
  }
  stroke.m = { v, f: m.f, c: m.c }; upd(stroke.o.id, { mesh: stroke.m }); sync(); overlay();
}
function moveStroke(pos) {
  if (brush !== 'grab') { if (Math.hypot(pos[0] - stroke.pos[0], pos[1] - stroke.pos[1]) > 3) { stroke.pos = pos; dab(pos); } return; }
  const n = camera.getWorldDirection(new THREE.Vector3()), pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, stroke.hit); ray.setFromCamera(ptr.set(pos[0] / pos[2] * 2 - 1, 1 - pos[1] / pos[3] * 2), camera);
  const q = ray.ray.intersectPlane(pl, new THREE.Vector3()); if (!q) return; const d = q.applyMatrix4(stroke.I).sub(stroke.hit.clone().applyMatrix4(stroke.I)).multiplyScalar(.4 + bPow / 100 * .8), v = stroke.start.v.slice();
  for (const [i, w, s] of stroke.set) v[i] = G.add(v[i], [d.x * w * s, d.y * w, d.z * w]);
  upd(stroke.o.id, { mesh: { v, f: stroke.start.f, c: stroke.start.c } }); sync(); overlay();
}
function endStroke(ok) { const o = stroke.o; stroke = null; fast = false; if (!ok) { upd(o.id, { mesh: o.mesh }); return refresh(); } const c = act(); if (c.mesh !== o.mesh) { upd(c.id, { mesh: { ...c.mesh } }); commit(); } }

let down = null, touches = new Set();
stage.addEventListener('pointerdown', e => {
  if (e.target !== canvas) return; touches.add(e.pointerId); gizmoHit = false; canvas.focus({ preventScroll: true }); fly = null;
  if (touches.size > 1) { if (stroke) endStroke(false); if (down) down.bad = true; $('box').hidden = true; return; }
  const pos = at(e); down = { x: e.clientX, y: e.clientY, pos, t: performance.now(), id: e.pointerId, bad: e.button !== 0 };
  if (e.button === 0 && !drawing) { if (mode === 'sculpt' && startStroke(pos)) { orbit.enabled = false; down.bad = true; } else if (boxSel && !tc.axis) { orbit.enabled = false; down.box = true; } }
}, true);
addEventListener('pointermove', e => {
  if (mode === 'sculpt' && e.pointerType === 'mouse' && !op) { const o = act(), h = e.target === canvas && o && cast(at(e), [o.id]); brushRing.visible = !!h; if (h) { const b = new THREE.Box3().setFromObject(views.get(o.id).mesh, false).getSize(new THREE.Vector3()).length(); brushRing.position.copy(h.point); brushRing.quaternion.copy(camera.quaternion); brushRing.scale.setScalar(b * bSize / 100); } dirty = true; }
  if (!down || e.pointerId !== down.id) return;
  if (stroke) return moveStroke(at(e));
  if (down.box && !down.bad && !gizmoHit) { const p = at(e), b = $('box'); b.hidden = false; Object.assign(b.style, { left: Math.min(p[0], down.pos[0]) + 'px', top: Math.min(p[1], down.pos[1]) + 'px', width: Math.abs(p[0] - down.pos[0]) + 'px', height: Math.abs(p[1] - down.pos[1]) + 'px' }); }
});
const up = e => {
  touches.delete(e.pointerId); if (!down || e.pointerId !== down.id) { if (!touches.size && !tc.dragging) orbit.enabled = true; return; }
  const d = down; down = null; if (!touches.size && !tc.dragging) orbit.enabled = true; if (stroke) return endStroke(e.type === 'pointerup');
  const mv = Math.hypot(e.clientX - d.x, e.clientY - d.y); $('box').hidden = true; if (d.bad || gizmoHit || e.type !== 'pointerup') return;
  if (mv < 8) { if (performance.now() - d.t < 600) tap(e); } else if (d.box) { const p = at(e); boxPick(Math.min(p[0], d.pos[0]), Math.min(p[1], d.pos[1]), Math.max(p[0], d.pos[0]), Math.max(p[1], d.pos[1]), multi || e.shiftKey); }
};
addEventListener('pointerup', up); addEventListener('pointercancel', up);

// ---- 可調參數的操作面板 ----
// params：{鍵:[名稱, 初值, 最小, 最大, 間距] | [名稱, 布林] | [名稱, 字串] | [名稱, 初值, [[值,文字]...]]}
function openOp(title, params, run, note) {
  if (op) closeOp(true); const P = {}; for (const k in params) P[k] = params[k][1];
  op = { base: snapState(), P, run, title }; const box = $('op'); box.hidden = false; document.body.classList.add('op'); $('info').hidden = true;
  box.innerHTML = `<header><b>${title}</b><button id="op-x">取消</button><button id="op-ok" class="main">${icon('ok')}完成</button></header>${note ? `<p class="dim">${note}</p>` : ''}` + Object.entries(params).map(([k, [n, v, a, b, s]]) =>
    typeof v === 'boolean' ? `<label class="check"><input type="checkbox" id="op-${k}" data-k="${k}" ${v ? 'checked' : ''}>${n}</label>` :
      Array.isArray(a) ? `<div class="row two"><span>${n}</span><div class="seg">${a.map(([x, t]) => `<button data-k="${k}" data-v="${x}" aria-pressed="${x === v}">${t}</button>`).join('')}</div></div>` :
        typeof v === 'string' ? `<label class="row two"><span>${n}</span><input type="text" id="op-${k}" data-k="${k}" value="${esc(v)}" maxlength="40"></label>` :
          `<div class="row"><label for="op-${k}">${n}</label><input type="range" id="op-${k}" data-k="${k}" min="${a}" max="${b}" step="${s}" value="${v}"><input type="number" id="opn-${k}" data-k="${k}" step="${s}" value="${v}" inputmode="decimal" aria-label="${n}"></div>`).join('');
  let q; const go = () => { cancelAnimationFrame(q); q = requestAnimationFrame(runOp); };
  box.oninput = e => { const t = e.target, k = t.dataset.k; if (!k) return; P[k] = t.type === 'checkbox' ? t.checked : t.type === 'text' ? t.value : (Number.isFinite(t.valueAsNumber) ? t.valueAsNumber : P[k]); if (t.type === 'range') $('opn-' + k).value = P[k]; if (t.type === 'number') { const [, , a, , s] = params[k]; if (s === 1) P[k] = Math.max(a, Math.min(params[k][3], Math.round(P[k]))); $('op-' + k).value = P[k]; paint($('op-' + k)); } go(); };
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'op-x') return closeOp(false); if (b.id === 'op-ok') return closeOp(true); const k = b.dataset.k; P[k] = b.dataset.v; for (const x of box.querySelectorAll(`[data-k="${k}"]`)) x.setAttribute('aria-pressed', x === b); go(); };
  paintAll(box); runOp();
}
function runOp() { if (!op) return; const b = op.base; doc = { name: doc.name, len: b.len, objs: b.objs }; sel = [...b.sel]; sub = new Set(b.sub); op.err = null; try { op.run(op.P); } catch (e) { console.error(e); op.err = e; toast('這組數值算不出結果，請換一個試試'); doc.objs = b.objs; } refresh(); }
function closeOp(ok) { const o = op; if (!o) return; op = null; $('op').hidden = true; document.body.classList.remove('op'); $('info').hidden = false; if (ok && !o.err && doc.objs !== o.base.objs) commit(); else restore(o.base); }

// ---- 新增形狀 ----
const N = v => ['邊數', v, 3, 96, 1], mm = (n, v, a = .5, b = 200) => [n, v, a, b, .5];
const SHAPES = {
  box: ['方塊', { w: mm('寬', 30), h: mm('高', 30), d: mm('深', 30) }], sphere: ['球', { r: mm('半徑', 16, .5, 100), n: ['細緻度', 32, 6, 96, 2] }], cylinder: ['圓柱', { r: mm('半徑', 14, .5, 100), h: mm('高', 30), n: N(32) }],
  cone: ['圓錐', { r: mm('底半徑', 16, .5, 100), r2: mm('頂半徑', 0, 0, 100), h: mm('高', 32), n: N(32) }], capsule: ['膠囊', { r: mm('半徑', 10, .5, 60), h: mm('全高', 40), n: N(24) }], tube: ['圓管', { r: mm('外半徑', 16, 1, 100), r2: mm('內半徑', 12, .5, 99), h: mm('高', 30), n: N(32) }],
  torus: ['甜甜圈', { r: mm('半徑', 16, 1, 100), r2: mm('粗細', 5, .5, 50), n: N(32) }], wedge: ['斜坡', { w: mm('寬', 30), h: mm('高', 20), d: mm('深', 40) }], pyramid: ['金字塔', { w: mm('底邊', 32), h: mm('高', 28) }],
  stairs: ['樓梯', { w: mm('寬', 24), h: mm('高', 30), d: mm('深', 40), n: ['階數', 5, 2, 30, 1] }], star: ['星星', { r: mm('外半徑', 18, 1, 100), r2: mm('內半徑', 8, .5, 99), h: mm('厚度', 6), n: ['角數', 5, 3, 24, 1] }], heart: ['愛心', { s: mm('大小', 34), h: mm('厚度', 8) }], plane: ['平面', { w: mm('寬', 60), d: mm('深', 60), n: ['格數', 6, 1, 60, 1] }]
};
const spot = () => { let x = 0; const bs = doc.objs.filter(o => o.show).map(o => G.bounds(worldMesh(o))); for (let i = 0; i < 6; i++) { if (!bs.some(b => b.min[0] < x + 15 && b.max[0] > x - 15 && b.min[2] < 15 && b.max[2] > -15)) return [x, 0, 0]; x = x <= 0 ? -x + 42 : -x; } return [0, 0, 45]; };
const place = (o) => { doc.objs = [...doc.objs, o]; sel = [o.id]; };
function addShape(k) {
  if (op) closeOp(true); setMode('obj'); const [name, par] = SHAPES[k], p = spot(), id = uid++, color = PAL[3 + doc.objs.length % 7];
  openOp(name, par, P => place(newObj(name, G.prims[k](P), { id, p, color }))); if (Math.abs(p[0]) > 45) focus();
}
function rasterText(t) { const c = document.createElement('canvas'), f = '900 150px "Noto Sans TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif'; let g = c.getContext('2d'); g.font = f; c.width = Math.min(3000, Math.ceil(g.measureText(t).width) + 40); c.height = 230; g = c.getContext('2d'); g.font = f; g.textBaseline = 'middle'; g.fillText(t, 20, 118); const d = g.getImageData(0, 0, c.width, 230).data, a = new Uint8Array(c.width * 230); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3]; return [a, c.width, 230]; }
function solidFrom(a, w, h, size, thick, by, th = 128) {
  const L = G.nest(G.trace(a, w, h, th).map(l => G.simplify(l, .55)), 12); if (!L.length) return null; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const l of L) for (const [x, y] of l.pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const k = size / (by === 'h' ? 150 : Math.max(x1 - x0, y1 - y0)), T = q => q.map(([x, y]) => [(x - (x0 + x1) / 2) * k, (y - (y0 + y1) / 2) * k]); return G.extrudeShape(L.map(l => ({ pts: T(l.pts), holes: l.holes.map(T) })), thick);
}
const stand = m => { const r = G.mapV(m, p => [p[0], -p[2], p[1]]), y = G.bounds(r).min[1]; return G.mapV(r, p => [p[0], p[1] - y, p[2]]); };
function addText() { setMode('obj'); const p = spot(), id = uid++; openOp('立體文字', { t: ['文字', '你好'], s: mm('字高', 24, 4, 150), h: mm('厚度', 5, .5, 60), up: ['立起來', true] }, P => { const m = P.t.trim() && solidFrom(...rasterText(P.t.trim()), P.s, P.h, 'h'); if (m) place(newObj(P.t.trim().slice(0, 12), P.up ? stand(m) : m, { id, p, color: '#ffc53d', smooth: false })); }); }
// 圖片轉 3D：先選做法，再調數值
async function addImage(file) {
  if (op) closeOp(true); let im; try { im = await loadImg(file); } catch { return toast('這張圖片打不開，請換 PNG 或 JPG'); }
  card('圖片轉 3D', `<img id="i-pic" alt="選到的圖片"><div class="act">${APP ? '' : actRow('ai', 'magic', 'AI 拼模型', '看懂圖片後用形狀拼出完整模型，前後左右都有，每個零件都能再改')}${actRow('puff', 'infl', '立體公仔', '把主體吹成圓鼓鼓的立體，適合插畫、貼圖、寵物照')}${actRow('relief', 'relief', '浮雕', '依照明暗做出高低起伏，適合照片、掛牌')}${actRow('cut', 'img', '平面剪影', '切成厚度一致的板子，適合標誌、餅乾模、鑰匙圈')}</div>${APP ? '<p class="dim">圖片只在這支手機上處理，不會上傳。</p>' : '<label class="row two" style="margin-top:8px"><span>給 AI 的話</span><input type="text" id="i-hint" maxlength="200" placeholder="可不填，例如：做成Q版"></label><p class="dim">AI 拼模型會把圖片傳給 Claude，並使用你的 Claude 用量；其他三種都在這台裝置上完成。</p>'}`, k => { if (k === 'ai') askAI(im, $('i-hint').value.trim()); else IMG[k](im); });
  const u = $('i-pic'); u.src = URL.createObjectURL(file); u.onload = () => URL.revokeObjectURL(u.src);
}
const fine = v => PRO() ? ['精細度', v, 30, 180, 5] : ['精細度', Math.min(v, 100), 30, 100, 5];
const tolP = im => im.clear ? {} : { tol: ['去背強度', 14, 0, 60, 1] }, colP = { col: ['保留圖片顏色', true], k: ['顏色數', 12, 2, 32, 1] };
const IMG = {
  puff(im) { setMode('obj'); const p = spot(), id = uid++; openOp('立體公仔', { s: mm('大小', 70, 5), h: mm('厚度', 26, 1, 120), ...tolP(im), e: ['表面起伏', 25, 0, 100, 1], n: fine(90), ...colP, flat: ['背面做平', false] }, P => { const m = puff(im, { tol: 0, ...P }); if (m) place(newObj('圖片公仔', m, { id, p, color: '#ffb8a0' })); }, im.clear ? '' : '背景沒去乾淨就調高去背強度，主體被吃掉就調低。'); focus([.3, .25, .9]); },
  relief(im) { setMode('obj'); const p = spot(), id = uid++; openOp('浮雕', { s: mm('大小', 90, 5), h: mm('起伏', 6, .2, 60), b: mm('底板厚', 2, .5, 30), inv: ['暗的地方凸起', false], blur: ['平滑', 2, 0, 20, 1], ...(im.clear ? {} : { tol: ['去背強度', 0, 0, 60, 1] }), n: fine(100), ...colP }, P => { const m = relief(im, { tol: 0, ...P }); if (m) place(newObj('圖片浮雕', m, { id, p, color: '#f2f0ea' })); }, '做透光片時請打開「暗的地方凸起」，並關掉顏色。'); focus([.3, .25, .9]); },
  cut(im) {
    const p = spot(), id = uid++, { w, h, d, clear } = im; setMode('obj');
    openOp('平面剪影', { s: mm('大小', 50, 5), h: mm('厚度', 5, .5, 60), m: ['取範圍', 'l', [['l', '依明暗'], ['b', '去背景']]], th: ['界線', 50, 5, 95, 1], inv: ['反轉', false], up: ['立起來', false] }, P => {
      const by = clear || P.m === 'b', M = by && mask(im, Math.round(P.th * .3)), a = new Uint8Array(w * h); for (let i = 0; i < a.length; i++) { const l = by ? (clear ? 255 - d[i * 4 + 3] : M[i] ? 0 : 255) : d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11; a[i] = P.inv ? l : 255 - l; }
      const m = solidFrom(a, w, h, P.s, P.h, '', by ? 128 : P.inv ? P.th * 2.55 : 255 - P.th * 2.55); if (m) place(newObj('圖片剪影', P.up ? stand(m) : m, { id, p, color: '#3d9be0', smooth: false }));
    }, '黑白分明的圖案、標誌或去背圖效果最好。');
  }
};
const AIERR = { images_unavailable: '這裡不能使用 AI 看圖，請登入 Claude 後從 Claude 開啟這個頁面', not_granted: '沒有允許使用 Claude，所以沒有產生模型。重新整理頁面後可以再試', sampling_disabled: '這個帳號目前不能在頁面裡使用 Claude', rate_limited: '用量已達上限或太頻繁，請稍後再試', session_expired: '登入過期了，請重新登入 Claude', image_rejected: '這張圖片無法讀取，請換一張', refused: 'Claude 無法處理這張圖片，請換一張或改用其他做法', invalid_json: '這次沒有產生完整的模型，請再試一次' };
async function askAI(im, hint) {
  const ctl = new AbortController(), t0 = Date.now(); let n = 0;
  card('AI 拼模型', `<p id="i-st" role="status">Claude 正在看圖片…</p><p class="dim">通常要一到數分鐘，第一次會先請你允許使用 Claude。關掉這個視窗也會繼續做，好了會自動放上工作台。</p><button data-k="stop" class="clay">停止</button>`, () => ctl.abort());
  const tick = setInterval(() => { const e = $('i-st'); if (e) e.textContent = `${n ? `已經做了 ${n} 個零件` : 'Claude 正在看圖片、想結構'}…（${Math.round((Date.now() - t0) / 1000)} 秒）`; }, 500);
  try {
    const r = await aiModel(im, hint, { signal: ctl.signal, onCount: x => n = x }); if ($('i-st')) $('pop').hidden = true; addParts(r);
  } catch (e) { if ($('i-st')) $('pop').hidden = true; if (e.code !== 'cancelled') { console.error(e); toast((AIERR[e.code] || '連線中斷，請再試一次')); } }
  finally { clearInterval(tick); }
}
function addParts(r) {
  if (drawing) endDraw(false); if (op) closeOp(true); const at = spot(), os = r.parts.map(x => newObj(x.name, x.mesh, x)); let b = new THREE.Box3();
  const box = l => { b = new THREE.Box3(); for (const o of l) { const q = G.bounds(worldMesh(o)); b.expandByPoint(new THREE.Vector3(...q.min)); b.expandByPoint(new THREE.Vector3(...q.max)); } }; box(os);
  const dx = at[0] - (b.min.x + b.max.x) / 2, dz = at[2] - (b.min.z + b.max.z) / 2, dy = -b.min.y; for (const o of os) o.p = [o.p[0] + dx, o.p[1] + dy, o.p[2] + dz];
  doc.objs = [...doc.objs, ...os]; sel = os.map(o => o.id); mode = 'obj'; sub.clear(); commit(); focus([.38, .3, .87]); toast(`「${r.name}」完成，共 ${os.length} 個零件。按「合併」可以變成一個物件`);
}
// 畫輪廓
function startDraw() { if (op) closeOp(true); setMode('obj'); sel = []; drawing = []; flyTo(new THREE.Vector3(0, 110 / Math.tan(19 * Math.PI / 180) / Math.min(1, camera.aspect), .3), new THREE.Vector3()); refresh(); document.body.classList.add('op'); $('op').hidden = false; $('op').oninput = null; $('op').innerHTML = `<header><b>畫輪廓</b><button id="d-back">退一點</button><button id="d-x">取消</button><button id="d-ok" class="main">完成</button></header><p class="dim">在墊子上依序點出形狀，每點一下加一個角（對齊 1 mm），點回第一點就會變成立體。</p>`; $('op').onclick = e => { const i = e.target.closest('button')?.id; if (i === 'd-back') { drawing.pop(); drawLine(); } if (i === 'd-x') endDraw(false); if (i === 'd-ok') endDraw(true); }; }
function drawLine() { const a = []; drawing.forEach((p, i) => { const q = drawing[i + 1] || p; a.push(p[0], .3, p[1], q[0], .3, q[1]); a.push(p[0] - 1, .3, p[1], p[0] + 1, .3, p[1], p[0], .3, p[1] - 1, p[0], .3, p[1] + 1); }); setFat(pen, a); dirty = true; }
function drawTap(pos) { ray.setFromCamera(ptr.set(pos[0] / pos[2] * 2 - 1, 1 - pos[1] / pos[3] * 2), camera); const q = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3()); if (!q) return; if (drawing.length > 2) { const s = toScreen([drawing[0][0], 0, drawing[0][1]], new THREE.Matrix4(), pos[2], pos[3]); if (Math.hypot(s[0] - pos[0], s[1] - pos[1]) < 22) return endDraw(true); } const n = [Math.round(q.x), Math.round(q.z)], l = drawing[drawing.length - 1]; if (!l || l[0] !== n[0] || l[1] !== n[1]) drawing.push(n); drawLine(); }
function endDraw(ok) { const d = drawing; if (ok && d.length < 3) return toast('至少要點三個角'); drawing = null; pen.visible = false; $('op').hidden = true; document.body.classList.remove('op'); if (!ok) return refresh(); const x = Math.round(d.reduce((s, p) => s + p[0], 0) / d.length), z = Math.round(d.reduce((s, p) => s + p[1], 0) / d.length), id = uid++; view('iso'); openOp('輪廓高度', { h: mm('高', 15) }, P => place(newObj('自畫形狀', G.extrudeShape([{ pts: d.map(p => [p[0] - x, p[1] - z]) }], P.h), { id, p: [x, 0, z], color: '#4bb074', smooth: false }))); focus([.46, .5, .76]); }

// ---- 編輯指令 ----
const need = (n, msg) => { if (n) return true; toast(msg); return false; };
const setMesh = (mesh, s) => { upd(act().id, { mesh }); if (s) sub = s; };
const sz = () => { const s = G.bounds(act().mesh).size; return Math.max(...s) || 1; }, r2 = x => +x.toPrecision(2);
const cap = (m, k = 1) => { if (m.f.length * k > 160000) throw Error('too many faces'); return m; };
const each = fn => { for (const id of [...sel]) fn(obj(id)); };
async function boolean(kind) {
  if (!need(sel.length > 1, '先選兩個以上的物件：先點要保留的，再開「多選」點其他的')) return; if (op) closeOp(true); toast('計算中…'); await new Promise(r => setTimeout(r, 30));
  try {
    const { Brush, Evaluator, ADDITION, SUBTRACTION, INTERSECTION } = await import('three-bvh-csg'), ev = new Evaluator(); ev.useGroups = false; ev.attributes = ['position', 'normal', 'color'];
    const os = sel.map(obj), first = os[0], br = o => { const g = buildGeo({ ...o, mesh: worldMesh(o), smooth: false }); g.deleteAttribute('av'); const b = new Brush(g); b.updateMatrixWorld(); return b; };
    let r = br(first); for (const o of os.slice(1)) { r = ev.evaluate(r, br(o), { union: ADDITION, cut: SUBTRACTION, int: INTERSECTION }[kind]); r.updateMatrixWorld(); }
    const g = r.geometry, a = g.attributes.position, c = g.attributes.color, ix = g.index, s = g.drawRange.start, n = Math.min(g.drawRange.count, ix ? ix.count : a.count), v = [], f = [], cc = [], K = new THREE.Color();
    for (let i = 0; i < n; i++) { const j = ix ? ix.getX(s + i) : s + i; v.push([a.getX(j), a.getY(j), a.getZ(j)]); if (i % 3 === 2) { f.push([i - 2, i - 1, i]); const h = '#' + K.setRGB(c.getX(j), c.getY(j), c.getZ(j)).getHexString(); cc.push(h === first.color.toLowerCase() ? null : h); } }
    if (!need(f.length, '這兩個物件沒有重疊，結果是空的')) return;
    const mesh = apply(G.sealT(G.weld({ v, f, c: cc })), matOf(first).invert()); doc.objs = doc.objs.filter(o => o.id === first.id || !sel.includes(o.id)); upd(first.id, { mesh }); sel = [first.id]; commit(); toast({ union: '已合成一體', cut: '已挖除', int: '已留下重疊的部分' }[kind]);
  } catch (e) { console.error(e); toast('算不出來：請確認物件是封閉的實體，可先用「補洞」'); }
}
const dropY = o => { const y = G.bounds(worldMesh(o)).min[1]; setPose(o.id, { p: [o.p[0], o.p[1] - y, o.p[2]], q: o.q, s: o.s }); };
const CMD = {
  add: () => shapeCard(), focus: () => focus(),
  dup() { const ids = []; each(o => { const n = { ...o, id: uid++, name: o.name + ' 複本', p: G.add(o.p, [10, 0, 10]) }; doc.objs = [...doc.objs, n]; ids.push(n.id); }); sel = ids; commit(); },
  del() { if (mode === 'obj') { doc.objs = doc.objs.filter(o => !sel.includes(o.id)); sel = []; } else { const m = act().mesh, t = G.topo(m), s = new Set(); if (mode === 'f') sub.forEach(x => s.add(x)); if (mode === 'v') for (const i of sub) for (const f of t.vf[i] || []) s.add(f); if (mode === 'e') for (const k of sub) for (const f of t.edges.get(k) || []) s.add(f); const n = G.deleteFaces(m, s); if (n.f.length) setMesh(n, new Set()); else { doc.objs = doc.objs.filter(o => o !== act()); sel = []; mode = 'obj'; sub.clear(); } } commit(); },
  union: () => boolean('union'), cut: () => boolean('cut'), int: () => boolean('int'),
  join() { if (!need(sel.length > 1, '開「多選」選兩個以上的物件')) return; const os = sel.map(obj), f = os[0], ms = os.map(o => { const m = worldMesh(o); return { ...m, c: m.c.map(c => c || (o.color === f.color ? null : o.color)) }; }), mesh = apply(G.concat(ms), matOf(f).invert()); doc.objs = doc.objs.filter(o => o === f || !sel.includes(o.id)); upd(f.id, { mesh }); sel = [f.id]; commit(); },
  split() { const o = act(), g = G.components(o.mesh, o.mesh.f.map((_, i) => i)); if (!need(g.length > 1, '這個物件是一整塊，沒有可以拆開的部分')) return; if (!need(g.length < 200, '零件太多，無法拆開')) return; const n = g.map((fs, i) => { const s = new Set(fs); return recenter({ ...o, id: uid++, name: o.name + ' ' + (i + 1), mesh: G.deleteFaces(o.mesh, new Set(o.mesh.f.map((_, j) => j).filter(j => !s.has(j)))) }); }); doc.objs = doc.objs.flatMap(x => x === o ? n : [x]); sel = n.map(x => x.id); commit(); },
  bevel() {
    const w = sz(), par = { w: ['寬度', r2(w * .06), r2(w * .005), r2(w * .3), r2(w * .005)], n: ['圓滑度', 1, 1, 3, 1] };
    const run = (o, es, P) => { let r = { m: o.mesh, edges: es }, q = P.w; for (let i = 0; i < P.n; i++) { r = G.bevel(cap(r.m, 3), r.edges, q); q *= i ? .27 : .3; } return r.m; };
    if (mode === 'e') { if (!need(sub.size, '先點選要倒角的邊')) return; openOp('邊倒角', par, P => setMesh(run(act(), sub, P), new Set())); }
    else openOp('倒角', { ...par, a: ['銳利角度', 40, 10, 89, 1] }, P => each(o => upd(o.id, { mesh: run(o, G.sharpEdges(o.mesh, P.a), P) })), '把所有比設定角度更尖的邊磨掉。只想磨幾條邊時，請到「線」模式選取。');
  },
  cc() { openOp('平滑細分', { n: ['次數', 1, 1, 4, 1], s: ['形狀變圓滑', true] }, P => each(o => { let m = o.mesh; for (let i = 0; i < P.n; i++) m = G.subdivide(cap(m, 4), null, P.s).m; upd(o.id, { mesh: m }); }), '關掉「變圓滑」只會增加面數，形狀不變，適合雕刻前使用。'); },
  mirror() { openOp('鏡射', { ax: ['方向', '0', [['0', '左右'], ['1', '上下'], ['2', '前後']]], keep: ['保留原本，做成對稱', false] }, P => each(o => { const ax = +P.ax, b = G.bounds(o.mesh), m = G.mirrored(o.mesh, ax, P.keep ? 0 : (b.min[ax] + b.max[ax]) / 2); upd(o.id, { mesh: P.keep ? G.weld(G.concat([o.mesh, m])) : m }); }), '對稱以物件的原點（把手中心）為鏡子。'); },
  array() { const o = act(), s = G.bounds(worldMesh(o)).size, b = [...sel]; openOp('陣列複製', { k: ['排列', 'l', [['l', '直線'], ['c', '環形']]], n: ['數量', 4, 2, 60, 1], x: ['X 間距', r2(s[0] * 1.25), -200, 200, .5], y: ['Y 間距', 0, -200, 200, .5], z: ['Z 間距', 0, -200, 200, .5], r: ['環形半徑', r2(Math.max(s[0], s[2]) * 1.6), 0, 200, .5] }, P => { const out = []; for (const id of b) { const o = obj(id), c = new THREE.Matrix4().makeTranslation(o.p[0] - P.r, o.p[1], o.p[2]), M = matOf(o); for (let i = 1; i < P.n; i++) { const t = P.k === 'l' ? { p: G.add(o.p, [P.x * i, P.y * i, P.z * i]) } : fromMat(c.clone().multiply(new THREE.Matrix4().makeRotationY(i / P.n * Math.PI * 2)).multiply(c.clone().invert()).multiply(M)); out.push({ ...o, ...t, id: uid++, name: o.name + ' ' + (i + 1) }); } } doc.objs = [...doc.objs, ...out]; sel = [...b, ...out.map(x => x.id)]; }); },
  drop() { each(dropY); commit(); },
  center() { each(o => upd(o.id, recenter(o))); commit(); toast('原點已移到底部中央'); },
  fill() { let n = 0; each(o => { const r = G.fillHoles(o.mesh); n += r.n; if (r.n) upd(o.id, { mesh: r.m }); }); if (n) commit(); toast(n ? `補好 ${n} 個洞` : '沒有破洞，模型是封閉的'); },
  extrude() { if (!need(sub.size, '先點選要擠出的面')) return; const w = sz(); openOp('擠出', { d: ['距離', r2(w * .2), r2(-w), r2(w * 1.5), r2(w * .01)], t: ['縮小', 0, r2(-w * .4), r2(w * .4), r2(w * .005)], each: ['每個面分開擠', false] }, P => setMesh(G.ringOp(act().mesh, sub, P))); },
  inset() { if (!need(sub.size, '先點選要內縮的面')) return; const w = sz(); openOp('內縮', { t: ['內縮', r2(w * .08), 0, r2(w * .5), r2(w * .005)], d: ['深度', 0, r2(-w), r2(w), r2(w * .01)], each: ['每個面分開', false] }, P => setMesh(G.ringOp(act().mesh, sub, P)), '深度往負的拉，就能挖出凹槽。'); },
  sub() { if (!need(sub.size, '先點選要細分的面')) return; const r = G.subdivide(cap(act().mesh), sub); setMesh(r.m, r.faces); commit(); },
  loop() { if (!need(sub.size === 1, '點選一條邊，會沿著它垂直方向切一圈')) return; const k = [...sub][0]; if (!need(G.loopWalk(act().mesh, k).strip.length, '這條邊旁邊不是四邊形，無法環切')) return; openOp('環切', { n: ['刀數', 1, 1, 20, 1], s: ['位置', 50, 1, 99, 1] }, P => { const r = G.loopCut(act().mesh, k, P.n, P.s / 100); setMesh(r.m, r.edges); }, '只切一刀時可以調整位置。'); },
  flip() { if (sub.size) { const m = act().mesh; setMesh({ v: m.v, f: m.f.map((f, i) => sub.has(i) ? [...f].reverse() : f), c: m.c }); commit(); } },
  detach() { if (!need(sub.size, '先點選要分離的面')) return; const o = act(), n = recenter({ ...o, id: uid++, name: o.name + ' 分離', mesh: G.deleteFaces(o.mesh, new Set(o.mesh.f.map((_, i) => i).filter(i => !sub.has(i)))) }), rest = G.deleteFaces(o.mesh, sub); if (!need(rest.f.length, '整個物件都選到了')) return; setMesh(rest); doc.objs = [...doc.objs, n]; sel = [n.id]; mode = 'obj'; sub.clear(); commit(); },
  weld() { if (!need(sub.size > 1, '選兩個以上的點')) return; const m = G.mergeVerts(act().mesh, sub); setMesh(m, new Set()); commit(); },
  face() { if (!need(sub.size > 2, '選三個以上的點')) return; setMesh(G.makeFace(act().mesh, sub)); commit(); },
  soft() { if (!need(sub.size, '先選點')) return; const b = new Set(sub); openOp('平滑', { k: ['強度', 50, 0, 100, 1], n: ['次數', 1, 1, 20, 1] }, P => { let m = act().mesh; for (let i = 0; i < P.n; i++) m = G.smoothVerts(m, b, P.k / 100); setMesh(m); }); },
  all() { const o = act(); if (!o) return; const m = o.mesh; const a = mode === 'v' ? m.v.map((_, i) => i) : mode === 'e' ? [...G.topo(m).edges.keys()] : m.f.map((_, i) => i); sub = sub.size === a.length ? new Set() : new Set(a); refresh(); },
  inv() { const m = act().mesh; sub = new Set((mode === 'v' ? m.v.map((_, i) => i) : m.f.map((_, i) => i)).filter(i => !sub.has(i))); refresh(); },
  grow() { const m = act().mesh, { vf } = G.topo(m), s = selVerts(), f = new Set(); for (const i of s) for (const x of vf[i] || []) f.add(x); if (mode === 'f') sub = f; else { sub = new Set([...f].flatMap(x => m.f[x])); } refresh(); },
  sharp() { sub = G.sharpEdges(act().mesh); refresh(); if (!sub.size) toast('沒有銳利的邊'); },
  paint() { openSide(true); $('sw')?.scrollIntoView({ block: 'center' }); }
};
function recenter(o) { const r = recenter0(o); if (o.keys) r.keys = o.keys.map(k => ({ ...k, p: V.fromArray(r.c).applyMatrix4(matOf(k)).toArray() })); if (o.fx) r.fx = o.fx.map(f => ({ ...f, off: f.off.map((x, i) => x + o.p[i] - r.p[i]) })); delete r.c; return r; }
function recenter0(o) { const b = G.bounds(o.mesh), c = [(b.min[0] + b.max[0]) / 2, b.min[1], (b.min[2] + b.max[2]) / 2], M = matOf(o); return { ...o, c, mesh: G.mapV(o.mesh, p => G.sub(p, c)), p: V.fromArray(c).applyMatrix4(M).toArray() }; }

const TB = {
  obj: ['add 新增 add', '-', 'dup 複製 dup 1', 'del 刪除 del 1', '-', 'union 聯集 uni 2', 'cut 挖除 cut 2', 'int 交集 int 2', '-', 'bevel 倒角 bev 1', 'cc 平滑細分 cc 1', 'mirror 鏡射 mir 1', 'array 陣列 arr 1', '-', 'drop 貼地 drop 1', 'center 原點歸中 cen 1', 'join 合併 join 2', 'split 拆開 split 1', 'fill 補洞 hole 1'],
  v: ['weld 合併點 weld', 'face 補面 hole', 'soft 平滑 smooth', 'del 刪除 del', '-', 'all 全選 all', 'inv 反選 inv', 'grow 擴大 grow'],
  e: ['loop 環切 loop', 'bevel 倒角 bev', 'del 刪除 del', '-', 'sharp 選銳邊 bev', 'all 全選 all'],
  f: ['extrude 擠出 ext', 'inset 內縮 inset', 'sub 細分 sub', 'paint 上色 paint', 'del 刪除 del', '-', 'detach 分離 split', 'flip 翻面 mir', '-', 'all 全選 all', 'inv 反選 inv', 'grow 擴大 grow'],
  sculpt: []
};
const BR = [['grab', '拉動', 'grab'], ['infl', '膨脹', 'infl'], ['dent', '凹陷', 'dent'], ['smooth', '抹平', 'smooth'], ['flat', '壓平', 'flat']];
const btn = (id, t, ic, on, dis, cl = 'clay') => `<button class="${cl}" data-c="${id}" ${on === undefined ? '' : `aria-pressed="${!!on}"`} ${dis ? 'disabled' : ''}>${icon(ic)}${t}</button>`;
let tbKey = '';
function toolbar() {
  const h = anim ? ATB.map(x => { if (x === '-') return '<i></i>'; const [c, t, i, n] = x.split(' '); return btn(c, t, i, PRE[c] ? (sel.length ? sel.map(obj) : doc.objs).some(o => o.fx?.some(f => f.k === c)) : undefined, n && !sel.length); }).join('') : mode === 'sculpt' ? BR.map(([k, t, i]) => btn('b:' + k, t, i, brush === k)).join('') + `<i></i><label>筆刷大小<input type="range" id="bsize" min="4" max="60" value="${bSize}"></label><label>強度<input type="range" id="bpow" min="5" max="100" value="${bPow}"></label>${btn('sym', '左右對稱', 'sym', sym)}${btn('cc', '增加細節', 'sub')}` : TB[mode].map(x => { if (x === '-') return '<i></i>'; const [c, t, i, n] = x.split(' '); return btn(c, t, i, undefined, n && !sel.length); }).join('');
  if (h !== tbKey) { const mk = anim ? 'anim' : mode, keep = tbKey && $('tools').dataset.m === mk ? $('tools').scrollLeft : 0; $('tools').innerHTML = tbKey = h; paintAll($('tools')); $('tools').dataset.m = mk; $('tools').scrollLeft = keep; }
}
$('tools').onclick = e => { const c = e.target.closest('button')?.dataset.c; if (!c) return; if (c.startsWith('b:')) { brush = c.slice(2); return refresh(); } if (c === 'sym') { sym = !sym; return refresh(); } run(c); };
$('tools').oninput = e => { if (e.target.id === 'bsize') bSize = +e.target.value; if (e.target.id === 'bpow') bPow = +e.target.value; };
function run(c) { if (drawing) endDraw(false); if (op) closeOp(true); if (ACMD[c]) return ACMD[c](); if (anim && !['del', 'focus'].includes(c)) setMode('obj'); if (c !== 'add' && !act()) return toast('先點選一個物件'); if (act()?.lock && c !== 'focus' && c !== 'add') return toast('這個物件已鎖定'); try { CMD[c](); } catch (e) { console.error(e); restore(hist[hi]); toast('面數太多，無法執行'); } }

function setMode(m) {
  if (drawing) endDraw(false); if (op) closeOp(true);
  if (m === 'anim') { if (anim) return; if (mode !== 'obj') setMode('obj'); anim = true; return refresh(); }
  if (anim) { anim = playing = false; T = 0; applyPose(); }
  if (m !== 'obj' && !act()) { const o = doc.objs.filter(o => o.show && !o.lock).pop(); if (!o) return toast('先新增一個物件'); sel = [o.id]; }
  if (m !== 'obj') sel = [sel[sel.length - 1]];
  if (m !== mode) { const o = act(), s = selVerts(); if (o && s.size && 'vef'.includes(m) && 'vef'.includes(mode)) { const x = o.mesh; sub = m === 'v' ? s : m === 'e' ? new Set([...G.topo(x).edges.keys()].filter(k => G.everts(k).every(i => s.has(i)))) : new Set(x.f.map((_, i) => i).filter(i => x.f[i].every(a => s.has(a)))); } else sub.clear(); mode = m; brushRing.visible = false; if (m === 'sculpt' && act().mesh.f.length < 300) toast('面數太少，先按「增加細節」才雕得動'); }
  refresh();
}
$('modes').innerHTML = [['obj', '物件'], ['v', '點'], ['e', '線'], ['f', '面'], ['sculpt', '雕刻'], ['anim', '動畫']].map(([k, t]) => `<button data-m="${k}">${t}</button>`).join('');
$('modes').onclick = e => { const m = e.target.closest('button')?.dataset.m; if (m) setMode(m); };

const RAIL = [['none', '選取', 'pick'], ['translate', '移動', 'move'], ['rotate', '旋轉', 'rot'], ['scale', '縮放', 'scale']], TOG = [['multi', '多選'], ['box', '框選', 'ove'], ['snap', '對齊'], ['local', '跟隨'], ['xray', '透視', 'e'], ['co', '同平面', 'e']];
let rlKey = '';
function rail() {
  const on = { multi, box: boxSel, snap, local, xray, co: autoCo }, w = anim ? 'a' : mode === 'obj' ? 'o' : 'e', h = mode === 'sculpt' ? '' : RAIL.map(r => btn(r[0], r[1], r[2], tool === r[0], 0, '')).join(''), g = mode === 'sculpt' ? '' : TOG.filter(t => !t[2] || t[2].includes(w)).map(t => `<button data-c="${t[0]}" aria-pressed="${on[t[0]]}">${t[1]}<u></u></button>`).join('');
  $('rail').hidden = !h; if (h + g !== rlKey) { rlKey = h + g; $('rail').innerHTML = h; $('tog').innerHTML = g; }
}
const TIP = { multi: ['多選：點一下加選，再點取消', '單選'], box: ['框選：拖曳畫出範圍，兩指可轉視角', '拖曳恢復成轉視角'], snap: ['對齊：移動 1 mm、旋轉 15°', '不對齊'], local: ['把手跟著物件或面的方向', '把手固定朝世界方向'], xray: ['透視：可以選到背面', '只選看得到的'], co: ['同平面的三角面會一起選', '三角面逐一選'] };
$('rail').onclick = $('tog').onclick = e => { const c = e.target.closest('button')?.dataset.c; if (!c) return; let v; if (c === 'multi') v = multi = !multi; else if (c === 'box') v = boxSel = !boxSel; else if (c === 'snap') v = snap = !snap; else if (c === 'local') v = local = !local; else if (c === 'xray') v = xray = !xray; else if (c === 'co') v = autoCo = !autoCo; else tool = c; if (TIP[c]) toast(TIP[c][v ? 0 : 1]); refresh(); };

// ---- 視角 ----
let fly = null;
function flyTo(pos, tgt) { const p0 = camera.position.clone(), t0 = orbit.target.clone(), s = performance.now(), D = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : 320; fly = () => { const k = Math.min(1, (performance.now() - s) / D), e = 1 - (1 - k) ** 3; camera.position.lerpVectors(p0, pos, e); orbit.target.lerpVectors(t0, tgt, e); dirty = true; if (k >= 1) fly = null; }; }
function view(k) { const d = Math.max(60, camera.position.distanceTo(orbit.target)), D = { front: [0, .001, 1], right: [1, .001, 0], top: [0, 1, .001], iso: [.46, .5, .76] }[k]; flyTo(new THREE.Vector3(...D).normalize().multiplyScalar(d).add(orbit.target), orbit.target.clone()); }
function focus(dir) { const os = sel.length ? sel.map(obj) : doc.objs.filter(o => o.show); if (!os.length) return; const b = new THREE.Box3(), free = op && stage.clientWidth < 700 ? 1 - $('op').offsetHeight / stage.clientHeight : 1; for (const o of os) { const q = G.bounds(worldMesh(o)); b.expandByPoint(new THREE.Vector3(...q.min)); b.expandByPoint(new THREE.Vector3(...q.max)); } const s = b.getBoundingSphere(new THREE.Sphere()), d = Math.max(20, s.radius / Math.sin(19 * Math.PI / 180) * 1.2 / Math.min(1, camera.aspect * (free === 1 && stage.clientWidth < 700 ? .84 : 1), free)); if (free < 1) { op.dy = $('op').offsetHeight / 2; shift(); } flyTo((dir ? new THREE.Vector3(...dir) : camera.position.clone().sub(orbit.target)).normalize().multiplyScalar(d).add(s.center), s.center); }
$('views').innerHTML = [['front', '前'], ['right', '右'], ['top', '上'], ['iso', '3D']].map(([k, t]) => `<button data-v="${k}" aria-label="${t}視角">${t}</button>`).join('') + `<button data-v="fit" aria-label="對焦選取的物件">${icon('focus')}</button>`;
$('views').onclick = e => { const v = e.target.closest('button')?.dataset.v; if (v) v === 'fit' ? focus() : view(v); };

// ---- 側邊面板 ----
const f1 = x => +(+x).toFixed(2);
function openSide(v) { $('side').hidden = !v; }
function side() {
  if (document.activeElement?.closest?.('#props') && document.activeElement.type === 'number' && !fastDone) return;
  $('list').innerHTML = [...doc.objs].reverse().map(o => `<div class="ob ${sel.includes(o.id) ? 'on' : ''}" data-id="${o.id}"><span style="background:${o.color}"></span><button data-a="pick">${esc(o.name)}</button><button data-a="lock" class="${o.lock ? '' : 'off'}" aria-pressed="${o.lock}" aria-label="鎖定">${icon('lock')}</button><button data-a="show" class="${o.show ? '' : 'off'}" aria-pressed="${o.show}" aria-label="顯示">${icon('eye')}</button></div>`).join('') || '<p class="dim">還沒有物件，按下方「新增」開始。</p>';
  const o = act() && cur(act()); if (!o) { $('props').innerHTML = doc.objs.length ? '<p class="dim">點選物件後，這裡可以改尺寸、位置和顏色。</p>' : ''; return; }
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion(...o.q), 'YXZ'), b = G.bounds(o.mesh).size, row = (k, t, a) => `<div class="nums"><span>${t}</span>${a.map((x, i) => `<input type="number" step="any" inputmode="decimal" id="p-${k}${i}" data-k="${k}" data-i="${i}" value="${f1(x)}" aria-label="${t} ${'XYZ'[i]}">`).join('')}</div>`;
  const tint = mode === 'f' && sub.size ? o.mesh.c[[...sub][0]] || o.color : o.color;
  $('props').innerHTML = `<h2>尺寸與位置</h2><div class="nums"><span></span><b>X 左右</b><b>Y 上下</b><b>Z 前後</b></div>${row('d', '尺寸', b.map((x, i) => Math.abs(x * o.s[i])))}<label class="check"><input type="checkbox" id="p-ratio" ${ratio ? 'checked' : ''}>等比例縮放</label>${row('p', '位置', o.p)}${row('r', '角度', [e.x, e.y, e.z].map(x => x * 180 / Math.PI))}
  <h2>${mode === 'f' && sub.size ? `顏色（選到的 ${sub.size} 個面）` : '顏色'}</h2><div id="sw">${PAL.map(c => `<button data-col="${c}" style="background:${c}" aria-label="${c}" aria-pressed="${c === tint}"></button>`).join('')}</div><label class="check"><input type="color" id="p-col" value="${tint}" style="width:54px;height:40px;padding:2px">自訂顏色</label>
  <h2>材質</h2>${[['metal', '金屬感'], ['rough', '粗糙度'], ['alpha', '不透明']].map(([k, t]) => `<label class="row two"><span>${t}</span><input type="range" id="p-${k}" data-m="${k}" min="${k === 'alpha' ? .1 : 0}" max="1" step=".01" value="${o[k]}"></label>`).join('')}<label class="check"><input type="checkbox" id="p-smooth" ${o.smooth ? 'checked' : ''}>曲面顯示得平滑</label>
  <h2>名稱</h2><label class="row two" style="grid-template-columns:1fr"><input type="text" id="p-name" maxlength="40" value="${esc(o.name)}" aria-label="物件名稱"></label><p class="dim">${o.mesh.v.length} 點・${o.mesh.f.length} 面</p>`; paintAll($('props'));
}
let ratio = true, fastDone = false;
$('list').onclick = e => { const b = e.target.closest('button'), id = +e.target.closest('.ob')?.dataset.id; if (!b || !id) return; if (op) closeOp(true); const o = obj(id), a = b.dataset.a; if (!o) return; if (a === 'pick') { if (mode !== 'obj') { sel = [id]; sub.clear(); } else sel = multi || e.shiftKey || e.ctrlKey ? (sel.includes(id) ? sel.filter(x => x !== id) : [...sel, id]) : [id]; refresh(); } else { upd(id, { [a]: !o[a] }); if (a === 'show' && o.show && mode !== 'obj' && sel.includes(id)) setMode('obj'); commit(); } };
function color(c) { const o = act(); if (mode === 'f' && sub.size) upd(o.id, { mesh: { ...o.mesh, c: o.mesh.c.map((x, i) => sub.has(i) ? c : x) } }); else each(o => upd(o.id, { color: c })); }
$('props').onclick = e => { const c = e.target.dataset.col; if (c) { if (op) closeOp(true); color(c); commit(); } };
$('props').oninput = e => { const t = e.target; if (op) closeOp(true); if (t.dataset.m) each(o => upd(o.id, { [t.dataset.m]: +t.value })); else if (t.id === 'p-col') color(t.value); else return; sync(); };
$('props').onchange = e => {
  const t = e.target, o = act() && cur(act()), k = t.dataset.k; if (!o) return; const N = { p: o.p, q: o.q, s: o.s };
  if (t.id === 'p-ratio') { ratio = t.checked; return; }
  if (t.id === 'p-name') upd(o.id, { name: t.value.trim() || o.name });
  else if (t.id === 'p-smooth') each(o => upd(o.id, { smooth: t.checked }));
  else if (k) {
    const i = +t.dataset.i, x = t.valueAsNumber; if (!Number.isFinite(x)) return refresh();
    if (k === 'p') setPose(o.id, { ...N, p: o.p.map((q, j) => j === i ? x : q) });
    if (k === 'd') { const b = G.bounds(o.mesh).size; if (x <= 0 || !b[i]) return refresh(); const n = x / b[i] * Math.sign(o.s[i]), f = Math.abs(n / o.s[i]); setPose(o.id, { ...N, s: o.s.map((q, j) => j === i ? n : ratio ? q * f : q) }); }
    if (k === 'r') { const a = [0, 1, 2].map(j => $('p-r' + j).valueAsNumber * Math.PI / 180 || 0); setPose(o.id, { ...N, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(...a, 'YXZ')).toArray() }); }
  }
  fastDone = true; commit(); fastDone = false;
};

// ---- 彈出視窗 ----
function card(title, html, on) { $('card').innerHTML = `<header><h2>${title}</h2><button data-x aria-label="關閉">${icon('x')}</button></header>${html}`; $('pop').hidden = false; $('card').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('pop').hidden = true; if (!('x' in b.dataset)) on(b.dataset.k); }; $('card').querySelector('button').focus(); }
$('pop').onclick = e => { if (e.target === $('pop')) $('pop').hidden = true; };
const QUICK = [['img', 'img', '圖片轉 3D', 'org'], ['text', 'text', '立體文字', 'yel'], ['pen', 'pen', '畫輪廓', 'mint'], ['open', 'open', '匯入模型', 'sky']];
const shapeCard = () => card('新增', `<div class="quick">${QUICK.map(([k, i, t, c]) => `<button class="clay" data-k="!${k}" style="--c:var(--${c});--e:var(--${c}2)">${icon(i)}${t}</button>`).join('')}</div><h3>基本形狀</h3><div class="grid">${Object.entries(SHAPES).map(([k, [n]]) => `<button class="clay" data-k="${k}"><img src="./shapes/sh-${k}.webp" alt="" width="46" height="46">${n}</button>`).join('')}</div>`, k => k === '!text' ? addText() : k === '!pen' ? startDraw() : k === '!img' ? $('f-img').click() : k === '!open' ? $('f-model').click() : addShape(k));
const actRow = (k, ic, t, s) => `<button class="clay" data-k="${k}">${icon(ic)}<span>${t}<small>${s}</small></span></button>`;
$('b-file').onclick = () => card('檔案', `<div class="act">${actRow('open', 'open', '開啟或匯入', 'STL、OBJ、GLB，或之前存的專案檔')}${actRow('img', 'img', '圖片轉 3D', '用照片、插畫或標誌產生模型')}${actRow('save', 'save', '儲存專案檔', '保留所有可編輯的資料，換裝置也能接著做')}${actRow('new', 'fresh', '開新的空白專案', '目前的內容可以按「復原」找回')}${actRow('demo', 'box', '放入範例機器人', '會動的，到「動畫」按播放看看')}${shop().paywall ? actRow('pro', 'star', '專業版', shop().ok ? '已購買，感謝支持' : '一次買斷，解鎖全部匯出格式') : ''}${actRow('help', 'help', '操作說明', '手勢、模式和快捷鍵')}</div><p class="dim">${APP ? '編輯內容會自動存在這支手機裡。' : '編輯內容會自動存在這台裝置的瀏覽器裡。'}</p>`, k => { if (k === 'pro') return proCard(); if (op) closeOp(true); if (k === 'open') $('f-model').click(); if (k === 'img') $('f-img').click(); if (k === 'save') out('json'); if (k === 'help') help(); if (k === 'new') { doc = { name: '未命名', len: 4, objs: [] }; sel = []; sub.clear(); mode = 'obj'; commit(); } if (k === 'demo') { demo(); commit(); focus(); } });
$('b-export').onclick = () => { if (op) closeOp(true); if (!doc.objs.some(o => o.show)) return toast('目前沒有可以匯出的物件'); card('匯出', `<div class="act">${actRow('stl', 'box', 'STL', '3D 列印最通用，單色，單位 mm')}${actRow('3mf', 'paint', '3MF' + tag(), '3D 列印，保留顏色')}${actRow('glb', 'sphere', (APP ? 'GLB' : 'GLB（zip）') + tag(), doc.objs.some(moving) ? '含動畫，網頁、遊戲、Blender 都能播' : '網頁、遊戲、Blender，保留顏色和材質')}${actRow('obj', 'pyramid', 'OBJ（zip）' + tag(), '幾乎所有 3D 軟體都能開')}${actRow('video', 'film', '影片 MP4', '用目前視角拍攝動畫')}${actRow('png', 'cam', '畫面截圖', '目前視角的 PNG')}</div><p class="dim">只會匯出沒有隱藏的物件。STL、3MF、OBJ 不含動畫。</p>`, k => k === 'video' ? videoCard() : out(k)); };
function help() { card('操作說明', `<dl><dt>轉視角</dt><dd>單指或滑鼠左鍵拖曳</dd><dt>縮放／平移</dt><dd>兩指，或滾輪／右鍵拖曳</dd><dt>選取</dt><dd>點一下；開「多選」可以加選</dd><dt>挖洞</dt><dd>先選主體，再加選當作刀的物件，按「挖除」</dd><dt>擠出</dt><dd>到「面」模式點一個面，按「擠出」後拉滑桿</dd><dt>動畫</dt><dd>到「動畫」模式選零件，按「揮手」等現成動作；或把時間往後拉、移動物件，會自動記錄中間的動作</dd><dt>雕刻</dt><dd>在模型上拖曳是雕，在空白處拖曳是轉視角</dd></dl><h3>電腦快捷鍵</h3><dl>${[['1–6', '物件、點、線、面、雕刻、動畫'], ['空白鍵', '動畫播放、暫停'], ['K', '記錄關鍵畫面'], ['G R S', '移動、旋轉、縮放'], ['E I B', '擠出、內縮、倒角'], ['A', '全選'], ['F', '對焦'], ['X', '透視'], ['Shift+A', '新增'], ['Shift+點', '加選'], ['Ctrl+D', '複製'], ['Delete', '刪除'], ['Ctrl+Z / Y', '復原、重做'], ['Enter / Esc', '完成、取消']].map(([k, t]) => `<dt><kbd>${k}</kbd></dt><dd>${t}</dd>`).join('')}</dl>`, () => { }); }
$('b-help').onclick = help;
function proCard() {
  const x = shop();
  card('專業版', x.ok ? '<p>你已經買斷專業版，全部功能都可以使用。</p><p class="dim">換手機時用同一個 Google 帳號登入 Play 商店，就會自動恢復。</p>' : `<p>一次付清、永久使用，沒有月費。</p><ul style="padding-left:1.2em;margin:8px 0 14px;display:grid;gap:6px"><li>匯出 3MF：彩色 3D 列印</li><li>匯出 GLB：含動畫，放進網頁、遊戲、Blender</li><li>匯出 OBJ：各種 3D 軟體都能開</li><li>輸出 1080p 影片</li><li>圖片轉 3D 的精細度提高到 180</li></ul><p class="dim">編輯、雕刻、動畫、圖片轉 3D、STL 列印檔和 720p 影片都可以免費使用。</p><p id="pro-msg" class="dim" role="status">${esc(x.msg || '')}</p><button data-k="buy" class="main" style="width:100%">${x.price ? `買斷 ${esc(x.price)}` : '買斷專業版'}</button><button data-k="restore" style="width:100%;margin-top:6px">恢復購買</button>`, k => { if (k === 'buy') APP.buy(); if (k === 'restore') { APP.restore(); toast('正在向 Google Play 查詢…'); } });
}
let tt; function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2600); }
async function out(k) {
  if (['3mf', 'glb', 'obj'].includes(k) && !PRO()) return proCard();
  try { dirty = false; const lines = sel, md = mode; if (k === 'png') { sel = []; mode = 'obj'; tc.detach(); sync(); overlay(); renderer.render(scene, camera); }
    const p = exportFile(k, { doc, worldMesh, triangulate: G.triangulate, canvas, THREE }); if (k === 'png') { await p.ready; sel = lines; mode = md; refresh(); } toast(await p.done ? '已儲存' : '已取消');
  } catch (e) { console.error(e); refresh(); toast(e?.code === 'host_unavailable' ? '這個 App 不能存檔，請用瀏覽器開啟這個頁面' : '匯出失敗，請再試一次'); }
}
async function openFiles(fs) {
  if (op) closeOp(true); toast('讀取中…');
  for (const f of fs) try {
    const r = await importFiles(f); if (r.doc) { if (!validDoc(r.doc)) throw Error('格式不對'); useDoc(r.doc); commit(); focus(); toast('已開啟專案'); continue; }
    const ids = []; for (const x of r.objs) { const o = recenter(newObj(x.name, x.mesh, { color: x.color, metal: x.metal || 0, rough: x.rough ?? .55, alpha: x.alpha ?? 1 })); doc.objs = [...doc.objs, o]; ids.push(o.id); }
    const b = new THREE.Box3(); for (const id of ids) { const q = G.bounds(worldMesh(obj(id))); b.expandByPoint(new THREE.Vector3(...q.min)); b.expandByPoint(new THREE.Vector3(...q.max)); }
    const s = Math.max(...b.getSize(new THREE.Vector3()).toArray()), k = s > 600 || s < 3 ? 100 / s : 1, c = b.getCenter(new THREE.Vector3()); for (const id of ids) { const o = obj(id); upd(id, { p: [(o.p[0] - c.x) * k, (o.p[1] - b.min.y) * k, (o.p[2] - c.z) * k], s: o.s.map(q => q * k) }); }
    sel = ids; mode = 'obj'; sub.clear(); commit(); focus(); toast(k !== 1 ? '已匯入，並縮放到 100 mm 方便編輯' : `已匯入 ${ids.length} 個物件`);
  } catch (e) { console.error(e); toast(`${f.name} 打不開：${e.message || '格式不支援'}`); }
}
$('f-model').onchange = e => { openFiles([...e.target.files]); e.target.value = ''; };
$('f-img').onchange = e => { if (e.target.files[0]) addImage(e.target.files[0]); e.target.value = ''; };
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); const f = [...e.dataTransfer.files]; if (f[0]?.type.startsWith('image/')) addImage(f[0]); else if (f.length) openFiles(f); });

$('b-file').innerHTML = icon('menu'); $('b-undo').innerHTML = icon('undo'); $('b-redo').innerHTML = icon('redo'); $('b-help').innerHTML = icon('help'); $('b-close').innerHTML = icon('x'); $('b-prop').innerHTML = icon('props') + '屬性';
$('b-undo').onclick = () => step(-1); $('b-redo').onclick = () => step(1); $('b-prop').onclick = () => openSide($('side').hidden); $('b-close').onclick = () => openSide(false);
$('name').onchange = e => { doc = { ...doc, name: e.target.value.trim() || '未命名' }; if (op) closeOp(true); commit(); };
addEventListener('keydown', e => {
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox') { if (e.key === 'Enter') { e.target.blur(); if (op) closeOp(true); } return; }
  if (!$('pop').hidden) { if (e.key === 'Escape') $('pop').hidden = true; return; }
  const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), hit = () => e.preventDefault();
  if (c) { if (k === 'z') { hit(); step(e.shiftKey ? 1 : -1); } if (k === 'y') { hit(); step(1); } if (k === 'd') { hit(); if (mode === 'obj') run('dup'); } if (k === 's') { hit(); out('json'); } return; }
  if (k === 'enter' && (op || drawing)) { hit(); return op ? closeOp(true) : endDraw(true); }
  if (k === 'escape') { if (op) closeOp(false); else if (drawing) endDraw(false); else { if (sub.size) sub.clear(); else sel = []; refresh(); } return; }
  if (k === 'a' && e.shiftKey) { hit(); return shapeCard(); }
  const m = { 1: 'obj', 2: 'v', 3: 'e', 4: 'f', 5: 'sculpt', 6: 'anim' }[k]; if (m) return setMode(m);
  if (anim && k === ' ') { hit(); return play(!playing); } if (anim && k === 'k') return ACMD.akey();
  const t = { g: 'translate', r: 'rotate', s: 'scale' }[k]; if (t) { tool = t; return refresh(); }
  if (k === 'delete' || k === 'backspace') { hit(); if (sel.length && (mode === 'obj' || sub.size)) run('del'); }
  if (k === 'f') focus(); if (k === 'x') { xray = !xray; refresh(); }
  if (k === 'a') { if (mode === 'obj') { sel = sel.length ? [] : doc.objs.filter(o => o.show && !o.lock).map(o => o.id); refresh(); } else if (mode !== 'sculpt') CMD.all(); }
  if (k === 'e' && mode === 'f') run('extrude'); if (k === 'i' && mode === 'f') run('inset'); if (k === 'b' && (mode === 'e' || mode === 'obj')) run('bevel');
});

function info(p) {
  const o = act(); let t = '';
  if (p && drag) t = tool === 'translate' ? `X ${f1(p.position.x)}　Y ${f1(p.position.y)}　Z ${f1(p.position.z)} mm` : tool === 'scale' ? `縮放 ${p.scale.toArray().map(x => x.toFixed(2)).join(' × ')}` : '旋轉中';
  else if (sel.length > 1) t = `選了 ${sel.length} 個物件，主體是「${obj(sel[0]).name}」`;
  else if (o && mode === 'obj') { const s = G.bounds(worldMesh(o)).size; t = `${o.name}　${s.map(f1).join(' × ')} mm`; }
  else if (o && mode !== 'sculpt') t = sub.size ? `選了 ${sub.size} ${{ v: '個點', e: '條邊', f: '個面' }[mode]}` : `點一下模型上的${{ v: '點', e: '邊', f: '面' }[mode]}`;
  else if (o) t = '在模型上拖曳來雕刻';
  $('info').textContent = t;
}
// 手機上操作面板會遮住下半部，把畫面往上推
function shift() {
  const w = stage.clientWidth, h = stage.clientHeight, o = act(); if (camera.view?.enabled) camera.clearViewOffset(); if (!op || w >= 700 || !o) return;
  if (op.dy === undefined) { const p = $('op').offsetHeight; op.dy = Math.max(0, Math.min(p / 2, toScreen(G.centroid(o.mesh.v), matOf(o), w, h)[1] - (h - p) / 2 - 30)); }
  if (op.dy) camera.setViewOffset(w, h, 0, op.dy, w, h);
}
function refresh() {
  sel = sel.filter(id => obj(id)); if (mode !== 'obj' && !sel.length) { mode = 'obj'; sub.clear(); }
  for (const b of $('modes').children) b.setAttribute('aria-pressed', b.dataset.m === (anim ? 'anim' : mode));
  $('b-undo').disabled = hi < 1 && !op; $('b-redo').disabled = hi >= hist.length - 1; if (document.activeElement !== $('name')) $('name').value = doc.name;
  if (playing && !anim) playing = false; sync(); overlay(); gizmo(); timeline(); toolbar(); rail(); side(); info(); shift(); dirty = true;
}

// ---- 動畫 ----
const ATB = ['spin 旋轉 rot', 'bounce 彈跳 bounce', 'float 漂浮 float', 'swing 搖擺 swing', 'wave 揮手 wave', 'move 來回 walk', 'pulse 心跳 heart', 'pop 登場 pop', '-', 'aback 回到起點 back 1', 'adel 刪這格 keyx 1', '-', 'aclear 清除動作 del', 'alen 長度 clock'];
const targets = () => sel.length ? [...sel] : doc.objs.filter(o => o.show && !o.lock).map(o => o.id);
const boxOf = ids => { const b = new THREE.Box3(); for (const id of ids) { const q = G.bounds(worldMesh(obj(id))); b.expandByPoint(new THREE.Vector3(...q.min)); b.expandByPoint(new THREE.Vector3(...q.max)); } return b; };
function pivotOf(ids, how) { // 轉軸位置
  const b = boxOf(ids), c = b.getCenter(new THREE.Vector3()).toArray(), lo = b.min.toArray(), hi = b.max.toArray();
  if (how === 'bottom') return [c[0], lo[1], c[2]]; if (how === 'top') return [c[0], hi[1], c[2]]; if (how === 'left') return [lo[0], c[1], c[2]]; if (how === 'right') return [hi[0], c[1], c[2]];
  const rest = doc.objs.filter(o => o.show && !ids.includes(o.id)).map(o => o.id); if (how !== 'auto' || !rest.length) return how === 'auto' ? [c[0], lo[1], c[2]] : c;
  const w = ids.flatMap(id => worldMesh(obj(id)).v), near = []; let best = Infinity, at = c; // 找離其他零件最近的一端
  for (const id of rest) { const q = G.bounds(worldMesh(obj(id))), m = G.mul(G.add(q.min, q.max), .5), size = Math.max(...q.size), D = w.map(p => { const e = p.map((x, i) => Math.max(q.min[i] - x, 0, x - q.max[i])); return G.len(e) + G.len(G.sub(p, m)) * .001; }), i = D.indexOf(Math.min(...D)), score = D[i] - size * .02; if (score < best) { best = score; near.length = 0; const s = D.map((d, j) => [d, j]).sort((x, y) => x[0] - y[0]).slice(0, Math.max(1, Math.ceil(D.length * .12))); at = G.centroid(s.map(x => w[x[1]])); } }
  return at;
}
const AX = { ax: ['軸向', '2', [['0', '前後擺'], ['2', '左右擺'], ['1', '水平轉']]] }, CNT = (n, t = '次數') => [t, n, 1, 20, 1];
const JOINT = { at: ['關節位置', 'auto', [['auto', '自動'], ['top', '上'], ['bottom', '下'], ['left', '左'], ['right', '右']]] };
const PRE = {
  spin: ['旋轉', () => ({ ax: ['軸心', '1', [['1', '直立'], ['0', '左右'], ['2', '前後']]], n: CNT(1, '圈數'), rev: ['反方向', false] }), 'center'],
  bounce: ['彈跳', z => ({ a: ['高度', r2(z * .35), 0, r2(z * 2), .5], n: CNT(3), sq: ['落地壓扁', 25, 0, 60, 1] }), 'bottom'],
  float: ['漂浮', z => ({ a: ['高度', r2(z * .12), 0, r2(z), .5], n: CNT(1) }), 'bottom'],
  swing: ['搖擺', () => ({ a: ['角度', 12, 1, 90, 1], n: CNT(2), ...AX }), 'bottom'],
  wave: ['揮手', () => ({ a: ['角度', 30, -180, 180, 1], n: CNT(4), ...AX, ...JOINT, one: ['只往一邊（像開門）', false] }), 'auto', '繞著關節轉。只選要動的零件，例如手臂；點頭時把頭、眼睛一起選起來。'],
  move: ['來回移動', z => ({ a: ['距離', r2(z * .5), 1, 200, .5], n: CNT(1), ax: ['方向', '0', [['0', '左右'], ['2', '前後'], ['1', '上下']]] }), 'center'],
  pulse: ['心跳', () => ({ a: ['放大 %', 15, 1, 100, 1], n: CNT(4) }), 'center'],
  pop: ['登場', () => ({ d: ['幾秒長大', .8, .1, 5, .1] }), 'bottom', '從小彈出來，只在開頭播放一次。']
};
function preset(k) {
  const [name, par, how, note] = PRE[k]; if (op) closeOp(true); const ids = targets(); if (!ids.length) return toast('先新增一個物件'); const all = !sel.length, b = boxOf(ids).getSize(new THREE.Vector3()), P0 = par(Math.max(b.x, b.y, b.z));
  const old = obj(ids[0]).fx?.find(f => f.k === k); if (old) for (const x in P0) if (old[x] !== undefined) P0[x][1] = typeof P0[x][1] === 'string' ? String(old[x]) : old[x];
  openOp(name + (all ? '（全部物件）' : ids.length > 1 ? `（${ids.length} 個一起）` : ''), P0, P => { const c = pivotOf(ids, P.at || how); for (const id of ids) { const o = obj(id), f = { ...P, k, off: G.sub(c, o.p) }; if (P.ax !== undefined) f.ax = +P.ax; upd(id, { fx: [...(o.fx || []).filter(x => x.k !== k), f] }); } }, note); T = 0; play(true);
}
const ACMD = Object.fromEntries(Object.keys(PRE).map(k => [k, () => preset(k)]));
Object.assign(ACMD, {
  akey() { if (!anim) return; if (op) closeOp(true); if (!sel.length) return toast('先選要記錄的物件'); for (const id of sel) { const o = obj(id); upd(id, { keys: o.keys || [{ t: 0, p: o.p, q: o.q, s: o.s }] }); setPose(id, keyed(obj(id), T)); } play(false); commit(); toast(`已記錄 ${T.toFixed(1)} 秒的畫面`); },
  aback() { if (op) closeOp(true); if (!sel.some(id => obj(id).keys)) return toast('先把時間拉到後面，移動物件做出第一個動作'); for (const id of sel) { const o = obj(id); if (o.keys) { const K = o.keys.filter(k => k.t < doc.len - .02); upd(id, { keys: [...(K.length ? K : o.keys), { ...o.keys[0], t: doc.len }] }); } } commit(); toast('結尾會回到開頭的位置，循環播放不會跳'); },
  adel() { if (op) closeOp(true); let n = 0; for (const id of sel) { const o = obj(id), K = o.keys?.filter(k => Math.abs(k.t - T) > .06); if (K && K.length < o.keys.length) { n++; upd(id, { keys: K.length ? K : undefined }); } } n ? commit() : toast('這個時間點沒有關鍵畫面，先點時間軸上的菱形'); },
  aclear() { if (op) closeOp(true); const ids = targets().filter(id => obj(id).fx || obj(id).keys); if (!ids.length) return toast('沒有可以清除的動作'); for (const id of ids) upd(id, { fx: undefined, keys: undefined }); play(false); commit(); toast(sel.length ? '已清除選取物件的動作' : '已清除全部動作'); },
  alen() { openOp('動畫長度', { n: ['秒數', doc.len, 1, 30, .5], fit: ['關鍵畫面跟著縮放', true] }, P => { const k = P.n / doc.len; if (P.fit) doc.objs = doc.objs.map(o => o.keys ? { ...o, keys: o.keys.map(x => ({ ...x, t: x.t * k })) } : o); doc.len = Math.max(.5, Math.min(30, P.n)); T = Math.min(T, doc.len); }); },
  avideo() { videoCard(); }
});
function play(v) { playing = v; lastT = performance.now(); $('b-play').innerHTML = icon(v ? 'pause' : 'play'); $('b-play').setAttribute('aria-label', v ? '暫停' : '播放'); gizmo(); if (!v) refresh(); dirty = true; }
function showTime() { $('t-in').value = T; paint($('t-in')); $('t-now').textContent = `${T.toFixed(1)} / ${doc.len} 秒`; }
let tkKey = '';
function timeline() {
  $('time').hidden = $('acts').hidden = !anim; document.body.classList.toggle('anim', anim); if (!anim) return; $('t-in').max = doc.len; showTime(); $('b-play').innerHTML = icon(playing ? 'pause' : 'play');
  const ts = [...new Set((sel.length ? sel.map(obj) : doc.objs).flatMap(o => (o.keys || []).map(k => +k.t.toFixed(2))))], h = ts.map(t => `<button data-t="${t}" style="left:${t / doc.len * 100}%" aria-label="跳到 ${t} 秒"></button>`).join(''); if (h !== tkKey) $('t-keys').innerHTML = tkKey = h;
}
$('b-play').onclick = () => play(!playing);
$('acts').innerHTML = btn('akey', '記錄畫面', 'key') + btn('avideo', '輸出影片', 'film'); $('acts').onclick = e => { const c = e.target.closest('button')?.dataset.c; if (c) ACMD[c](); };
$('t-in').oninput = e => { if (playing) play(false); T = +e.target.value; applyPose(); showTime(); gizmo(); }; $('t-in').onchange = () => refresh();
$('t-keys').onclick = e => { const t = e.target.dataset.t; if (t !== undefined) { if (playing) play(false); T = +t; refresh(); } };
function videoCard() {
  if (op) closeOp(true); if (!doc.objs.some(o => o.show)) return toast('目前沒有可以輸出的物件');
  const pick = (id, t, os) => `<label class="row two"><span>${t}</span><select id="${id}">${os.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></label>`;
  card('輸出影片', `${pick('v-size', '尺寸', [['720x720', '正方形 720×720'], ['720x1280', '直式 720×1280（限動、短影音）'], ['1280x720', '橫式 1280×720'], ['1080x1080', '正方形 1080×1080' + tag()], ['1080x1920', '直式 1080×1920' + tag()], ['1920x1080', '橫式 1920×1080' + tag()]])}${pick('v-rep', '播放次數', [1, 2, 3, 5].map(n => [n, `${n} 次（${+(n * doc.len).toFixed(1)} 秒）`]))}${pick('v-bg', '背景', [['mat', '保留工作桌'], ['#ffffff', '白色'], ['#111111', '黑色'], ['#00ff00', '綠幕（剪片去背用）']])}<label class="check"><input type="checkbox" id="v-orb">鏡頭環繞一圈</label><p class="dim">用目前的視角拍攝，沒有聲音。輸出時請讓畫面保持開著。</p><button data-k="go" class="main" style="width:100%">開始輸出</button>`, () => $('v-size').value.includes('1080') && !PRO() ? proCard() : makeVideo({ size: $('v-size').value.split('x').map(Number), rep: +$('v-rep').value, bg: $('v-bg').value, orb: $('v-orb').checked }));
}
async function makeVideo({ size, rep, bg, orb }) {
  const ctl = new AbortController(), keep = { sel, anim, T, fov: camera.fov, pos: camera.position.clone(), quat: camera.quaternion.clone(), pr: renderer.getPixelRatio(), bg: scene.background }; let r;
  playing = false; fly = null; sel = []; tc.detach(); anim = true; sync(); overlay(); busy = true;
  card('正在輸出影片', '<p id="v-st" role="status">準備中…</p><progress id="v-pg" max="1" value="0" style="width:100%;accent-color:var(--hot)"></progress><p></p><button data-k="stop" class="clay">停止</button>', () => { }); const c0 = $('card').onclick; $('card').onclick = e => { if (e.target.closest('button')) ctl.abort(); c0(e); };
  try {
    const half = Math.tan(camera.fov * Math.PI / 360) * Math.min(1, camera.aspect), a = size[0] / size[1]; camera.clearViewOffset(); renderer.setPixelRatio(1); renderer.setSize(...size, false); camera.aspect = a; camera.fov = Math.atan(half / Math.min(1, a)) * 360 / Math.PI; camera.updateProjectionMatrix();
    if (bg !== 'mat') { mat.visible = false; scene.background = new THREE.Color(bg); }
    const total = doc.len * rep, off = keep.pos.clone().sub(orbit.target);
    r = await video({ canvas, seconds: total, signal: ctl.signal, onProgress: p => { if ($('v-pg')) { $('v-pg').value = p; $('v-st').textContent = `已完成 ${Math.round(p * 100)}%`; } }, draw: t => { T = t % doc.len; applyPose(); if (orb) { camera.position.copy(off).applyAxisAngle(new THREE.Vector3(0, 1, 0), t / total * Math.PI * 2).add(orbit.target); camera.lookAt(orbit.target); } renderer.render(scene, camera); } });
  } catch (e) { if (e?.code !== 'cancelled') { console.error(e); toast(e?.code === 'no_video' ? '這個瀏覽器不能輸出影片，請改用 Chrome' : '影片輸出失敗，請換較小的尺寸再試'); } }
  mat.visible = true; scene.background = keep.bg; renderer.setPixelRatio(keep.pr); camera.position.copy(keep.pos); camera.quaternion.copy(keep.quat); camera.fov = keep.fov; busy = false; sel = keep.sel; anim = keep.anim; T = keep.T;
  const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); refresh(); if (!r) { if ($('v-st')) $('pop').hidden = true; return; }
  const u = URL.createObjectURL(r.blob); card('影片完成', `<video src="${u}" controls loop autoplay muted playsinline style="width:100%;max-height:52vh;border-radius:10px;background:#000"></video><p class="dim">${r.ext.toUpperCase()}，${(r.blob.size / 1048576).toFixed(1)} MB</p><button data-k="save" class="main" style="width:100%">儲存影片</button>`, async () => { try { const { save } = await import('./io.js'); toast(await save(doc.name, r.ext, r.blob) ? '已儲存' : '已取消'); } catch (e) { console.error(e); toast('這裡不能存檔，請用瀏覽器開啟這個頁面'); } }); lastVideo = r;
}
let lastVideo = null;

// ---- 範例 ----
function demo() {
  const P = G.prims, bv = (m, w, n = 2) => { let r = { m, edges: G.sharpEdges(m) }, q = w; for (let i = 0; i < n; i++) { r = G.bevel(r.m, r.edges, q); q *= .3; } return r.m; }, rz = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2).toArray(), A = [];
  const a = (n, m, p, color, x) => { const o = newObj(n, m, { p, color, ...x }); A.push(o); return o; };
  a('左腳', bv(P.box({ w: 11, h: 9, d: 17 }), 2.4), [-9, 0, 1], '#2b3331'); a('右腳', bv(P.box({ w: 11, h: 9, d: 17 }), 2.4), [9, 0, 1], '#2b3331');
  const body = a('身體', bv(P.box({ w: 34, h: 30, d: 24 }), 4.5), [0, 9, 0], '#ff6a3d', { rough: .4 });
  a('左手', P.capsule({ r: 4.2, h: 24, n: 20 }), [-22, 13, 0], '#f2f0ea', { q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -.18).toArray() }); a('右手', P.capsule({ r: 4.2, h: 24, n: 20 }), [21.500, 30, 0], '#f2f0ea', { q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -.75).toArray() });
  a('脖子', P.cylinder({ r: 6, h: 5, n: 24 }), [0, 38, 0], '#9aa5a1', { metal: .7, rough: .35 }); a('頭', bv(P.box({ w: 40, h: 26, d: 26 }), 6), [0, 42, 0], '#f2f0ea', { rough: .35 });
  a('臉', bv(P.box({ w: 30, h: 15, d: 3 }), 1.200, 1), [0, 47, 12.500], '#1f3a35', { rough: .15 }); for (const x of [-7, 7]) a(x < 0 ? '左眼' : '右眼', P.cylinder({ r: 2.800, h: 1.400, n: 24 }), [x, 55, 15], '#ffc53d', { q: rz });
  a('按鈕', G.prims.heart({ s: 9, h: 2 }), [0, 25, 11.500], '#ffc53d', { q: rz }); a('天線', P.cylinder({ r: 1.200, h: 10, n: 16 }), [0, 67, 0], '#9aa5a1', { metal: .7, rough: .35 }); a('燈泡', P.sphere({ r: 3.800, n: 24 }), [0, 75, 0], '#ff6a3d', { rough: .25 });
  doc.objs = [...doc.objs, ...A]; const id = n => A.filter(o => n.includes(o.name)).map(o => o.id), fx = (ns, f, how) => { const I = id(ns), c = pivotOf(I, how); for (const i of I) { const o = obj(i); upd(i, { fx: [...(o.fx || []), { ...f, off: G.sub(c, o.p) }] }); } };
  fx(['右手'], { k: 'wave', a: 28, n: 4, ax: 2 }, 'auto'); fx(['頭', '臉', '左眼', '右眼', '天線', '燈泡'], { k: 'swing', a: 5, n: 2, ax: 2 }, 'bottom'); fx(['按鈕'], { k: 'pulse', a: 25, n: 4 }, 'center'); sel = [body.id]; mode = 'obj'; sub.clear();
}
// Android App：存檔後分享、返回鍵、從別的 App 傳進來的檔案
if (APP) {
  document.documentElement.classList.add('app');
  window.onAppSaved = (id, name) => setTimeout(() => card('已儲存', `<p style="overflow-wrap:anywhere"><b>${esc(name)}</b></p><p class="dim">存在手機的「${esc(APP.where(id))}」。</p><button data-k="share" class="main" style="width:100%">分享到其他 App</button>`, () => APP.share(id)), 60);
  let was = PRO(); window.onShop = () => { const x = shop(); if (x.ok && !was) { $('pop').hidden = true; toast('專業版已解鎖，謝謝你的支持'); refresh(); } else if (!x.ok && $('pro-msg') && !$('pop').hidden) proCard(); else if (x.msg && !x.ok && x.tell) toast(x.msg); was = x.ok; };
  window.onBack = () => { if (!$('pop').hidden) $('pop').hidden = true; else if (op) closeOp(false); else if (drawing) endDraw(false); else if (!$('side').hidden && innerWidth < 900) openSide(false); else if (anim || mode !== 'obj') setMode('obj'); else if (sel.length) { sel = []; refresh(); } else return false; return true; };
  window.onIncoming = async () => { for (const x of JSON.parse(APP.takeIncoming())) try { const b = await (await fetch(x.url)).blob(), f = new File([b], x.name, { type: x.type }); if (/^image\//.test(x.type)) await addImage(f); else await openFiles([f]); } catch (e) { console.error(e); toast('檔案讀取失敗'); } };
}
async function start(d) {
  const s = d?.doc || await loadSaved(); if (validDoc(s)) useDoc(s); else demo();
  sizeRo.observe(stage); commit(); $('load').hidden = true; frame(); if (stage.clientWidth < 600) { sel = []; focus(); fly?.(); refresh(); }
  if (APP) { APP.ready(getComputedStyle($('bar')).backgroundColor); window.onIncoming(); }
}
const hot = window.claude?.hot; hot?.snapshot?.(() => doc.objs.reduce((n, o) => n + o.mesh.f.length, 0) < 20000 ? { doc } : {});
hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
if (location.hash === '#test') window.T = { addImage, addParts, buildParts, makeVideo, pose, play, ACMD, get v() { return lastVideo; }, setT(t) { T = t; refresh(); }, IMG, loadImg, G, CMD, run, setMode, get s() { return { doc, sel, sub, mode, hi, op }; }, set(k, v) { if (k === 'sel') sel = v; if (k === 'sub') sub = new Set(v); refresh(); }, addShape, addText, openFiles, closeOp, step, toScreen, matOf, THREE, view, exportFile, worldMesh, focus, pivot, camera, validDoc };
