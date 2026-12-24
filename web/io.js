// 匯入與匯出。單位一律是 mm；STL 和 3MF 以 Z 軸朝上，GLB 以公尺計。
import * as THREE from 'three';
import * as G from './geom.js';
import { moving, tracks } from './anim.js';

const read = (f, how) => new Promise((r, j) => { const q = new FileReader(); q.onload = () => r(q.result); q.onerror = () => j(Error('讀取失敗')); q[how](f); });
const LIMIT = 200000;

function fromGeometry(geo, M, sample) {
  const p = geo.attributes.position, ix = geo.index, n = ix ? ix.count : p.count, uv = geo.attributes.uv, v = [], f = [], c = [], q = new THREE.Vector3();
  if (n / 3 > LIMIT) throw Error(`面數太多（${Math.round(n / 3)}），上限是 ${LIMIT}`);
  for (let i = 0; i < p.count; i++) v.push(q.fromBufferAttribute(p, i).applyMatrix4(M).toArray());
  const neg = M.determinant() < 0;
  for (let i = 0; i + 2 < n; i += 3) { const t = [0, 1, 2].map(k => ix ? ix.getX(i + k) : i + k); c.push(sample && uv ? sample((uv.getX(t[0]) + uv.getX(t[1]) + uv.getX(t[2])) / 3, (uv.getY(t[0]) + uv.getY(t[1]) + uv.getY(t[2])) / 3) : null); f.push(neg ? t.reverse() : t); }
  const m = G.weld({ v, f, c }); if (!m.f.length) throw Error('檔案裡沒有可用的面'); return m;
}
function sampler(map, tint) { // 貼圖轉成每個面一個顏色
  try {
    const im = map.image, w = Math.min(1024, im.width), h = Math.min(1024, im.height), cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.drawImage(im, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, K = new THREE.Color(), mod = (a, n) => ((a % n) + n) % n;
    return (u, v) => { map.updateMatrix(); const q = new THREE.Vector2(u, v).applyMatrix3(map.matrix), x = Math.floor(mod(q.x, 1) * w), y = Math.floor(mod(map.flipY ? 1 - q.y : q.y, 1) * h), i = (Math.min(y, h - 1) * w + Math.min(x, w - 1)) * 4; K.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace).multiply(tint); return '#' + K.getHexString(); };
  } catch { return null; }
}
function fromScene(root, base) {
  root.updateMatrixWorld(true); const out = []; let total = 0;
  root.traverse(o => {
    if (!o.isMesh || !o.geometry?.attributes.position) return; const g = o.geometry; total += (g.index ? g.index.count : g.attributes.position.count) / 3; if (total > LIMIT) throw Error(`面數太多，上限是 ${LIMIT}`);
    const mats = [].concat(o.material), groups = mats.length > 1 && g.groups.length ? g.groups : [null];
    for (const gr of groups) {
      let geo = g; if (gr) { geo = new THREE.BufferGeometry(); for (const a of ['position', 'uv']) if (g.attributes[a]) geo.setAttribute(a, g.attributes[a]); const ids = []; for (let i = gr.start; i < gr.start + gr.count; i++) ids.push(g.index ? g.index.getX(i) : i); geo.setIndex(ids); }
      const m = mats[gr ? gr.materialIndex : 0] || {}, tint = m.color || new THREE.Color('#cccccc'), s = m.map?.image ? sampler(m.map, tint) : null;
      out.push({ name: (o.name || o.parent?.name || base).slice(0, 40), mesh: fromGeometry(geo, o.matrixWorld, s), color: '#' + tint.getHexString(), metal: m.metalness ?? 0, rough: m.roughness ?? .55, alpha: m.transparent ? Math.max(.1, m.opacity) : 1 });
    }
  });
  if (!out.length) throw Error('檔案裡沒有模型');
  if (out.length > 80) { const c = out[0].color; return [{ ...out[0], name: base, mesh: G.concat(out.map(o => ({ ...o.mesh, c: o.mesh.c.map(x => x || (o.color === c ? null : o.color)) }))) }]; }
  return out;
}
export async function importFiles(file) {
  const ext = file.name.split('.').pop().toLowerCase(), base = file.name.replace(/\.[^.]+$/, '').slice(0, 40), I = new THREE.Matrix4();
  if (ext === 'json') { let d; try { d = JSON.parse(await read(file, 'readAsText')); } catch { throw Error('不是專案檔'); } return { doc: d.doc || d }; }
  if (ext === 'stl') { const { STLLoader } = await import('three/addons/loaders/STLLoader.js'); return { objs: [{ name: base, color: '#9aa5a1', mesh: fromGeometry(new STLLoader().parse(await read(file, 'readAsArrayBuffer')), I.makeRotationX(-Math.PI / 2)) }] }; }
  if (ext === 'obj') { const { OBJLoader } = await import('three/addons/loaders/OBJLoader.js'); return { objs: fromScene(new OBJLoader().parse(await read(file, 'readAsText')), base) }; }
  if (ext === 'glb' || ext === 'gltf') { const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'); const buf = await read(file, 'readAsArrayBuffer'), cib = self.createImageBitmap; let g; try { self.createImageBitmap = undefined; /* 讓貼圖改用 <img> 載入，沙箱才放行 */ g = await new GLTFLoader().parseAsync(buf, ''); } catch (e) { throw Error(/draco|meshopt/i.test(e.message) ? '不支援壓縮過的 GLB' : '檔案不完整，請用單一 GLB 檔'); } finally { self.createImageBitmap = cib; } g.scene.scale.multiplyScalar(1000); return { objs: fromScene(g.scene, base) }; }
  throw Error('只支援 STL、OBJ、GLB 和專案檔');
}

// ---- 匯出 ----
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
export function zip(files) { // 不壓縮的 zip
  const enc = new TextEncoder(), parts = [], dir = []; let off = 0;
  for (const [name, data] of files) {
    const n = enc.encode(name), d = typeof data === 'string' ? enc.encode(data) : new Uint8Array(data), h = new DataView(new ArrayBuffer(30)), e = new DataView(new ArrayBuffer(46)), c = crc(d);
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 0x5c21, true); h.setUint32(14, c, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true);
    e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x800, true); e.setUint16(14, 0x5c21, true); e.setUint32(16, c, true); e.setUint32(20, d.length, true); e.setUint32(24, d.length, true); e.setUint16(28, n.length, true); e.setUint32(42, off, true);
    parts.push(h, n, d); dir.push(e, n); off += 30 + n.length + d.length;
  }
  const size = dir.reduce((s, x) => s + x.byteLength, 0), z = new DataView(new ArrayBuffer(22)); z.setUint32(0, 0x06054b50, true); z.setUint16(8, files.length, true); z.setUint16(10, files.length, true); z.setUint32(12, size, true); z.setUint32(16, off, true);
  return new Blob([...parts, ...dir, z], { type: 'application/zip' });
}
const xml = s => s.replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const triList = m => m.f.flatMap((f, i) => G.triangulate(m.v, f).map(t => [f[t[0]], f[t[1]], f[t[2]], i]));

export const make = {
  stl({ doc, worldMesh }) {
    const ms = doc.objs.filter(o => o.show).map(worldMesh), T = ms.map(triList), n = T.reduce((s, t) => s + t.length, 0), d = new DataView(new ArrayBuffer(84 + n * 50)); d.setUint32(80, n, true); let o = 84;
    ms.forEach((m, k) => { for (const [a, b, c] of T[k]) { const P = [a, b, c].map(i => [m.v[i][0], -m.v[i][2], m.v[i][1]]), N = G.norm(G.cross(G.sub(P[1], P[0]), G.sub(P[2], P[0]))); for (const p of [N, ...P]) for (const x of p) { d.setFloat32(o, x, true); o += 4; } o += 2; } });
    return new Blob([d]);
  },
  '3mf'({ doc, worldMesh }) {
    const pal = new Map(), body = [], items = [];
    doc.objs.filter(o => o.show).forEach((o, k) => { const m = worldMesh(o), id = k + 2, ci = h => { h = h.toLowerCase(); if (!pal.has(h)) pal.set(h, pal.size); return pal.get(h); }, d = ci(o.color); body.push(`<object id="${id}" type="model" name="${xml(o.name)}" pid="1" pindex="${d}"><mesh><vertices>${m.v.map(p => `<vertex x="${p[0].toFixed(5)}" y="${(-p[2]).toFixed(5)}" z="${p[1].toFixed(5)}"/>`).join('')}</vertices><triangles>${triList(m).map(([a, b, c, f]) => `<triangle v1="${a}" v2="${b}" v3="${c}"${m.c[f] ? ` pid="1" p1="${ci(m.c[f])}"` : ''}/>`).join('')}</triangles></mesh></object>`); items.push(`<item objectid="${id}"/>`); });
    const model = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="zh-TW" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><basematerials id="1">${[...pal.keys()].map(h => `<base name="${h}" displaycolor="${h.toUpperCase()}FF"/>`).join('')}</basematerials>${body.join('')}</resources><build>${items.join('')}</build></model>`;
    return zip([['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'], ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'], ['3D/3dmodel.model', model]]);
  },
  obj({ doc, worldMesh }) {
    const mats = new Map(), L = ['mtllib model.mtl']; let o0 = 1; const mt = h => { if (!mats.has(h)) mats.set(h, 'c' + h.slice(1)); return mats.get(h); };
    for (const o of doc.objs.filter(o => o.show)) { const m = worldMesh(o); L.push('o ' + o.name.replace(/\s+/g, '_')); for (const p of m.v) L.push('v ' + p.map(x => x.toFixed(5)).join(' ')); let cur; m.f.forEach((f, i) => { const k = mt(m.c[i] || o.color); if (k !== cur) L.push('usemtl ' + (cur = k)); L.push('f ' + f.map(x => x + o0).join(' ')); }); o0 += m.v.length; }
    return zip([['model.obj', L.join('\n')], ['model.mtl', [...mats].map(([h, n]) => { const c = new THREE.Color(h).getRGB({}, THREE.SRGBColorSpace); return `newmtl ${n}\nKd ${c.r.toFixed(4)} ${c.g.toFixed(4)} ${c.b.toFixed(4)}\n`; }).join('\n')]]);
  },
  async glb({ doc, worldMesh }) {
    const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js'), s = new THREE.Scene(); s.name = doc.name; const live = doc.objs.some(o => o.show && moving(o)), tr = [];
    for (const o of doc.objs.filter(o => o.show)) {
      const m = live ? o.mesh : worldMesh(o), node = live ? new THREE.Group() : s; if (live) { node.name = o.name; node.position.fromArray(o.p).multiplyScalar(.001); node.quaternion.fromArray(o.q); node.scale.fromArray(o.s); s.add(node); if (moving(o)) tr.push(...tracks(o, doc.len, node.uuid)); }
      const { vf } = G.topo(m), N = m.f.map(f => G.faceNormal(m.v, f)), by = new Map();
      m.f.forEach((f, i) => { const h = m.c[i] || o.color; by.has(h) ? by.get(h).push(i) : by.set(h, [i]); });
      for (const [h, fs] of by) { const p = [], n = []; for (const i of fs) for (const t of G.triangulate(m.v, m.f[i])) for (const j of t) { const a = m.f[i][j]; p.push(...G.mul(m.v[a], .001)); let q = N[i]; if (o.smooth) { q = [0, 0, 0]; for (const g of vf[a]) if (G.dot(N[i], N[g]) > .74) q = G.add(q, N[g]); q = G.norm(q); } n.push(...q); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); const e = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: h, metalness: o.metal, roughness: o.rough, opacity: o.alpha, transparent: o.alpha < 1 })); e.name = o.name; node.add(e); }
    }
    const glb = await new GLTFExporter().parseAsync(s, { binary: true, animations: tr.length ? [new THREE.AnimationClip('動畫', doc.len, tr)] : [] }); return APP ? new Blob([glb]) : zip([['model.glb', glb]]);
  },
  json: ({ doc }) => new Blob([JSON.stringify({ app: '3d-editor', v: 1, doc })], { type: 'application/json' }),
  png: ({ canvas }) => new Promise(r => canvas.toBlob(r, 'image/png'))
};
const cleanName = n => n.replace(/[\\/:*?"<>|（）()]/g, ' ').replace(/\s+/g, ' ').trim() || '模型';
const APP = window.AndroidApp; // Android App 裡由原生程式存檔
async function appSave(name, data) {
  const id = APP.begin(name); if (!id) throw { code: 'write' };
  try { for (let i = 0; i < data.size; i += 786432) { const u = await read(data.slice(i, i + 786432), 'readAsDataURL'); if (!APP.chunk(id, u.slice(u.indexOf(',') + 1))) throw { code: 'write' }; await new Promise(r => setTimeout(r)); } }
  catch (e) { APP.abort(id); throw e; }
  if (!APP.finish(id)) throw { code: 'write' }; window.onAppSaved?.(id, name); return true;
}
export async function save(title, ext, data) {
  if (APP) return appSave(cleanName(title) + '.' + ext, data);
  const name = cleanName(title) + '.' + ext, dl = window.claude?.use ? await window.claude.use('downloads') : null;
  if (dl) { try { await dl.save({ filename: name, data }); return true; } catch (e) { if (e.code === 'declined') return false; throw e; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return true;
}
export function exportFile(kind, ctx) {
  const ready = Promise.resolve(make[kind](ctx));
  return { ready, done: ready.then(data => save(ctx.doc.name, { glb: APP ? 'glb' : 'glb.zip', obj: 'obj.zip', json: '專案.json' }[kind] || kind, data)) };
}
