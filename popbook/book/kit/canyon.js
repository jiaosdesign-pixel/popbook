// Kit, part 6: a slot canyon on the side-bound panorama.
//   slot-canyon   sandstone walls as V-fold layers, one behind another like a tunnel book: on each layer each side
//                 is a stack of rock sheets breaking over the slot in sharp lips (see "the rock" below), and
//                 printed with the flowing striations that follow the slot. The layers further back are warmer, as
//                 if the light reaches them first. Nothing is mirrored: each side of each layer has its own height,
//                 gap, lip, lobes and sheets (give any of them as [left, right]). Tap the walls and sunlight pours down
//                 into the slot: they glow orange from the back of the canyon to the front, then it ebbs (`drives`
//                 names other slot-canyon pieces the tap lights too). On their own the walls' glow breathes
//                 slowly. At night the tap pours in moonlight.
//   utv           an off-road side-by-side on a berm of red dirt and sage brush, in a slit along one half: it idles
//                 and drives slowly out and back; each pull of the tab at the reader's edge drives it on.
//   ground:canyon-side  the slot's sand floor.
import * as THREE from 'three';
import { card, polyShape, printTexture, paperMaterial, aoStrip, glowSprite, roundRect } from '../engine/paper.js';
import { sstep, pageLight } from '../engine/motion.js';
import { vAngles } from './panorama.js';
import { makePullTab } from './panorama2.js';
import { mergeStatic, rng, capsule, ellipse } from './filoli.js';

function layerFrames(x0, theta, gamma) {
  const f = { right: new THREE.Matrix4(), left: new THREE.Matrix4() };
  let sp0 = null, phi0 = null;
  return (sp) => { if (sp !== sp0 || sp.phi !== phi0) { sp.vlayer(x0, theta, gamma, f); sp0 = sp; phi0 = sp.phi; } return f; };
}
const halfPart = (obj, frames, side, extra = {}) => ({ obj, frame: (sp, m) => m.copy(frames(sp)[side]), ...extra });
const col = (c) => new THREE.Color(c);
const mix = (a, b, t) => col(a).lerp(col(b), Math.max(0, Math.min(1, t))).getStyle();
const pathOf = (g, pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); };
const lineOf = (g, pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); };

const C0 = {
  canyonShade: '#5A2430', canyonDeep: '#8C3F3C', canyon: '#C9755E', canyonMauve: '#C48C8A', canyonLight: '#EDB9A4',
  canyonGlow: '#F2944A', canyonGold: '#FFC47A', sand: '#E3A97F', moonlight: '#B9B6F2',
};
function colors(pal) { const c = {}; for (const k of Object.keys(C0)) c[k] = pal[k] || C0[k]; return c; }

// a smooth curve through control points (Catmull-Rom), n samples per span
function spline(ctrl, n = 8) {
  const out = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(ctrl[ctrl.length - 1]);
  return out;
}

// ---------------------------------------------------------------- the rock, learned from the figure’s photos
// What the walls of Lower Antelope do, and how the paper copies it:
//  - They are sheets of rock, several deep. Each crest sweeps up from the floor and breaks over the slot in a thin,
//    sharp lip with a hollow beneath it, like a wave about to break. A side of a layer is 1 to 3 sheets (`sheets`),
//    stacked toward the reader, each lower and shorter than the one behind, so their crests show one above another.
//  - The two sides interlock: where one bulges into the slot the other hollows away, so the slot snakes.
//  - Every edge is rolled: a pale rim where it meets the sky, the face falling into plum shadow just behind it, then
//    warming again further in. The striations are dense, fine and parallel, and follow the edges like contour lines.
//  - A sheet may be pierced by a window (`window`).
// Nothing is mirrored: every value may be given per side as [left, right].
const MIN_X = 0.016; // nothing comes nearer the crease than this
const side = (v, sg, d) => (Array.isArray(v) ? (sg < 0 ? v[0] : v[1]) : v ?? d);
// the slot's meander, shared by both sides of a layer, so that a bulge faces a hollow
function meander(seed) {
  const r = rng(seed), waves = [[1.1 + r() * 1.3, r() * 6.28, 0.7], [2.6 + r() * 2, r() * 6.28, 0.3]];
  return (t) => waves.reduce((a, [f, p, k]) => a + k * Math.sin(f * Math.PI * t + p), 0);
}
function smoothLine(pts, n = 6) { return spline(pts, n); }
function sheetPlan(w, sg, j, n, seed, wander) {
  const r = rng(seed + j * 31 + (sg > 0 ? 500 : 0));
  const H = side(w.h, sg), R0 = side(w.reach, sg, 0.9), gap = Math.max(MIN_X + 0.012, side(w.gap, sg));
  const hj = H * [1, 0.7, 0.48][j] * (0.92 + 0.16 * r()), Rj = j ? R0 * [1, 0.68, 0.44][j] * (0.88 + 0.12 * r()) : R0; // `reach` is the most a side may run, never more
  const amp = side(w.wander, sg, 0.55), off = j * 0.09;
  // the inner edge, from the floor to just under the lip: the shared meander plus this side's own swell
  const ownF = 2 + r() * 3, ownP = r() * 6.28;
  const xAt = (t) => Math.max(MIN_X + 0.004, gap * (1 + amp * sg * wander(t + off) + 0.25 * Math.sin(ownF * t + ownP)) * (1 - 0.18 * j));
  const tipY = hj * (0.94 + 0.06 * r()), ctrl = [];
  for (let k = 0; k <= 6; k++) { const t = (k / 6) * 0.74; ctrl.push([xAt(t), t * tipY]); }
  const inner = smoothLine(ctrl, 6);
  // the lip, one of three kinds (`lips`, or chosen at random): a hook (the rock hollows back, then comes in to a hooked
  // tip), a blade (a long thin tongue held out over the slot), or a roll (the edge rounds over with no hollow)
  const kinds = ['hook', 'blade', 'roll'], kind = side(w.lips, sg, null)?.[j] ?? kinds[Math.floor(r() * 3)];
  const lip = side(w.lip, sg, 0.35 + 0.4 * r()), x74 = xAt(0.74);
  let xt, hook;
  if (kind === 'blade') {
    xt = Math.max(MIN_X, Math.min(x74, gap) * lip * 0.8); const xb = x74 * (1.15 + 0.2 * r());
    hook = [[x74, 0.74 * tipY], [xb, 0.86 * tipY], [xb * 0.9, 0.95 * tipY], [xt + 0.05 * (0.6 + r()), tipY - 0.009], [xt + 0.004, tipY - 0.004], [xt, tipY - 0.001]];
  } else if (kind === 'roll') {
    xt = Math.max(MIN_X, xAt(0.95) * (0.75 + 0.2 * r()));
    hook = [[x74, 0.74 * tipY], [xAt(0.86) * 0.97, 0.87 * tipY], [xt * 1.1, 0.96 * tipY], [xt, tipY - 0.004]];
  } else {
    const xu = xAt(0.8) * (1.35 + 0.3 * r()); xt = Math.max(MIN_X, Math.min(xu, gap) * lip);
    hook = [[x74, 0.74 * tipY], [xu, 0.83 * tipY], [xu * 0.8 + xt * 0.2, 0.92 * tipY], [xt + 0.006, tipY - 0.012], [xt, tipY - 0.006]];
  }
  inner.push(...smoothLine(hook, 5).slice(1));
  // the crest: the lip's back rises a little, then the sheet falls away in lobes; nearer sheets break down to the floor
  const out = j === 0 ? side(w.out, sg, 0.3 + 0.3 * r()) : 0.04 + 0.16 * r();
  const lobes = Array.from({ length: 1 + Math.floor(r() * 2.5) }, () => ({ c: 0.2 + 0.7 * r(), a: (0.06 + 0.18 * r()) * (r() < 0.8 ? 1 : -0.6), w: 0.07 + 0.14 * r() }));
  // the crest holds up over the hollow (an outline that crossed itself would not cut), then falls away
  const bend = 0.7 + 1.2 * r(), crest = [], clear = Math.min(Rj - 0.06, Math.max(...inner.map((q) => q[0])) + 0.025);
  for (let i = 0; i <= 40; i++) {
    const x = xt + 0.004 + (Rj - xt - 0.004) * (i / 40), t = Math.max(0, (x - clear) / Math.max(0.05, Rj - clear));
    const rise = 0.06 * Math.sin(Math.PI * Math.min(1, (x - xt) / Math.max(0.02, clear - xt))) * (x < clear ? 1 : 0);
    const y = tipY * (1 + rise - (1 - out) * Math.pow(t, bend) + lobes.reduce((a, l) => a + l.a * Math.exp(-(((t - l.c) / l.w) ** 2)), 0) * Math.min(1, t * 4) * (1 - t * 0.5));
    crest.push([x, Math.max(0.006, i === 0 ? tipY + 0.004 : y)]);
  }
  const edge = [[inner[0][0], -0.003], ...inner.slice(1), ...crest];
  const pts = [...edge, [Rj, -0.003]];
  // a window through this sheet
  let hole = null;
  const wd = w.window;
  if (wd && Math.sign(wd[0]) === sg && wd[1] === j) {
    const [, , hx, hy, rx, ry] = wd; hole = [];
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, k = 1 + 0.12 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 5); hole.push([hx + Math.cos(a) * rx * k, hy + Math.sin(a) * ry * k]); }
  }
  const flip = (p) => [p[0] * sg, p[1]];
  return { sg, j, edge, pts: pts.map(flip), hole: hole && hole.map(flip), holeP: hole, R: Rj, h: Math.max(...pts.map((p) => p[1])), z: j * (w.sheetGap ?? 0.011) };
}
function plan(s) {
  return (s.walls || []).map((w, i) => {
    const seed = w.seed ?? (s.seed ?? 3) * 10 + i, wander = meander(seed + 900);
    const sheets = [];
    for (const sg of [-1, 1]) { const n = side(w.sheets, sg, 2); for (let j = 0; j < n; j++) sheets.push(sheetPlan(w, sg, j, n, seed, wander)); }
    const ext = (sg, k) => Math.max(...sheets.filter((q) => q.sg === sg).map((q) => q[k]));
    return { w, sheets, reach: [ext(-1, 'R') + 0.012, ext(1, 'R') + 0.012], height: [ext(-1, 'h') + 0.012, ext(1, 'h') + 0.012] };
  });
}
function canyonDeclare(s, book) {
  const { theta, gamma } = vAngles(s, book), P = plan(s);
  return { vlayers: P.map((p, i) => ({ name: `${s.id || 'slot canyon'} wall ${i + 1}`, x0: p.w.x0, theta, gamma, reach: p.reach, height: p.height })) };
}

// ---------------------------------------------------------------- the print
// a polyline pushed d into the rock (the right-hand side as the edge runs up the slot and out along the crest)
function inward(pts, d, wob = 0, ph = 0) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    const k = d * (1 + wob * Math.sin(i * 0.21 + ph + d * 30));
    out.push([pts[i][0] + (dy / L) * k, pts[i][1] - (dx / L) * k]);
  }
  return out;
}
function ringOut(pts, d) { // a hole's outline pushed d out into the rock
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  return pts.map(([x, y]) => { const dx = x - cx, dy = y - cy, L = Math.hypot(dx, dy) || 1; return [x + (dx / L) * d, y + (dy / L) * d]; });
}
// tone: 0 a near wall in shade .. 1 the far reach where the sun lands
function printSheet(g, S, C, tone, r) {
  const { sg, edge, pts, R, h } = S, fl = (q) => q.map((p) => [p[0] * sg, p[1]]);
  // near walls in shade are mauve and plum; the far reach, where the sun lands, burns orange
  const rim = mix(mix(C.canyonLight, '#FFF4F2', 0.35), C.canyonGold, tone * 0.6);
  const base = mix(C.canyonMauve, C.canyonGlow, Math.pow(tone, 0.85)), deep = mix(C.canyonShade, C.canyonDeep, tone * 0.7);
  const lilac = mix(C.canyonLight, '#CDB6D6', 0.6 * (1 - tone));
  g.save(); g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath();
  if (S.hole) { S.hole.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); }
  g.clip('evenodd');
  // the face, away from any edge: warm, darker toward the floor, a lilac cast in the shade
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, deep); gr.addColorStop(0.3, mix(deep, base, 0.6)); gr.addColorStop(0.75, base); gr.addColorStop(1, mix(base, lilac, 0.5));
  g.fillStyle = gr; g.fillRect(-R - 0.05, -0.01, 2 * R + 0.1, h + 0.05);
  // the rolled edge, lit by which way it faces: an edge turned to the sky gets a pale rim and a bright face below it;
  // the underside of a lip, turned to the floor, stays plum; deeper in, the face warms back to the rock's own colour
  const D = 0.17 + 0.05 * r(), shade = mix(base, deep, 0.7), litC = mix(rim, base, 0.2), darkC = mix(deep, lilac, 0.15);
  const facing = edge.map((q, i) => { const a = edge[Math.max(0, i - 2)], b = edge[Math.min(edge.length - 1, i + 2)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return Math.max(0, Math.min(1, 0.5 + 0.6 * (dx / L))); }); // out-of-rock normal's y is dx/L
  const paint = (u, lt) => {
    const e = mix(darkC, litC, Math.pow(lt, 0.8));
    if (u < 0.03) return mix(e, rim, lt);
    if (u < 0.3) return mix(e, base, (u - 0.03) / 0.27);
    if (u < 0.6) return mix(base, shade, ((u - 0.3) / 0.3) * (0.45 + 0.55 * (1 - lt)));
    return mix(mix(base, shade, 0.45 + 0.55 * (1 - lt)), base, (u - 0.6) / 0.4);
  };
  const CH = 8;
  g.lineJoin = 'round'; g.lineCap = 'round';
  for (let d = D; d >= 0; d -= 0.0034) {
    const line = fl(inward(edge, d, 0.2, S.j * 2 + sg)), u = d / D;
    for (let i0 = 0; i0 < line.length - 1; i0 += CH) {
      const i1 = Math.min(line.length - 1, i0 + CH), lt = facing[Math.min(edge.length - 1, i0 + (CH >> 1))];
      g.strokeStyle = paint(u, lt); g.lineWidth = 0.0056; g.beginPath(); g.moveTo(line[i0][0], line[i0][1]); for (let k = i0 + 1; k <= i1; k++) g.lineTo(line[k][0], line[k][1]); g.stroke();
    }
  }
  if (S.holeP) for (let d = 0.05; d >= 0; d -= 0.0024) { const u = d / 0.05; g.strokeStyle = u < 0.08 ? darkC : mix(darkC, base, u); g.lineWidth = 0.0042; pathOf(g, fl(ringOut(S.holeP, d))); g.stroke(); }
  // light from the sky: the upper face brighter, the foot in shadow
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, 'rgba(70,25,60,0.4)'); sky.addColorStop(0.4, 'rgba(70,25,60,0)'); sky.addColorStop(0.7, 'rgba(255,150,70,0)'); sky.addColorStop(1, `rgba(255,150,70,${0.1 + 0.25 * tone})`);
  g.fillStyle = sky; g.fillRect(-R - 0.05, -0.01, 2 * R + 0.1, h + 0.05);
  // striations: fine, dense, parallel to the edge, now pale, now dark, drifting closer and further apart
  const span = 0.5, ph = r() * 6;
  for (let d = 0.002, i = 0; d < span; d += 0.0026 + 0.0035 * r() + d * 0.014, i++) {
    const near = 1 - d / span, pale = i % 2 === 0;
    g.strokeStyle = pale ? `rgba(255,240,236,${0.06 + 0.13 * near})` : `rgba(80,22,40,${0.05 + 0.09 * near})`;
    g.lineWidth = 0.0005 + 0.0008 * r(); lineOf(g, fl(inward(edge, d, 0.35, ph))); g.stroke();
  }
  // the knife edge of the lip, catching the light
  g.strokeStyle = mix(rim, '#FFFFFF', 0.3); g.lineWidth = 0.0035; lineOf(g, fl(edge.slice(1))); g.stroke();
  // sand drifted against the foot
  const sand = [[sg * -0.01, -0.01]];
  for (let x = 0; x <= R + 0.01; x += 0.02) sand.push([sg * x, 0.01 + 0.007 * Math.sin(x * 23 + tone * 5) + 0.005 * Math.sin(x * 7)]);
  sand.push([sg * (R + 0.02), -0.01]);
  const sg2 = g.createLinearGradient(0, 0, 0, 0.022); sg2.addColorStop(0, mix(C.sand, C.canyonDeep, 0.25)); sg2.addColorStop(1, C.sand);
  g.fillStyle = sg2; pathOf(g, sand); g.fill();
  g.restore();
}

// ---------------------------------------------------------------- build
// A generator: it builds in steps (a `yield` between prints and sheets), so a deep canyon is never one long task.
export function* slotCanyon(ctx, s) {
  const pal = ctx.palette, C = colors(pal), { theta, gamma } = vAngles(s, ctx.book);
  const P = plan(s), r = rng((s.seed ?? 3) + 300);
  const parts = [], targets = [], layers = [];
  const edgeC = s.edge || C.canyonDeep;
  for (const [i, p] of P.entries()) {
    const tone = p.w.tone ?? 0.3, lit = p.w.lit ?? [0, 0.15];
    const frames = layerFrames(p.w.x0, theta, gamma), mats = [];
    const nj = Math.max(...p.sheets.map((q) => q.j)) + 1;
    for (let j = 0; j < nj; j++) {
      const both = p.sheets.filter((q) => q.j === j);
      const box = [Math.min(-0.03, ...both.map((q) => (q.sg < 0 ? -q.R : 0))) - 0.02, -0.012, Math.max(0.03, ...both.map((q) => (q.sg > 0 ? q.R : 0))) + 0.02, Math.max(...both.map((q) => q.h)) + 0.02];
      yield;
      const tex = printTexture(box, (g) => { for (const q of both) printSheet(g, q, C, Math.min(1, tone + (q.sg < 0 ? lit[0] : lit[1]) + 0.06 * j), r); }, 850, 2048);
      yield;
      const mat = paperMaterial('#fff', { map: tex, emissiveMap: tex, emissive: '#ffffff', noCache: true });
      mats.push(mat);
      for (const q of both) {
        const shape = polyShape(q.pts);
        if (q.hole) { const hp = new THREE.Path(); q.hole.forEach((pt, k) => (k ? hp.lineTo(pt[0], pt[1]) : hp.moveTo(pt[0], pt[1]))); hp.closePath(); shape.holes.push(hp); }
        const grp = new THREE.Group(), m = card(shape, { material: mat, edgeColor: edgeC, depth: 0.004, uvBox: box, curveSegments: 1 });
        m.position.z = q.z; grp.add(m); targets.push(m);
        yield;
        mergeStatic(grp);
        parts.push(halfPart(grp, frames, q.sg < 0 ? 'left' : 'right'));
        if (q.j === 0) {
          const ao = new THREE.Group(), st = aoStrip(q.sg < 0 ? -q.R + 0.01 : MIN_X, q.sg < 0 ? -MIN_X : q.R - 0.01, 0.05, s.footStrength ?? 0.3); st.position.z = -0.006; ao.add(st);
          parts.push(halfPart(ao, frames, q.sg < 0 ? 'left' : 'right', { ao: true }));
        }
      }
    }
    layers.push({ x0: p.w.x0, frames, mats, tone, base: p.w.glow ?? (s.glow ?? 0.05) + 0.32 * tone, ph: i * 1.7 });
  }
  yield;

  // light: a tap on the walls pours it in, the back of the canyon first, and lets it ebb; it breathes on its own;
  // moonlight at night. `drives` names other slot-canyon pieces the tap lights too.
  const st = { night: 0, pour: 0, t: 0, tap: -1, hover: 0 };
  const dayTint = col('#ffffff'), sunTint = col(C.canyonGlow), moonTint = col(C.moonlight), tint = new THREE.Color();
  const light = (L, rank) => {
    const lit = sstep(rank * 0.55, rank * 0.55 + 0.45, st.pour);
    const breathe = 1 + 0.18 * Math.sin(st.t * 0.45 + L.ph);
    const base = L.base * (1 - 0.75 * st.night) * breathe + 0.08 * st.hover;
    tint.copy(dayTint).lerp(sunTint, lit * 0.8).lerp(moonTint, st.night);
    for (const m of L.mats) { m.emissiveIntensity = base + (s.pourStrength ?? 0.7) * lit * (1 - 0.3 * st.night); m.emissive.copy(tint); }
  };
  // every layer this piece lights, its own and those of the pieces it drives, ranked from the back (0) to the front (1)
  const drives = s.drives || [];
  for (const id of drives) { const other = ctx.pieces?.[id]?.mount?.canyon; if (other) for (const L of other.layers) L.driven = true; }
  let all = null;
  const gather = () => {
    if (all) return all;
    const list = [...layers];
    for (const id of drives) { const other = ctx.pieces?.[id]?.mount?.canyon; if (other) list.push(...other.layers); }
    list.sort((a, b) => b.x0 - a.x0);
    all = list.map((L, i) => ({ L, rank: list.length > 1 ? i / (list.length - 1) : 0 }));
    return all;
  };
  const place = () => { for (const { L, rank } of gather()) if (L.mats && (drives.length || !L.driven)) light(L, rank); };
  ctx.lamp((k) => { st.night = k; place(); });
  place();
  const pour = () => { st.tap = 0; };
  const out = {
    parts, targets,
    tick(t, dt, loops) {
      if (loops) st.t = t;
      let busy = false;
      if (st.tap >= 0) { st.tap += dt; st.pour = sstep(0, 1.4, st.tap) * (1 - sstep(3.4, 6, st.tap)); if (st.tap > 6) { st.tap = -1; st.pour = 0; } busy = true; }
      if (!layers[0]?.driven || drives.length) place();
      return busy ? 'fast' : loops ? 'draw' : false;
    },
    mount: { layers: layers.map((L) => ({ x0: L.x0, frames: L.frames })), frames: layers[layers.length - 1]?.frames, x0: layers[layers.length - 1]?.x0, theta, gamma, canyon: { layers } },
  };
  if (s.tap !== false && (drives.length || s.tap)) Object.assign(out, { pokes: [{ targets, run: pour, hover(on) { st.hover = on ? 1 : 0; place(); } }], actions: { pour } });
  return out;
}

// ---------------------------------------------------------------- ground: the slot's sand floor, footprints and ripples
export const canyonSidePrint = {
  print(page, book, ground, pal, mask = false) {
    const W = book.width, D = book.depth;
    const box = page === 'near' ? [-W / 2, -D, W / 2, 0] : [-W / 2, 0, W / 2, D];
    return printTexture(box, (g) => {
      if (page === 'near') g.scale(1, -1);
      if (mask) { g.fillStyle = '#000'; g.fillRect(-W / 2, 0, W, D); return; }
      const r = rng(page === 'near' ? 51 : 52), sand = pal.sand || C0.sand;
      g.fillStyle = sand; g.fillRect(-W / 2, 0, W, D);
      // wind ripples, and a trodden lane down the gutter
      for (let i = 0; i < 60; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,236,215,0.16)' : 'rgba(140,60,40,0.07)'; g.beginPath(); g.ellipse(-W / 2 + r() * W, r() * D, 0.04 + r() * 0.1, 0.02 + r() * 0.05, r() * 3, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(150,70,45,0.16)'; g.lineWidth = 0.0025;
      for (let k = 0; k < 40; k++) { const u = r() * D, x0 = -W / 2 + r() * W; g.beginPath(); for (let x = 0; x < 0.2; x += 0.01) g.lineTo(x0 + x, u + 0.006 * Math.sin(x * 40)); g.stroke(); }
      const lane = g.createLinearGradient(0, 0, 0, 0.14); lane.addColorStop(0, 'rgba(255,240,222,0.35)'); lane.addColorStop(1, 'rgba(255,240,222,0)');
      g.fillStyle = lane; g.fillRect(-W / 2, 0, W, 0.14);
      // footprints along the lane
      g.fillStyle = 'rgba(130,60,40,0.16)';
      for (let x = -W / 2 + 0.05; x < W / 2; x += 0.05 + r() * 0.03) { const u = 0.03 + r() * 0.07; g.beginPath(); g.ellipse(x, u, 0.009, 0.005, 0.2, 0, 7); g.fill(); }
    }, mask ? 250 : 1000, 2048);
  },
};

// ---------------------------------------------------------------- utv: an off-road side-by-side on the desert above the canyon
// One V-fold layer: a low berm of red dirt with sage brush (and a small juniper, `juniper: x`) on both halves; the
// buggy, printed in side view (roll cage, seats, knobby tyres caked in red dirt), stands in a slit along one half.
// On its own it idles (the body shivers on its springs) and drives slowly out and back, turning at the ends; pull the
// tab at the reader's edge and you drive it on, a slit's length a pull; it stays where you leave it. Night: headlight and tail light.
const UTV0 = { utvBody: '#3C3F45', utvDark: '#25272B', utvTrim: '#B7382E', dirt: '#B85A36', dirtDark: '#9A4429', dirtLight: '#D07A50', sage: '#97A07A', juniper: '#4F6B4C' };
function utvColors(pal) { const c = {}; for (const k of Object.keys(UTV0)) c[k] = pal[k] || UTV0[k]; return c; }
function utvPlan(s) {
  const [a, b] = s.slot || [0.14, 0.86], sc = s.scale ?? 1, R = s.reach ?? [0.92, 0.92];
  const H = 0.15 * sc, berm = s.berm ?? 0.035, jun = s.juniper != null ? 0.11 : 0;
  const left = a < 0, jl = s.juniper != null && s.juniper < 0;
  return { a, b, sc, R, H, berm, left, height: [Math.max(berm + 0.02, left ? H : 0, jl ? jun : 0) + 0.01, Math.max(berm + 0.02, left ? 0 : H, !jl ? jun : 0) + 0.01] };
}
function utvDeclare(s, book) {
  const { theta, gamma } = vAngles(s, book), P = utvPlan(s), sn = Math.sin(theta);
  const slots = [{ page: P.left ? 'far' : 'near', u0: Math.min(Math.abs(P.a), Math.abs(P.b)) * sn, u1: Math.max(Math.abs(P.a), Math.abs(P.b)) * sn, x0: -0.75, x1: 0.75 }];
  if (s.tab) slots.push({ page: s.tab.page || (P.left ? 'far' : 'near'), u0: (s.tab.u ?? 0.5) - 0.03, u1: (s.tab.u ?? 0.5) + 0.03, x0: -0.87, x1: -0.55 });
  return { vlayers: [{ name: s.id || 'utv', x0: s.x0, theta, gamma, reach: P.R.map((v) => v + 0.01), height: P.height }], slots };
}
// the buggy in side view, nose toward +x, wheels on y = 0; returns the group and its two wheels
function* makeUTV(C) {
  const r = 0.027, wx = 0.058, g = new THREE.Group();
  // body: one printed die-cut card (tub, hood, bed, seat backs), mud on its lower edge
  const body = [[-0.09, 0.024], [0.084, 0.024], [0.094, 0.046], [0.082, 0.063], [0.046, 0.07], [0.036, 0.063], [0.012, 0.063], [0.01, 0.096], [-0.004, 0.098], [-0.008, 0.063], [-0.03, 0.063], [-0.032, 0.088], [-0.046, 0.09], [-0.05, 0.068], [-0.09, 0.068]];
  const bb = [-0.1, 0.015, 0.1, 0.105];
  const tex = printTexture(bb, (q) => {
    pathOf(q, body); q.save(); q.clip();
    const gr = q.createLinearGradient(0, 0.024, 0, 0.1); gr.addColorStop(0, mix(C.utvBody, '#000', 0.25)); gr.addColorStop(0.6, C.utvBody); gr.addColorStop(1, mix(C.utvBody, '#FFFFFF', 0.25));
    q.fillStyle = gr; q.fillRect(bb[0], bb[1], bb[2] - bb[0], bb[3] - bb[1]);
    q.fillStyle = C.utvDark; q.fillRect(-0.05, 0.063, 0.062, 0.04); // seat backs
    q.strokeStyle = 'rgba(0,0,0,0.45)'; q.lineWidth = 0.0016; q.strokeRect(-0.028, 0.032, 0.062, 0.028); // door
    q.fillStyle = C.utvTrim; q.fillRect(-0.088, 0.052, 0.04, 0.004); q.fillRect(0.04, 0.052, 0.046, 0.004); // red trim
    q.fillStyle = '#F3EBD6'; q.fillRect(0.084, 0.05, 0.007, 0.007); // headlight
    q.fillStyle = '#C8352C'; q.fillRect(-0.09, 0.056, 0.004, 0.007); // tail light
    // wheel arches and red dirt splashed up the sides
    q.fillStyle = mix(C.utvBody, '#000', 0.45); for (const x of [-wx, wx]) { q.beginPath(); q.arc(x, r, r * 1.25, 0, Math.PI); q.fill(); }
    const md = q.createLinearGradient(0, 0.024, 0, 0.05); md.addColorStop(0, `${C.dirt}DD`); md.addColorStop(1, `${C.dirt}00`); q.fillStyle = md; q.fillRect(bb[0], 0.015, 0.2, 0.04);
    q.restore();
  }, 2600, 512);
  yield;
  const bodyCard = card(polyShape(body), { material: paperMaterial('#fff', { map: tex, noCache: true }), edgeColor: C.utvDark, depth: 0.004, uvBox: bb, curveSegments: 1 });
  g.add(bodyCard);
  // roll cage and roof: one dark die-cut
  const bars = [[0.044, 0.066, 0.03, 0.14], [-0.01, 0.064, -0.012, 0.14], [-0.07, 0.068, -0.074, 0.138]];
  const cage = new THREE.Group();
  for (const [x0, y0, x1, y1] of bars) cage.add(card(capsule(x0, y0, x1, y1, 0.0045), { color: C.utvDark, depth: 0.003, curveSegments: 3 }));
  cage.add(card(roundRect(-0.084, 0.134, 0.04, 0.146, 0.004), { color: C.utvDark, depth: 0.003, curveSegments: 2 }));
  cage.position.z = -0.003; g.add(cage);
  yield;
  // knobby tyres caked in red dirt, grey rims
  const tb = [-r * 1.15, -r * 1.15, r * 1.15, r * 1.15];
  const tt = printTexture(tb, (q) => {
    q.fillStyle = '#1F1F22'; q.beginPath(); q.arc(0, 0, r * 1.1, 0, 7); q.fill();
    q.strokeStyle = mix('#1F1F22', C.dirt, 0.55); q.lineWidth = r * 0.12; q.beginPath(); q.arc(0, 0, r * 0.82, 0.4, 2.6); q.stroke();
    q.fillStyle = '#7A7D83'; q.beginPath(); q.arc(0, 0, r * 0.5, 0, 7); q.fill();
    q.fillStyle = '#4A4C51'; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; q.beginPath(); q.arc(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3, r * 0.07, 0, 7); q.fill(); }
    q.fillStyle = '#2A2B2E'; q.beginPath(); q.arc(0, 0, r * 0.12, 0, 7); q.fill();
  }, 3000, 256);
  const tmat = paperMaterial('#fff', { map: tt, noCache: true });
  const tread = new THREE.Shape();
  for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2, rr = r * (i % 2 ? 0.94 : 1.03); i ? tread.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : tread.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  const wheels = [];
  for (const x of [-wx, wx]) { const w = new THREE.Group(); w.position.set(x, r, 0.006); w.add(card(tread, { material: tmat, edgeColor: '#1F1F22', depth: 0.005, uvBox: tb, curveSegments: 1 })); g.add(w); wheels.push(w); }
  yield;
  const head = glowSprite('#FFE2A8', 0.08); head.position.set(0.096, 0.053, 0.008); g.add(head);
  const tail = glowSprite('#FF5A40', 0.04); tail.position.set(-0.092, 0.06, 0.008); g.add(tail);
  return { g, wheels, r, head, tail };
}
export function* utv(ctx, s) {
  const pal = ctx.palette, C = utvColors(pal), { theta, gamma } = vAngles(s, ctx.book), P = utvPlan(s);
  const frames = layerFrames(s.x0, theta, gamma), parts = [], rr = rng(s.seed ?? 4);
  // the berm: red dirt with sage brush on both halves (a V-fold needs paper on both pages), a gap at the crease
  for (const [sd, sg] of [['left', -1], ['right', 1]]) {
    const R = sg < 0 ? P.R[0] : P.R[1], pts = [[sg * 0.02, -0.003]], prof = [];
    for (let x = 0.02; x <= R + 1e-6; x += 0.02) { const y = P.berm * (0.55 + 0.45 * Math.sin(x * 7 + sg * 2 + rr())) ; prof.push([sg * x, y]); }
    pts.push(...prof, [sg * R, -0.003]);
    const brush = [];
    for (let x = 0.08; x < R - 0.03; x += 0.06 + rr() * 0.09) { const n = 2 + Math.floor(rr() * 3), rad = 0.011 + rr() * 0.01; for (let k = 0; k < n; k++) brush.push([sg * (x + (k - n / 2) * rad * 0.9), P.berm * 0.6 + rr() * 0.008, rad * (0.7 + 0.5 * rr())]); }
    const jun = s.juniper != null && Math.sign(s.juniper) === sg ? s.juniper : null;
    const bb = [sg < 0 ? -R - 0.02 : -0.02, -0.01, sg < 0 ? 0.02 : R + 0.02, 0.14];
    const outline = [...pts];
    // the brush and the juniper are part of the same die-cut: their tops join the berm's outline
    const shape = polyShape(outline), extra = [];
    for (const [x, y, rad] of brush) extra.push(ellipse(x, y + rad * 0.3, rad * 1.2, rad * 0.8));
    if (jun != null) extra.push(polyShape([[jun - 0.03, P.berm * 0.5], [jun - 0.022, 0.05], [jun - 0.012, 0.09], [jun, 0.115], [jun + 0.011, 0.088], [jun + 0.024, 0.048], [jun + 0.03, P.berm * 0.5]]));
    const tex = printTexture(bb, (q) => {
      const gr = q.createLinearGradient(0, 0, 0, P.berm + 0.01); gr.addColorStop(0, C.dirtDark); gr.addColorStop(1, C.dirtLight);
      q.fillStyle = gr; q.fillRect(bb[0], bb[1], bb[2] - bb[0], bb[3] - bb[1]);
      for (let i = 0; i < 160; i++) { q.fillStyle = rr() < 0.5 ? 'rgba(255,220,190,0.25)' : 'rgba(90,30,15,0.18)'; q.beginPath(); q.arc(bb[0] + rr() * (bb[2] - bb[0]), rr() * P.berm, 0.0015 + rr() * 0.002, 0, 7); q.fill(); }
      for (const [x, y, rad] of brush) {
        q.fillStyle = C.sage; q.beginPath(); q.ellipse(x, y + rad * 0.3, rad * 1.2, rad * 0.8, 0, 0, 7); q.fill();
        q.strokeStyle = mix(C.sage, '#FFFFFF', 0.35); q.lineWidth = 0.0012; for (let k = 0; k < 9; k++) { const a = Math.PI * (0.15 + 0.7 * rr()); q.beginPath(); q.moveTo(x, y); q.lineTo(x + Math.cos(a) * rad * 1.1, y + Math.sin(a) * rad * 1.05); q.stroke(); }
      }
      if (jun != null) {
        q.fillStyle = C.juniper; q.beginPath(); q.moveTo(jun - 0.03, P.berm * 0.5); q.lineTo(jun - 0.022, 0.05); q.lineTo(jun - 0.012, 0.09); q.lineTo(jun, 0.115); q.lineTo(jun + 0.011, 0.088); q.lineTo(jun + 0.024, 0.048); q.lineTo(jun + 0.03, P.berm * 0.5); q.closePath(); q.fill();
        q.fillStyle = 'rgba(20,40,20,0.35)'; for (let i = 0; i < 60; i++) { q.beginPath(); q.arc(jun + (rr() - 0.5) * 0.04, P.berm * 0.6 + rr() * 0.07, 0.003, 0, 7); q.fill(); }
      }
    }, 1200, 2048);
    yield;
    const mat = paperMaterial('#fff', { map: tex, noCache: true }), grp = new THREE.Group();
    grp.add(card(shape, { material: mat, edgeColor: C.dirtDark, depth: 0.003, uvBox: bb, curveSegments: 1 }));
    for (const sh of extra) { const m = card(sh, { material: mat, edgeColor: C.sage, depth: 0.003, uvBox: bb, curveSegments: 8 }); m.position.z = -0.002; grp.add(m); }
    yield;
    mergeStatic(grp);
    parts.push(halfPart(grp, frames, sd));
  }
  yield;
  // the buggy in its slit
  const side = P.left ? 'left' : 'right', lo = Math.min(P.a, P.b), hi = Math.max(P.a, P.b), half = 0.1 * P.sc;
  const car = yield* makeUTV(C);
  car.g.scale.setScalar(P.sc);
  const flip = new THREE.Group(); flip.add(car.g);
  const bob = new THREE.Group(); bob.add(flip);
  const slide = new THREE.Group(); slide.add(bob); slide.position.set(0, 0.002, s.z ?? 0.012);
  const proxy = new THREE.Mesh(new THREE.BoxGeometry(0.2 * P.sc, 0.15 * P.sc, 0.03), new THREE.MeshBasicMaterial({ visible: false })); proxy.userData.hitProxy = true;
  const ph = new THREE.Group(); ph.position.y = 0.075 * P.sc; ph.add(proxy); slide.add(ph);
  const cut = new THREE.Mesh(new THREE.PlaneGeometry(hi - lo, 0.0032), new THREE.MeshBasicMaterial({ color: '#2a1a12', transparent: true, opacity: 0.4, depthWrite: false }));
  cut.position.set((lo + hi) / 2, 0.006, 0.0026); cut.renderOrder = 2;
  const holder = new THREE.Group(); holder.add(slide, cut);
  slide.traverse((m) => { if (m.isMesh) m.userData.noAO = true; });
  const blob = aoStrip(-0.085 * P.sc, 0.085 * P.sc, 0.03, 0.4); slide.add(blob);
  parts.push(halfPart(holder, frames, side));
  // the tab drives it: each pull drives it a slit's length on along its way (in to the canyon, round, and back out);
  // it stays where the pull left it while the tab springs back, so every pull does something
  const tab = s.tab ? makePullTab(ctx, { ...s.tab, page: s.tab.page || (P.left ? 'far' : 'near'), color: s.tab.color || pal.utvTab || C.utvTrim, onBegin() { st.p0 = st.p; } }) : null;
  if (tab) parts.push(tab.part);
  const outer = P.left ? lo + half : hi - half, inner = P.left ? hi - half : lo + half, run = Math.abs(outer - inner), speed = s.speed ?? 0.03;
  const st = { p: (s.at ?? 0.2) * 2 * run, p0: 0, x: outer, dir: 1, dist: 0, lamps: 0, open: 1, hover: 0 };
  const toward = Math.sign(inner - outer); // +1: the slit runs from its outer end toward +x
  const placeAt = (p) => { p = ((p % (2 * run)) + 2 * run) % (2 * run); const fwd = p < run; st.x = outer + toward * (fwd ? p : 2 * run - p); st.dir = fwd ? toward : -toward; };
  placeAt(st.p);
  const apply = () => { slide.position.x = st.x; flip.rotation.y = st.dir > 0 ? 0 : Math.PI; };
  apply();
  ctx.lamp((v) => { st.lamps = v; car.head.material.opacity = 0.95 * v; car.tail.material.opacity = 0.8 * v; });
  const targets = [proxy]; car.g.traverse((m) => { if (m.isMesh) targets.push(m); });
  return {
    parts, targets,
    dynamic(sp) { st.open = pageLight(sp); },
    proxies: [{ mesh: ph, size: 0.14 * P.sc }, ...(tab ? tab.proxies : [])],
    drag: tab ? tab.drag : undefined,
    nudge: tab ? () => tab.nudge() : undefined,
    actions: { drive(k = 0.5) { st.p = k * run; placeAt(st.p); apply(); } }, // k: 0 the slit's outer end, 1 the canyon end
    tick(t, dt, loops) {
      let moved = 0;
      const tb = tab ? tab.tick(dt) : false;
      if (tab?.pulling) st.p = st.p0 + tab.stroke * run;
      else if (loops) st.p += dt * speed;
      const x0 = st.x; placeAt(st.p + (tab && !tab.pulling ? tab.stroke * run : 0)); moved = Math.abs(st.x - x0);
      st.dist += moved;
      for (const w of car.wheels) w.rotation.z = -st.dist / (car.r * P.sc);
      // the engine idles: the body shivers on its springs, more as it rolls
      if (loops) { bob.position.y = 0.0012 * Math.sin(t * 23) + (moved > 0 ? 0.0015 * Math.sin(t * 9) : 0); bob.rotation.z = 0.01 * Math.sin(t * 3.1) * (moved > 0 ? 1 : 0.3); }
      apply();
      return tb || moved > 1e-5 ? 'fast' : loops ? 'draw' : false;
    },
  };
}

export const declares6 = { slotCanyon: canyonDeclare, utv: utvDeclare };
