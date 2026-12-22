// Per-city baking: a light volume from every bulb, an occlusion volume from the geometry, one moon shadow map.
import * as THREE from './three.module.min.js';
import { depthMaterial } from './materials.js';
const LO = [-10, -1, -10], SZ = [20, 14, 20];

export function* bakeLight(bulbs, glows, res = [44, 28, 44]) {
  const G = [26, 18, 26], cell = new Map();
  const put = (x, y, z, r, g, b, w) => { const i = Math.min(G[0] - 1, Math.max(0, (x - LO[0]) / SZ[0] * G[0] | 0)), j = Math.min(G[1] - 1, Math.max(0, (y - LO[1]) / SZ[1] * G[1] | 0)), k = Math.min(G[2] - 1, Math.max(0, (z - LO[2]) / SZ[2] * G[2] | 0));
    const id = i + G[0] * (j + G[1] * k); let c = cell.get(id); if (!c) cell.set(id, c = [0, 0, 0, 0, 0, 0, 0]);
    const l = (r + g + b) * w; c[0] += x * l; c[1] += y * l; c[2] += z * l; c[3] += r * w; c[4] += g * w; c[5] += b * w; c[6] += l; };
  for (let i = 0; i < bulbs.n; i++) { const p = i * 3, q = i * 4, m = bulbs.b[q + 1]; if (m > 3.5) continue; const s = bulbs.b[q]; put(bulbs.p[p], bulbs.p[p + 1], bulbs.p[p + 2], bulbs.c[p], bulbs.c[p + 1], bulbs.c[p + 2], s * s * bulbs.b[q + 3] * (m == 1 || m == 3 ? .6 : 1)); }
  for (const g of glows) put(...g);
  const L = [...cell.values()].map(c => [c[0] / c[6], c[1] / c[6], c[2] / c[6], c[3], c[4], c[5]]);
  const [W, H, D] = res, out = new Float32Array(W * H * D * 4); yield;
  let sum = 0, cnt = 0;
  for (let k = 0; k < D; k++) { const z = LO[2] + (k + .5) / D * SZ[2];
    for (let j = 0; j < H; j++) { const y = LO[1] + (j + .5) / H * SZ[1];
      for (let i = 0; i < W; i++) { const x = LO[0] + (i + .5) / W * SZ[0]; let r = 0, g = 0, b = 0;
        for (const l of L) { const a = l[0] - x, e = l[1] - y, f = l[2] - z, d = a * a + e * e + f * f, w = 1 / (d + .22) * (d > 36 ? 36 / d : 1); r += l[3] * w; g += l[4] * w; b += l[5] * w; }
        const o = 4 * (i + W * (j + H * k)); out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 1;
        if (j == 2 && x * x + z * z < 50) { sum += Math.min(6, (r + g + b)); cnt++; } } }
    if (k % 6 == 5) yield; }
  const t = new THREE.Data3DTexture(new Uint16Array(out.length), W, H, D), hf = THREE.DataUtils.toHalfFloat, n = 1 / Math.max(1e-6, sum / cnt);
  for (let i = 0; i < out.length; i++) t.image.data[i] = hf(Math.min(60, i % 4 == 3 ? 1 : out[i] * n));
  t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

export function* bakeAO(geo, res = [96, 66, 96]) {
  const [W, H, D] = res, o = new Float32Array(W * H * D), P = geo.p, I = geo.i, s = [W / SZ[0], H / SZ[1], D / SZ[2]], N = I.length;
  for (let t = 0; t < N; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const n = Math.min(24, 1 + Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz)) * 5));
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { const u = (i + .33) / n, v = (j + .33) / n; const x = (P[a] + ux * u + vx * v - LO[0]) * s[0] | 0, y = (P[a + 1] + uy * u + vy * v - LO[1]) * s[1] | 0, z = (P[a + 2] + uz * u + vz * v - LO[2]) * s[2] | 0;
      if (x > 0 && y >= 0 && z > 0 && x < W && y < H && z < D) o[x + W * (y + H * z)] = 1; }
    if (t % 90000 == 0) yield; }
  const tmp = new Float32Array(o.length), st = [1, W, W * H], dim = [W, H, D]; let a = o, b = tmp;
  for (let pass = 0; pass < 2; pass++) for (let ax = 0; ax < 3; ax++) { const S = st[ax], n = dim[ax], o1 = (ax + 1) % 3, o2 = (ax + 2) % 3;
    for (let q = 0; q < dim[o2]; q++) for (let p = 0; p < dim[o1]; p++) { const base = p * st[o1] + q * st[o2]; let r = a[base] * 3 + a[base + S] + a[base + 2 * S];
      for (let i = 0; i < n; i++) { b[base + i * S] = r / 5; r += a[base + Math.min(n - 1, i + 3) * S] - a[base + Math.max(0, i - 2) * S]; } }
    [a, b] = [b, a]; if (ax == 1) yield; }
  const d = new Uint8Array(a.length); for (let i = 0; i < d.length; i++) d[i] = Math.min(255, Math.max(0, a[i] * 1.7 * 255));
  const t = new THREE.Data3DTexture(d, W, H, D); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

const DIR = new THREE.Vector3(-.5121, .7682, .3841), view = (r, x, y, z) => { const c = new THREE.OrthographicCamera(-r, r, r, -r, 1, 50); c.position.copy(DIR).multiplyScalar(24).add(new THREE.Vector3(x, y, z)); c.lookAt(x, y, z); c.updateMatrixWorld(); return c; }, whole = view(10.5, 0, 3, 0);
export function bakeShadow(renderer, geometry, U, port) {
  const s = new THREE.Scene(), m = new THREE.Mesh(geometry, depthMaterial); m.frustumCulled = false; s.add(m); const out = [];
  const shot = (cam, N, tex, mat) => { const depth = new THREE.DepthTexture(N, N, THREE.UnsignedIntType), rt = new THREE.WebGLRenderTarget(N, N, { depthTexture: depth, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(s, cam); tex.value = depth; mat.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); out.push(rt); };
  shot(whole, 1024, U.uSh, U.uShM); if (port) { const q = port.pos, a = port.ry; shot(view(1.9, q[0] + Math.sin(a) * 1.1, q[1] + .3, q[2] + Math.cos(a) * 1.1), 1024, U.uSh2, U.uShM2); U.uClose.value = 1; }
  renderer.setRenderTarget(null); return { dispose() { for (const r of out) { r.depthTexture.dispose(); r.dispose(); } } };
}
