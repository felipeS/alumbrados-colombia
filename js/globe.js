// Turns a finished City into something three.js can draw: meshes, bulbs, sky, glass and the turned stand.
import * as THREE from './three.module.min.js';
import { cityMaterial, cityUniforms, bulbMaterial, waterMaterial, skyMaterial, glassMaterial, CRAFTS } from './materials.js';
import { bakeLight, bakeAO, bakeShadow } from './bake.js';
import { Room, floorP, wallP } from './room.js';
import './host.js';
import './fine.js';
import './fine-room.js';
import './fine-props.js';
import './fine-cities.js';
import { City, C, clamp } from './kit.js';
export const S = .075, FOOT = 5.7, MID = 3.3, RG = 9.54;

function plaque(name, ink, bg) {
  const c = document.createElement('canvas'); c.width = 1536; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, 1536, 256); x.strokeStyle = ink; x.lineWidth = 5; x.strokeRect(22, 22, 1492, 212); x.lineWidth = 2; x.strokeRect(36, 36, 1464, 184);
  let s = 158; do x.font = `${s -= 4}px Shrikhand, Georgia, serif`; while (x.measureText(name).width > 1300); x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, 768, 138);
  for (const k of [92, 1444]) { x.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? 11 : 27; x.lineTo(k + Math.cos(a) * r, 128 + Math.sin(a) * r); } x.fill(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
function groundGeo(H, rim) {
  const R = 74, A = 180, p = [], n = [], uv = [], I = [], e = .04;
  for (let i = 0; i <= R + 1; i++) for (let j = 0; j <= A; j++) { const r = i > R ? RG + .02 : RG * Math.pow(i / R, .92), a = j / A * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, y = i > R ? -.05 : H(x, z);
    p.push(x, y, z); uv.push(x / 19.2 + .5, .5 - z / 19.2); const dx = (H(x + e, z) - H(x - e, z)) / (2 * e), dz = (H(x, z + e) - H(x, z - e)) / (2 * e), l = 1 / Math.hypot(dx, 1, dz); n.push(-dx * l, l, -dz * l);
    if (i <= R && j < A) { const a = i * (A + 1) + j, b = a + A + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } }
  return { p, n, uv, i: I };
}
// Model data from the kit arrives packed; anything given as plain numbers is packed the same way here.
const by = v => Math.max(0, Math.min(255, Math.round(v * 255))), pk = [(v, q) => by(Math.sqrt(v[q % 3])), (v, q) => by(v[q] * [1, 1, .25, .125][q])];
const geo = (p, n, c, s, i, uv) => { const g = new THREE.BufferGeometry(), k = p.length / 3, A = THREE.BufferAttribute; g.setAttribute('position', new A(p instanceof Float32Array ? p : new Float32Array(p), 3)); g.setAttribute('normal', n instanceof Int8Array ? new A(n, 4, true) : new A(new Float32Array(n), 3));
  const fill = (v, w) => { if (v instanceof Uint8Array) return v; const o = new Uint8Array(k * 4); for (let q = 0; q < 4; q++) { const x = w ? pk[1](v, q) : pk[0](v, q); for (let j = q; j < o.length; j += 4) o[j] = x; } return o; };
  g.setAttribute('color', new A(fill(c, 0), 4, true)); g.setAttribute('surf', new A(fill(s, 1), 4, true)); if (uv) g.setAttribute('uv', new A(new Float32Array(uv), 2)); g.setIndex(new A(i instanceof Uint32Array ? i : new Uint32Array(i), 1)); return g; };

// The triangles, in the order [only far away | always | only close up], so that either version is one run of the same buffer.
const layers = c => { const a = c.idFar.out, b = c.idx.out, d = c.idNear.out, all = new Uint32Array(a.length + b.length + d.length); all.set(a); all.set(b, a.length); all.set(d, a.length + b.length); const light = a.length + b.length, near = b.length + d.length;
  const skip = a.length; return { all, near, light, far: all.subarray(0, light), show: (g, k) => k ? g.setDrawRange(skip, near) : g.setDrawRange(0, light), solid(c) { const o = new Uint32Array(b.length - c.solid + d.length - c.solidNear); o.set(b.subarray(c.solid)); o.set(d.subarray(c.solidNear), b.length - c.solid); return o; } }; };
// once the graphics card has the model, the page's own copy can go
const keep = g => { g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3, 0), 14); for (const a of [...Object.values(g.attributes), g.index]) a.onUpload(function () { this.array = new this.array.constructor(0); }); };

// A generator: each yield is a place where the page can draw a frame.
export function* buildGlobe(def, index, renderer, shared, texSize = 1536) {
  const c = new City(index + 1), craft = CRAFTS.indexOf(def.craft), U = cityUniforms(); c.def = def;
  def.build(c); yield;
  // stand
  const [b1, b2, ink] = def.base, st = c.craftK; c.craftK = 1;
  c.lathe(0, 0, 0, [[8.86, -1.45], [9.12, -1.5], [9.30, -1.78], [9.22, -2.12], [9.04, -2.26]], b2, { s: 96, r: .4 });
  c.lathe(0, 0, 0, [[9.04, -2.26], [9.24, -2.5], [9.52, -2.95], [9.6, -3.3], [9.6, -4.5]], b1, { s: 96, r: .5 });
  c.lathe(0, 0, 0, [[9.6, -4.5], [9.92, -4.6], [10.15, -4.92], [10.15, -5.35], [9.95, -5.7], [0, -5.7]], b2, { s: 96, r: .4 }); c.craftK = st;
  for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2; c.b(Math.cos(a) * 9.36, -1.80, Math.sin(a) * 9.36, def.collar[i % def.collar.length], .075, 1, i / 16, .8); }
  c.add({ ...bowl() }, null, def.soil, { r: .9 }); yield;
  const parts = layers(c), g = geo(c.pos.out, c.nor.out, c.col.out, c.srf.out, parts.all), gg = groundGeo(c.H), G = geo(gg.p, gg.n, [1, 1, 1], [.75, 0, 0, (def.gk ?? .8) + 2 * (def.gf || 0)], gg.i, gg.uv);
  yield;
  // painted ground
  const cv = document.createElement('canvas'); cv.width = cv.height = texSize; const x = cv.getContext('2d'); x.setTransform(texSize / 19.2, 0, 0, texSize / 19.2, texSize / 2, texSize / 2); c.paint(x); const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; yield;
  U.uL.value = yield* bakeLight({ n: c.bp.n / 3, p: c.bp.a, c: c.bc.a, b: c.bb.a }, c.glows); U.uO.value = yield* bakeAO({ p: c.pos.a, i: parts.far }); yield;
  U.uGain.value = def.light ?? .5; U.uFl.value = def.flicker ?? 0; if (c.water) U.uW.value.set(...c.water.rect);
  const group = new THREE.Group(), add = (geo, mat, o = 0) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = o; group.add(m); return m; };
  keep(g); const rt = bakeShadow(renderer, g, U, c.port), show = parts.show;  add(g, cityMaterial(craft, U)); add(G, cityMaterial(craft, U, { tex, ground: true }));
  const pg = plaqueGeo(); add(geo(pg.p, pg.n, [1, 1, 1], [.34, .25, .0, 0], pg.i, pg.uv), cityMaterial(craft, U, { tex: plaque(def.plate || def.name, ink, def.plateBg || '#1b1210') }));
  if (c.water) { const w = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), [a, b, d, e] = c.water.rect; const q = [Math.max(a, -9.7), Math.min(b, 9.7), Math.max(d, -9.7), Math.min(e, 9.7)]; w.scale(q[1] - q[0], 1, q[3] - q[2]).translate((q[0] + q[1]) / 2, c.water.y, (q[2] + q[3]) / 2); add(w, waterMaterial(U, c.water.tint)); }
  const sky = add(new THREE.SphereGeometry(9.985, 48, 32).translate(0, 3, 0), skyMaterial(...def.sky), 1), glass = add(new THREE.SphereGeometry(10, 72, 48).translate(0, 3, 0), glassMaterial(), 5); glass.material.uniforms.uIn.value.setRGB(...C(def.rim || '#3355aa'));
  yield;
  const B = bulbCloud(c, def, shared, U); if (c.water) { B.rf = new THREE.Points(B.pt.geometry.clone(), bulbMaterial(shared, B.own, true)); B.rf.frustumCulled = false; B.bulbs.add(B.rf); }
  for (const o of [group, B.bulbs]) o.matrixAutoUpdate = false;
  return { def, group, ...B, U, sky, glass, show: k => show(g, k), tris: parts.near / 3 + G.index.count / 3, light: parts.light / 3, port: new THREE.Matrix4().makeRotationY(c.port.ry).setPosition(...c.port.pos).multiply(new THREE.Matrix4().makeScale(c.port.s, c.port.s, c.port.s)), turn: c.port.ry, scale: c.port.s, people: c.people, dispose() { for (const o of [group, B.bulbs]) o.traverse(m => { m.geometry?.dispose(); m.material?.dispose(); }); U.uL.value.dispose(); U.uO.value.dispose(); tex.dispose(); rt.dispose(); } };
}
// bulbs, shuffled so any prefix of the buffer is an even sample
function bulbCloud(c, def, shared, U, uCh) {
  const n = c.bp.n / 3, ord = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(c.r() * (i + 1)), t = ord[i]; ord[i] = ord[j]; ord[j] = t; }
  const P = new Float32Array(n * 3), K = new Float32Array(n * 3), B = new Float32Array(n * 4); ord.forEach((s, i) => { for (let k = 0; k < 3; k++) { P[i * 3 + k] = c.bp.a[s * 3 + k]; K[i * 3 + k] = c.bc.a[s * 3 + k]; } for (let k = 0; k < 4; k++) B[i * 4 + k] = c.bb.a[s * 4 + k]; });
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(P, 3)); bg.setAttribute('color', new THREE.BufferAttribute(K, 3)); bg.setAttribute('aB', new THREE.BufferAttribute(B, 4));
  const own = { uPx: { value: 1 }, uGain: { value: def.bulb ?? 5 }, uNear: { value: 0 }, uChOp: { value: 0 }, uScale: { value: 1 }, uCam: { value: new THREE.Vector3() }, uCh: { value: new THREE.Vector4(...(uCh || [0, -99, 0, .01])) }, uW: U.uW, uWy: { value: c.water ? c.water.y : 0 } };
  const bulbs = new THREE.Group(), pt = new THREE.Points(bg, bulbMaterial(shared, own, false)); pt.frustumCulled = false; bulbs.add(pt); return { bulbs, pt, rf: null, n, own };
}
function floorGeo() { const p = [], n = [], uv = [], I = [], N = 16; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const x = -8 + i / N * 16, z = -8 + j / N * 16.4; p.push(x, 0, z); n.push(0, 1, 0); uv.push(x / 19.2 + .5, .5 - z / 19.2); if (i < N && j < N) { const a = i * (N + 1) + j, b = a + N + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } } return { p, n, uv, i: I }; }

// The room inside the city's house, with the next city's globe set down in it.
export function* buildRoom(def, index, renderer, shared, texSize = 1536) {
  const R = def.room, c = new Room(index + 101), craft = CRAFTS.indexOf(R.craft || def.craft), U = cityUniforms(); c.def = def; c.craftK = R.ck ?? .7; c.shell(R); R.build(c); yield;
  const parts = layers(c), g = geo(c.pos.out, c.nor.out, c.col.out, c.srf.out, parts.all), fg = floorGeo(), G = geo(fg.p, fg.n, [1, 1, 1], [R.fr ?? .5, 0, 0, R.fk ?? .3], fg.i, fg.uv), wg = geo(c.walls.p, c.walls.n, [1, 1, 1], [.92, 0, 0, R.wk ?? .4], c.walls.i, c.walls.uv);
  yield;
  const paint = (w, h, sx, sy, f) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; f(cv.getContext('2d'), sx, sy); const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; return t; };
  const ft = paint(texSize, texSize, 0, 0, x => { x.setTransform(texSize / 19.2, 0, 0, texSize / 19.2, texSize / 2, texSize / 2); R.floor(x, c); }), ww = texSize * 2, wt = paint(ww, Math.round(ww / 4.8), 0, 0, x => { const s = ww / 48; for (let k = 0; k < 3; k++) { x.save(); x.setTransform(s, 0, 0, -s, (8 + 16 * k) * s, 10 * s); x.beginPath(); x.rect(-8, 0, 16, 10); x.clip(); (R.walls?.[k] || R.paint || wallP.plain(R.wall))(x); x.restore(); } }); yield;
  U.uL.value = yield* bakeLight({ n: c.bp.n / 3, p: c.bp.a, c: c.bc.a, b: c.bb.a }, c.glows); U.uO.value = yield* bakeAO({ p: c.pos.a, i: parts.far }); yield;
  U.uFl.value = R.flicker ?? 0; U.uMoC.value.setRGB(...(R.key || [.62, .42, .24])); U.uAm0.value.setRGB(...(R.amb?.[0] || [.085, .058, .044])); U.uAm1.value.setRGB(...(R.amb?.[1] || [.150, .112, .094]));
  const group = new THREE.Group(), add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; group.add(m); return m; };
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', g.getAttribute('position')); sg.setIndex(new THREE.BufferAttribute(parts.solid(c), 1)); const rt = bakeShadow(renderer, sg, U); sg.dispose(); keep(g); const show = parts.show;
  add(g, cityMaterial(craft, U)); add(G, cityMaterial(craft, U, { tex: ft, ground: true })); add(wg, cityMaterial(craft, U, { tex: wt })); yield;
  const k = c.kid, B = bulbCloud(c, R, shared, U, [k[0], k[1] + (FOOT + 3) * S, k[2], 10 * S]); for (const o of [group, B.bulbs]) o.matrixAutoUpdate = false;
  return { def: R, room: true, group, ...B, U, show: k => show(g, k), tris: parts.near / 3, light: parts.light / 3, kid: new THREE.Vector3(k[0], k[1] + FOOT * S, k[2]), kry: c.kry || 0, dispose() { for (const o of [group, B.bulbs]) o.traverse(m => { m.geometry?.dispose(); m.material?.dispose(); }); U.uL.value.dispose(); U.uO.value.dispose(); ft.dispose(); wt.dispose(); rt.dispose(); } };
}
let _bowl; const bowl = () => _bowl || (_bowl = (() => { const p = [], n = [], I = [], A = 96, K = 8; for (let i = 0; i <= K; i++) for (let j = 0; j <= A; j++) { const y = -1.9 * i / K, r = Math.sqrt(9.93 * 9.93 - (y - 3) ** 2), a = j / A * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; p.push(x, y, z); n.push(x / 9.93, (y - 3) / 9.93, z / 9.93); if (i < K && j < A) { const a = i * (A + 1) + j, b = a + A + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } } return { p, n, i: I }; })());
let _pl; const plaqueGeo = () => _pl || (_pl = (() => { const p = [], n = [], uv = [], I = [], K = 40, w = .52; for (let i = 0; i <= K; i++) for (let j = 0; j < 2; j++) { const a = (i / K * 2 - 1) * w, r = 9.68; p.push(Math.sin(a) * r, -4.42 + j * 1.36, Math.cos(a) * r); n.push(Math.sin(a), 0, Math.cos(a)); uv.push(i / K, j); if (i < K && !j) { const q = i * 2; I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } } return { p, n, uv, i: I }; })());
