// The endless zoom. One number, t, drives everything: whole numbers hold a globe at arm's length, then the way in
// crosses the city, goes through a door or window at about .62, and ends at the next globe on a table indoors.
import * as THREE from './three.module.min.js';
import { Post } from './post.js';
import { buildGlobe, buildRoom, S, MID } from './globe.js';
import { CITIES } from './cities.js';
import { clamp, lerp, smooth, DETAIL } from './kit.js';

const N = CITIES.length, $ = id => document.getElementById(id), mod = (a, n) => ((a % n) + n) % n;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, coarse = matchMedia('(pointer: coarse)').matches;
if (coarse) { DETAIL.near = .5; DETAIL.room = 2; } // lighter models on phones and tablets
const canvas = $('view'); let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); } catch (e) { $('boot').classList.add('fail'); $('bootline').textContent = 'This page needs WebGL 2. Turn on hardware acceleration, or open it in a current Chrome, Safari, Edge or Firefox.'; throw e; }
canvas.addEventListener('webglcontextrestored', () => location.reload());
renderer.autoClear = false; renderer.info.autoReset = false; renderer.toneMapping = THREE.NoToneMapping;
const post = new Post(renderer), cam = new THREE.PerspectiveCamera(30, 1, .1, 400), scene = new THREE.Scene(), bulbScene = new THREE.Scene();
scene.matrixWorldAutoUpdate = bulbScene.matrixWorldAutoUpdate = true;
const shared = { uDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uT: { value: 0 }, uFoc: { value: 1 }, uRange: { value: 1 }, uAp: { value: 1 }, uMaxC: { value: 1 }, uZn: { value: 1 }, uZf: { value: 1 }, uCalm: { value: still ? .15 : 1 } };

// ---- quality: starts high, steps down only if frames run long ----
// near: how much of the picture's height a globe must fill before its close-up version is drawn
const TIERS = [{ dpr: 2, ms: 4, taps: 40, bulbs: 1, near: .16, ao: 14 }, { dpr: 1.5, ms: 4, taps: 32, bulbs: 1, near: .18, ao: 12 }, { dpr: 1.15, ms: 4, taps: 24, bulbs: .8, near: .22, ao: 8 }, { dpr: 1, ms: 2, taps: 14, bulbs: .6, near: .5, ao: 0 }, { dpr: .75, ms: 0, taps: 0, bulbs: .45, near: 1.2, ao: 0 }];
let tier = coarse ? 2 : 0, w = 1, h = 1, pinned = false;
function resize() {
  const q = TIERS[tier], cw = canvas.clientWidth || 1, ch = canvas.clientHeight || 1, r = Math.min(q.dpr, devicePixelRatio || 1, 2560 / Math.max(cw, 1) + .4);
  w = Math.max(2, Math.round(cw * r)); h = Math.max(2, Math.round(ch * r)); renderer.setPixelRatio(1); renderer.setSize(w, h, false); post.size(w, h, q.ms, q.taps, q.ao);
  cam.aspect = w / h; shared.uRes.value.set(w, h); shared.uDepth.value = post.scene.depthTexture;
}
new ResizeObserver(resize).observe(canvas);

// ---- cities and rooms, built a slice at a time: each stop on the way is a city and the room inside its house ----
const globes = Array(N).fill(null), jobs = Array(N).fill(null);
let level = 0;
function* both(i) { const s = coarse ? 1024 : 1536, city = yield* buildGlobe(CITIES[i], i, renderer, shared, s), room = yield* buildRoom(CITIES[i], i, renderer, shared, s); return { city, room }; }
const start = i => jobs[i] || (jobs[i] = { gen: both(i), done: false, steps: 0 });
function step(i) {
  const j = start(i); if (j.done) return true; const r = j.gen.next(); j.steps++;
  if (r.done) { j.done = true; const g = r.value; renderer.setRenderTarget(post.scene); const tmp = new THREE.Scene(); tmp.add(g.city.group, g.room.group); g.wait = renderer.compileAsync(tmp, cam).catch(() => {}).then(() => { link(g); globes[i] = g; for (const n of [g.city, g.room]) { scene.add(n.group); bulbScene.add(n.bulbs); } }); }
  return j.done;
}
const order = () => { const dir = fly ? Math.sign(fly.b - t) || 1 : 0, o = (dir ? [0, 1, 2, -1, 3, -2, 4, -3, 5, -4, 6, -5].map(k => k * dir) : [0, 1, -1, 2, 3, -2, 4, 5, -3, 6, -4, -5]).map(k => mod(level + k, N)); return coarse ? o.slice(0, 6) : o; };
function work(ms) { const t0 = performance.now(); let did = false; for (const i of order()) { while (!jobs[i]?.done) { step(i); did = true; if (performance.now() - t0 > ms) return did; } }
  if (coarse) for (let i = 0; i < N; i++) if (globes[i] && !order().includes(i)) { const g = globes[i]; for (const n of [g.city, g.room]) { scene.remove(n.group); bulbScene.remove(n.bulbs); n.dispose(); } globes[i] = null; jobs[i] = null; }
  return did; }
// how the three nested spaces sit in each other: city -> its room -> the next globe on the table
const D0 = 43, FOV = curve([0, .15, .30, .50, .64, .80, .92, 1], [30, 37, 41, 50, 58, 56, 42, 30], 0, 0), E0 = .165;
function link(g) { g.next = new THREE.Matrix4().makeRotationY(g.room.kry).scale(new THREE.Vector3(S, S, S)).setPosition(g.room.kid); g.step = new THREE.Matrix4().multiplyMatrices(g.city.port, g.next); g.goal = new THREE.Vector3(0, MID, 0).applyMatrix4(g.step); g.turn = g.city.turn + g.room.kry; g.way = route(g, g.room.def.way); g.city.own.uCh.value.set(...new THREE.Vector3(0, 3, 0).applyMatrix4(g.step).toArray(), 10 * S * g.city.scale); }
// Every city has its own way in: [when, camera position, azimuth, elevation, distance to what it looks at], outdoors in
// city units, indoors ('in') in room units, and ('globe') as a distance and angle to the next globe itself.
function route(g, keys) {
  const M = g.city.port, ry = g.city.turn, sa = g.city.scale, K = [[0, 0, MID, 0, Math.log(D0), 0, E0]];
  for (const [f, p, a, e, d, where] of keys) { const s = where ? sa : 1, A = a + (where ? ry : 0), D = d * s; if (where === 'globe') { K.push([f, ...g.goal.toArray(), Math.log(D), A, e]); continue; } const q = new THREE.Vector3(...p); if (where) q.applyMatrix4(M); K.push([f, q.x - D * Math.sin(A) * Math.cos(e), q.y - D * Math.sin(e), q.z - D * Math.cos(A) * Math.cos(e), Math.log(D), A, e]); }
  K.push([1, ...g.goal.toArray(), Math.log(D0 * S * sa), g.turn, E0]); const F = K.map(k => k[0]), col = i => K.map(k => k[i]);
  return { x: spline(F, col(1)), y: spline(F, col(2)), z: spline(F, col(3)), d: curve(F, col(4), -4.6, -4.6), a: spline(F, col(5)), e: spline(F, col(6)) };
}
// smooth curve through (x, y) that starts and ends at rest
function spline(x, y) { const n = x.length, m = y.map((_, i) => { if (!i || i == n - 1) return 0; const h0 = x[i] - x[i - 1], h1 = x[i + 1] - x[i]; return ((y[i] - y[i - 1]) / h0 * h1 + (y[i + 1] - y[i]) / h1 * h0) / (h0 + h1); });
  return v => { let i = 0; while (i < n - 2 && v > x[i + 1]) i++; const h = x[i + 1] - x[i], u = (v - x[i]) / h, u2 = u * u, u3 = u2 * u; return y[i] * (2 * u3 - 3 * u2 + 1) + m[i] * h * (u3 - 2 * u2 + u) + y[i + 1] * (3 * u2 - 2 * u3) + m[i + 1] * h * (u3 - u2); }; }
// monotone cubic through (x, y), with given end slopes
function curve(x, y, m0, m1) { const n = x.length, d = [], m = [m0]; for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i])); for (let i = 1; i < n - 1; i++) { const a = d[i - 1], b = d[i]; if (a * b <= 0) m.push(0); else { const h0 = x[i] - x[i - 1], h1 = x[i + 1] - x[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; m.push((w1 + w2) / (w1 / a + w2 / b)); } } m.push(m1);
  return v => { let i = 0; while (i < n - 2 && v > x[i + 1]) i++; const h = x[i + 1] - x[i], u = (v - x[i]) / h, u2 = u * u, u3 = u2 * u; return y[i] * (2 * u3 - 3 * u2 + 1) + m[i] * h * (u3 - 2 * u2 + u) + y[i + 1] * (3 * u2 - 2 * u3) + m[i + 1] * h * (u3 - u2); }; }

// ---- where the camera is ----
let t = 0, tv = 0, az = 0, el = 0, azv = 0, elv = 0, fly = null, tour = null, clock = 0, drag = 0, lastInput = -9;
const I4 = new THREE.Matrix4(), tmpV = new THREE.Vector3(), tmpM = new THREE.Matrix4(), SC = new THREE.Vector3();
const opac = x => x < 0 ? .84 : lerp(.84, 1, smooth(0, .42, x)), rad = Math.PI / 180;
let uiK = 1; // 1 while the controls show: the globe steps aside for the text

function place(time) {
  level = Math.floor(t); const f = t - level, at = k => globes[mod(level + k, N)], here = at(0), way = here?.way;
  const narrow = cam.aspect < .9, wide = canvas.clientWidth > 1020 && cam.aspect > 1.25, hold = Math.max(1 - smooth(0, .15, f), smooth(.90, 1, f)), city = smooth(.02, .16, f) * (1 - smooth(.42, .60, f)), door = smooth(.42, .58, f) * (1 - smooth(.66, .76, f)), room = smooth(.64, .74, f) * (1 - smooth(.94, 1, f));
  const d = (way ? Math.exp(way.d(f)) : D0) * (1 + (narrow ? 0 : .10) * uiK * hold), c = way ? tmpV.set(way.x(f), way.y(f), way.z(f)) : tmpV.set(0, MID, 0);
  const sway = still ? 0 : Math.sin(time * .11), spin = Math.atan2(Math.sin(az), Math.cos(az)), free = lerp(lerp(1, .55, city), .06, door);
  const A = (way ? way.a(f) : 0) + sway * lerp(lerp(.34, .18, city), .03, door) + spin * free, E = clamp((way ? way.e(f) : E0) + (still ? 0 : .02 * Math.sin(time * .17) * (1 - door)) + el * free, lerp(lerp(-.10, .06, city), .02, Math.max(door, room)), lerp(1.30, .80, Math.max(door, room)));
  cam.position.set(c.x + d * Math.sin(A) * Math.cos(E), c.y + d * Math.sin(E), c.z + d * Math.cos(A) * Math.cos(E)); cam.lookAt(c);
  const tan = Math.min(Math.tan(FOV(f) * rad / 2) * Math.max(1, 1.10 / cam.aspect), Math.max(.80, Math.tan(FOV(f) * rad / 2))); cam.fov = 2 * Math.atan(tan) / rad; cam.near = d * .018; cam.far = f < .45 ? 2900 : 90;
  const foot = (.045 * hold + uiK * (narrow ? .10 : .04)) * h; cam.setViewOffset(w, h, wide ? -.088 * w * uiK : 0, foot, w, h); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const foc = d, range = .256 * d * (1 + 3.2 * city + 3.4 * Math.max(door, room)), ap = 52 * h / 900 * lerp(1, .42, Math.max(room, door * .6)), mx = 26 * h / 900;
  shared.uT.value = time; shared.uFoc.value = foc; shared.uRange.value = range; shared.uAp.value = ap; shared.uMaxC.value = mx; shared.uZn.value = cam.near; shared.uZf.value = cam.far;
  for (const g of globes) if (g) for (const n of [g.city, g.room]) n.group.visible = n.bulbs.visible = false;
  const px = cam.projectionMatrix.elements[5] * h / 2, frac = TIERS[tier].bulbs;
  const draw = (g, n, m, x, share, near) => { n.group.visible = n.bulbs.visible = true; n.group.matrix.copy(m); n.bulbs.matrix.copy(m); n.group.matrixWorldNeedsUpdate = n.bulbs.matrixWorldNeedsUpdate = true; const sc = SC.setFromMatrixScale(m).x;
    const cl = n.U.uCam.value.copy(cam.position).applyMatrix4(tmpM.copy(m).invert()); n.own.uCam.value.copy(cl); n.U.uT.value = time;
    const dim = n.room ? lerp(1, .62, smooth(.88, 1, x)) : lerp(1, .55, smooth(.70, 1, x)); n.U.uKey.value = dim; n.U.uGain.value = (n.def.light ?? .5) * dim; n.U.uNear.value = near * (1 - smooth(.46, .57, f)); n.own.uNear.value = near;
    n.show(TIERS[tier].near * h < px * 9 / Math.max(.1, Math.hypot(cl.x, cl.y - 3, cl.z))); n.own.uScale.value = sc; n.own.uPx.value = px * sc; n.own.uChOp.value = opac(x - 1) * .97;
    const q = Math.ceil(n.n * share * frac); n.pt.geometry.setDrawRange(0, q); n.own.uGain.value = lerp(1, .66, smooth(.70, 1, x)) * (n.def.bulb ?? 3) * Math.min(3, .5 + .5 / (share * frac)); if (n.rf) { n.rf.geometry.setDrawRange(0, Math.ceil(q * .7)); n.rf.visible = x < .7 && x > -.4; }
    if (n.sky) { n.sky.material.uniforms.uT.value = time; n.sky.material.uniforms.uOp.value = opac(x); n.sky.material.depthWrite = x > .43; n.glass.material.uniforms.uCam.value.copy(cl); const D = Math.hypot(cl.x, cl.y - 3, cl.z); n.glass.material.uniforms.uFade.value = smooth(10.05, 13.5, D); n.glass.visible = D > 10.05; const r = Math.round(x - f); n.sky.renderOrder = 2 - r; n.glass.renderOrder = 9 + r; } };
  const prev = at(-1), next = at(1), mPrev = prev && new THREE.Matrix4().copy(prev.step).invert(), nr = d * .30 * smooth(.12, .30, f);
  if (prev && f < .40) { draw(prev, prev.city, mPrev, f + 1, .5, 0); draw(prev, prev.room, new THREE.Matrix4().multiplyMatrices(mPrev, prev.city.port), f + 1, 1, Math.max(0, d - 10.5) * .2 * smooth(.02, .12, f)); }
  if (here) { draw(here, here.city, I4, f, f > .7 ? .7 : 1, nr); draw(here, here.room, here.city.port, f, f < .3 ? .4 : 1, 0); }
  if (next && (f > .22 || !prev)) { draw(next, next.city, here ? here.step : I4, f - 1, f > .6 ? 1 : .3, 0); if (f > .80) draw(next, next.room, new THREE.Matrix4().multiplyMatrices(here.step, next.city.port), f - 1, .25, 0); }
  return { foc, range, ap, max: mx, ex: 1, fade: boot };
}

// ---- interface ----
let boot = 0, shown = -1; const wire = $('wire'), nav = $('nav');
nav.innerHTML = CITIES.map((c, i) => `<button type="button" id="go-${i}" style="--c:${c.dot}" aria-label="${c.name}"><i></i><span>${c.name}</span></button>`).join('');
function hang() { const W = nav.clientWidth, n = N, sag = Math.min(30, W * .035), y = x => 8 + sag * 4 * x * (1 - x); [...nav.children].forEach((b, i) => b.style.setProperty('--y', y((i + .5) / n) + 'px')); wire.setAttribute('viewBox', `0 0 ${W} 60`); wire.innerHTML = `<path d="M0 8 ${Array.from({ length: 41 }, (_, i) => `L${i / 40 * W} ${y(i / 40)}`).join(' ')}"/>`; }
new ResizeObserver(hang).observe(nav);
function label() { const f = t - Math.floor(t), i = mod(f > .93 ? level + 1 : level, N), inside = f > .58 && f <= .93, key = i + (inside ? .5 : 0); if (key === shown) return; shown = key; const c = CITIES[i], card = $('card'); card.classList.remove('in'); void card.offsetWidth; $('name').textContent = c.name; $('craft').textContent = inside ? c.room.name : c.made; $('fact').textContent = inside ? c.room.fact : c.fact; card.classList.add('in'); [...nav.children].forEach((b, k) => b.setAttribute('aria-current', k === i ? 'true' : 'false')); }
const touched = () => { lastInput = clock; $('hint').classList.add('off'); };
// The tour's pace: it lingers by each globe, over the plaza and on the way across the room. glide() turns steady time into
// a place on the journey, unglide() goes back.
const pace = f => 1 + .9 * Math.exp(-((f / .06) ** 2)) + .7 * Math.exp(-(((f - .21) / .07) ** 2)) + .25 * Math.exp(-(((f - .60) / .06) ** 2)) + .5 * Math.exp(-(((f - .78) / .09) ** 2)) + .9 * Math.exp(-(((1 - f) / .06) ** 2)), TB = [0]; for (let i = 1; i <= 2000; i++) TB.push(TB[i - 1] + pace((i - .5) / 2000));
const glide = p => { const n = Math.floor(p), v = (p - n) * TB[2000]; let a = 0, b = 2000; while (b - a > 1) { const m = a + b >> 1; TB[m] <= v ? a = m : b = m; } return n + (a + (v - TB[a]) / (TB[b] - TB[a])) / 2000; }, unglide = q => { const n = Math.floor(q), x = (q - n) * 2000, i = Math.min(1999, Math.floor(x)); return n + lerp(TB[i], TB[i + 1], x - i) / TB[2000]; };
const stopTour = () => { tour = null; $('tour').setAttribute('aria-pressed', 'false'); $('tour').textContent = 'Play the tour'; };
function go(i, whole = 0) { stopTour(); touched(); let d = mod(i - t, N); if (d > N / 2) d -= N; const to = Math.round(t + d) + whole; fly = { a: t, b: to, s: clock, T: still ? .01 : 2.6 + 5.0 * Math.min(1, Math.abs(to - t)) + 1.8 * Math.max(0, Math.abs(to - t) - 1) }; tv = 0; }
nav.addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(+b.id.slice(3)); });
$('tour').onclick = () => { if (tour) return stopTour(); touched(); fly = null; tour = { a: t, s: clock }; $('tour').setAttribute('aria-pressed', 'true'); $('tour').textContent = 'Stop the tour'; };
const hide = v => { document.body.classList.toggle('bare', v ?? !document.body.classList.contains('bare')); }; $('hide').onclick = () => { hide(true); }; $('about').onclick = () => { $('info').showModal(); }; $('close').onclick = () => $('info').close();
$('info').addEventListener('click', e => { if (e.target === $('info')) $('info').close(); });
const heading = () => { const q = fly ? fly.b : t, r = Math.round(q); return Math.abs(q - r) < .01 ? r : q; };
addEventListener('keydown', e => { if ($('info').open || e.metaKey || e.ctrlKey) return; const k = e.key; if (k === 'h' || k === 'H') hide(); else if (k === 'Escape') hide(false); else if (k === 't' || k === 'T') $('tour').click(); else if (k === 'ArrowRight') go(mod(Math.floor(heading()) + 1, N)); else if (k === 'ArrowLeft') go(mod(Math.ceil(heading()) - 1, N)); else if (k === 'ArrowUp' || k === '+' || k === '=') { push(.09); } else if (k === 'ArrowDown' || k === '-') { push(-.09); } else return; e.preventDefault(); });
const push = v => { stopTour(); fly = null; touched(); tv = clamp(tv + v, -.9, .9); };
canvas.addEventListener('wheel', e => { e.preventDefault(); push(clamp(-e.deltaY * (e.deltaMode ? 16 : 1), -160, 160) * (e.ctrlKey ? .006 : .0011)); }, { passive: false });
const pts = new Map(); let pinch = 0, moved = 0, downAt = 0;
canvas.addEventListener('pointerdown', e => { if (document.body.classList.contains('bare') && e.pointerType !== 'mouse') hide(false); canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; downAt = performance.now(); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
canvas.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (pts.size === 1) { azv = -dx * .0055; elv = dy * .0038; az += azv; el = clamp(el + elv, -.35, 1.15); touched(); } else if (pts.size === 2) { const [a, b] = [...pts.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) push(Math.log(q / pinch) * .55); pinch = q; } });
const up = e => { pts.delete(e.pointerId); pinch = 0; }; canvas.addEventListener('pointerup', e => { up(e); if (moved < 7 && performance.now() - downAt < 350) { push(0); const f = t - Math.floor(t); fly = { a: t, b: Math.floor(t) + (f < .2 ? .27 : f < .68 ? .75 : 1), s: clock, T: still ? .01 : f < .2 ? 3.2 : 4.8 }; } }); canvas.addEventListener('pointercancel', up);

// ---- the loop ----
let last = 0, slow = 0, warm = 0, built = false, odd = 0; const manual = { on: false };
function frame(now) {
  requestAnimationFrame(frame); if (manual.on) return; const dt = Math.min(.1, (now - last) / 1000 || .016); last = now; clock += dt;
  const ready = [0, 1, -1].every(k => globes[mod(level + k, N)]);
  if (!ready && boot < 1) { work(28); const need = [0, 1, -1].map(k => mod(level + k, N)), got = need.reduce((s, i) => s + (globes[i] ? 1 : jobs[i] ? Math.min(.95, jobs[i].steps / 46) : 0), 0) / 3; $('bar').style.width = got * 100 + '%'; return; }
  if (boot < 1) { boot = Math.min(1, boot + dt / 1.4); if (boot > .1) $('boot').classList.add('gone'); }
  // build the far cities on alternate frames, and never judge speed by a frame that was building
  // if the way ahead is not built yet, wait for it instead of flying through an empty glass
  const fair = !built, lack = [-1, 0, 1].some(k => !globes[mod(level + k, N)]); built = document.hidden ? false : lack ? work(24) : (odd ^= 1) ? work(4) : false; if (lack) { if (fly) fly.s += dt; if (tour) tour.s += dt; }
  uiK += ((document.body.classList.contains('bare') ? 0 : 1) - uiK) * (1 - Math.exp(-dt * 3.5));
  if (fly) { const u = clamp((clock - fly.s) / fly.T); t = lerp(fly.a, fly.b, u * u * u * (u * (u * 6 - 15) + 10)); if (u >= 1) fly = null; }
  else if (tour) { t = glide(unglide(tour.a) + (clock - tour.s) / 16); }
  else if (!lack) { t += tv * dt * 2.2; tv *= Math.exp(-dt * 3.4); }
  if (!drag && !pts.size) { az += azv; el += elv; azv *= Math.exp(-dt * 5); elv *= Math.exp(-dt * 7); el = clamp(el, -.35, 1.15); if (clock - lastInput > 9 || tour || fly) { const k = Math.exp(-dt * .9); az = Math.atan2(Math.sin(az), Math.cos(az)) * k; el *= k; } }
  if (t < 0 || t > N * 4) { const s = mod(t, N) - t; t += s; if (fly) { fly.a += s; fly.b += s; } if (tour) tour.a += s; }
  renderer.info.reset(); post.render(scene, bulbScene, cam, place(clock), clock); label();
  if (!pinned && boot >= 1 && !document.hidden && fair) { warm += dt; if (warm > 2) { const ms = dt * 1000; slow = ms > 24 ? slow + 1 : Math.max(0, slow - .5); if (slow > 40 && tier < TIERS.length - 1) { tier++; slow = 0; warm = 0; resize(); } } }
}
// a handle for the console: alumbrados.look(3.75) freezes the camera in the fourth city's room
window.alumbrados = { cities: CITIES.map(c => c.name), look(T, o = {}) { manual.on = true; pinned = true; if (o.tier !== undefined && o.tier !== tier) { tier = o.tier; } resize(); az = o.az || 0; el = o.el || 0; t = T; level = Math.floor(t); boot = 1; uiK = document.body.classList.contains('bare') ? 0 : 1; $('boot').classList.add('gone');
  for (const k of o.only || [-1, 0, 1, 2]) while (!step(mod(level + k, N))); return Promise.all(jobs.map(j => j && j.done && 1)).then(() => new Promise(r => setTimeout(r, 30))).then(() => { renderer.info.reset(); post.render(scene, bulbScene, cam, place(o.time ?? 3), 3); label(); return { tris: renderer.info.render.triangles, pts: renderer.info.render.points, calls: renderer.info.render.calls, n: globes[mod(level, N)]?.city.n, t: globes[mod(level, N)]?.city.tris, rn: globes[mod(level, N)]?.room.n, rt: globes[mod(level, N)]?.room.tris }; }); }, play() { manual.on = false; pinned = false; }, state: () => ({ t, tier, level, built: globes.filter(Boolean).length, missing: CITIES.filter((_, i) => !globes[i]).map(c => c.name), jobs: jobs.map(j => j ? (j.done ? 'done' : j.steps) : '-').join() }) };
requestAnimationFrame(frame);
