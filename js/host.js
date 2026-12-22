// The way indoors. In every city one of its own buildings can be entered: these helpers draw it like its neighbours,
// but hollow, with a doorway and a back window that line up with the room inside. `port` says where that room sits.
import { City, W, sin, cos, abs, max, PI, lerp } from './kit.js';
import { pointed, round } from './props.js';
export const SA = .06; // usual size of a room unit in a city

City.prototype.enter = function (x, y, z, ry, s = SA) { this.port = { pos: [x, y, z], ry, s }; return this; };

// One hollow storey, in the local frame, floor at y: outer size w x h x d
City.prototype.hollow = function (w, h, d, wall, o = {}) {
  const c = this, { open: op, back: bk } = c.def.room, s = o.s || SA, y = o.y || 0, y0 = y + s * .2, t = o.t || s * .47, hw = op.w * s / 2, flat = { b: 0, j: 0, r: o.r, f: o.f ?? 1 }, i = 8.32 * s, tw = w / 2 - i;
  const face = (Z, a, b, p, q) => { const f = (x0, x1, u, v) => x1 - x0 > .001 && v - u > .001 && c.box((x0 + x1) / 2, u, Z, x1 - x0, v - u, t, wall, flat); f(-w / 2, a, y, y + h); f(b, w / 2, y, y + h); f(a, b, y, p); f(a, b, q, y + h); };
  face(d / 2 - t / 2, -hw, hw, y0 + op.y * s, y0 + (op.y + op.h) * s); face(-d / 2 + t / 2, (bk.x - bk.w / 2) * s, (bk.x + bk.w / 2) * s, y0 + bk.y * s, y0 + (bk.y + bk.h) * s);
  const side = (q, g) => c.at(0, 0, 0, q * PI / 2, () => { const Z = w / 2 - t / 2, D = d - t * 2, f = (x0, x1, u, v) => x1 - x0 > .001 && v - u > .001 && c.box((x0 + x1) / 2, u, Z, x1 - x0, v - u, t, wall, flat), a = (-g.x * -q - g.w / 2) * s, b = a + g.w * s, p = y0 + g.y * s, e = y0 + (g.y + g.h) * s; f(-D / 2, a, y, y + h); f(b, D / 2, y, y + h); f(a, b, y, p); f(a, b, e, y + h); });
  if (c.def.room.left) { side(-1, c.def.room.left); side(1, c.def.room.right); } else if (tw > .003) for (const q of [-1, 1]) c.box(q * (i + tw / 2), y, 0, tw, h, d - t * 2, wall, flat); const top = y0 + 10.36 * s; if (y + h - top > .002) c.box(0, top, 0, w, y + h - top, d, wall, flat); return c;
};

// Fills the corners of a rectangular doorway so that it reads as an arch, and trims it
City.prototype.vano = function (w, h, z, kind, col, trim, o = {}) {
  const c = this, A = (kind == 'round' ? round(w, h, 14) : pointed(w, h, 9)).slice(2), W2 = w / 2 + (o.pad || .02), H = h + (o.pad || .02); // outline from right springing over the top to the left
  c.at(0, o.y || 0, z, 0, () => { c.prism([[W2, A[0][1]], [W2, H], [-W2, H], [-W2, A[A.length - 1][1]], ...A.slice().reverse()], o.d || .04, col, { r: .85 }); const T = [[w / 2, 0], ...A, [-w / 2, 0]].map(([x, y]) => [x, y, (o.d || .04) / 2]); for (let i = 0; i + 1 < T.length; i++) c.rod(T[i], T[i + 1], o.r || .016, trim, { s: 6, c: 0 }); for (const p of T.slice(1, -1)) c.ball(...p, (o.r || .016) * 1.04, trim, { s: 7, c: 0 }); if (o.c) c.path(T.map(([x, y, q]) => [x * 1.14, y * 1.04, q + .02]), o.c, { open: 1, gap: o.gap || .05, s: o.bs || .02 }); }); return c;
};

// The open door: the same frame as its neighbours, its two leaves folded back. hw half its width, yo its foot, oh its height
City.prototype.puerta = function (hw, yo, oh, z, trim, o = {}) {
  const c = this, K = o.doors || 'louvre', leaf = o.leaf; for (const q of [-1, 1]) { c.box(q * (hw + .018), yo - .01, z, .036, oh + .03, .05, trim); c.at(q * (hw + .036), yo, z + .02, q * (K == 'louvre' ? -.22 : -1.0), () => { const lw = hw * .92; c.box(q * lw / 2, .005, 0, lw, oh - .01, .014, leaf, { b: .003 }); if (K == 'louvre') for (let i = 0; i < 13; i++) c.box(q * lw / 2, .03 + i * (oh - .06) / 13, .008, lw * .74, .016, .008, leaf, { b: .002, rx: .5 }); else for (let i = 0; i < 3; i++) for (const e of [-1, 1]) c.box(q * lw / 2, .03 + i * (oh - .04) / 3, e * .008, lw * .68, (oh - .04) / 3 - .035, .008, o.leaf2 || leaf, { b: .002 }); }); } c.box(0, yo + oh, z, hw * 2 + .10, .036, .05, trim); if (o.sill) c.box(0, yo - .035, z + .03, hw * 2 + .12, .03, .11, trim); return c;
};

// One of the city's own houses, drawn like its neighbours (sizes match kit.js house()), with the middle door of one
// floor standing open on a real room.
City.prototype.home = function (x, z, ry, o = {}) {
  const c = this, R = c.def.room, s = SA, k = o.k || 1, w = o.w || 1.2, d = 17.34 * s, h = o.h || 1.45, fl = o.fl || 2, lv = o.lv ?? fl - 1, wall = o.wall, trim = o.trim, fh = h / fl, y0 = lv * fh + .012, hw = R.open.w * s / 2, oy = R.open.y * s, oh = R.open.h * s, bays = 3, leaf = o.leaf || trim, rh = o.rh || d * .30, L = o.c || [W.warm];
  c.enter(x, c.H(x, z) + y0 * k, z, ry, s * k); c.bk = k;
  c.on(x, z, ry, () => {
    for (let f = 0; f < fl; f++) f == lv ? c.hollow(w, fh, d, wall, { s, y: f * fh }) : c.box(0, f * fh, 0, w, fh, d, wall, { j: 0 });
    c.roofT(w, d, h, rh, o.roof, { wall, ribs: o.ribs });
    if (lv) c.box(0, 0, 0, w + .03, .12, d + .03, o.plinth || trim); else { const pc = o.plinth || trim, a = oy ? 0 : hw + .05; for (const q of [-1, 1]) { c.box(q * (a + w / 2) / 2, 0, d / 2, w / 2 - a, .12, .03, pc); c.box(q * w / 2, 0, 0, .03, .12, d + .03, pc); } c.box(0, 0, -d / 2, w, .12, .03, pc); if (!oy) c.box(0, -.06, d / 2 + .07, hw * 2 + .16, .07, .16, o.step || '#c9b492', { b: .01 }); }
    for (let f = 0; f < fl; f++) for (let i = 0; i < bays; i++) { if (f == lv && i == 1) continue; const bx = (i + .5) / bays * w - w / 2 + (i - 1) * (o.spread || 0), y = f * fh, dr = f == 0 ? i % 2 == (o.odd || 0) && !o.wins : true, ww = .20, hh = dr ? fh * .66 : fh * .42, q = dr ? y + (f ? .04 : .02) : y + fh * .28; c.ventana(bx, q, d / 2, ww, hh, trim, { on: 1, glow: '#ffb45a', door: dr, up: f, inside: 1 }); c.glow(bx, q + hh / 2, d / 2 + .2, W.warm, .0012); }
    // the open door: the same frame as its neighbours, its two leaves folded back
    c.puerta(hw, y0 + oy, oh, d / 2, trim, { doors: o.doors, leaf, leaf2: o.leaf2, sill: oy });
    if (fl > 1 && o.balc !== 0) { c.balcon(w, fh, d / 2, trim); if (o.flowers) c.jardinera(w, fh, d / 2 + .245, o.flowers); c.line([-w * .48, fh + .225, d / 2 + .235], [w * .48, fh + .225, d / 2 + .235], L, { gap: .075 }); }
    c.line([-w / 2 - .05, h + .015, d / 2 + .10], [w / 2 + .05, h + .015, d / 2 + .10], L, { gap: .075 }); if (o.ridge) c.line([-w / 2, h + rh + .06, 0], [w / 2, h + rh + .06, 0], L, { gap: .08 }); if (o.drip) for (const q of [-1, 1]) c.curtain([q * w / 2, h - .02, d / 2 + .10], [q * (hw + .10), h - .02, d / 2 + .10], o.drip, L, { s: .02 });
    c.extra(q => c.fachada?.(w, h, d, { ...o, wall, trim, fl, fh, lv, gap: hw + .06, y0 }, q), 1, [0, h / 2, d / 2]); c.glow(0, y0 + .28, d / 2 + .16, W.warm, .003); o.more?.({ w, d, h, fh, y0, hw, oy, oh, rh });
  }, k); c.bk = 1; return c;
};
