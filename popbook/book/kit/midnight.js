// Kit, part 6: New Year's Eve over a city waterfront (Lights Up, the finale page).
//   fireworks  up to four V-fold layers in one piece, back to front:
//     city    a skyline across the water (blocks of kind box, stepped, crown, slant, spire, pyramid, hill, coit,
//             sutro), printed windows that light at night, red beacons, light streaks on the water
//     show    the fireworks: die-cut paper starbursts (chrys, peony, willow, ring), launched from barges on a
//             strip of water. Tap a spot in the sky or a barge: a shell climbs on a paper streamer, the burst
//             blooms and fades. By day the same tap sends a flock of gulls wheeling up off the water. At night bursts go off on their own,
//             glow, throw coloured light on the scene and lay their reflections on the water.
//     bridge  a double suspension span with a centre anchorage on the crease: X-braced silver towers, a main
//             cable with suspenders, traffic crossing (head and tail lights at night), beacons, and at night a
//             light pattern running along the suspenders
//     crowd   the near promenade: a railing, lamp posts, a sidewalk post clock and people seen from behind,
//             looking up. Pull the tab at the reader's edge (or tap the clock): the second hand ticks down the
//             last ten seconds; at twelve the finale fires every burst (by day: noon, every gull goes up), the barges spray, the crowd
//             cheers. The tab springs back; every pull plays the countdown again.
import * as THREE from 'three';
import { card, polyShape, printTexture, paperMaterial, aoStrip, glowSprite, glowTexture } from '../engine/paper.js';
import { sstep, popDepth, pageLight } from '../engine/motion.js';
import { vAngles } from './panorama.js';
import { mergeStatic, ellipse, capsule, rng } from './filoli.js';
import { makePullTab } from './panorama2.js';

function layerFrames(x0, theta, gamma) {
  const f = { right: new THREE.Matrix4(), left: new THREE.Matrix4() };
  let sp0 = null, phi0 = null;
  return (sp) => { if (sp !== sp0 || sp.phi !== phi0) { sp.vlayer(x0, theta, gamma, f); sp0 = sp; phi0 = sp.phi; } return f; };
}
// a half of a V-fold layer; its depth (things set off the paper, the light pools lying in front of it) folds flat
// with the book (popDepth)
const squashZ = new THREE.Matrix4();
const halfPart = (obj, frames, side, extra = {}) => ({ obj, frame: (sp, m) => m.copy(frames(sp)[side]).multiply(squashZ.makeScale(1, 1, popDepth(sp))), ...extra });
const noAO = (obj) => { obj.traverse((m) => { if (m.isMesh) m.userData.noAO = true; }); return obj; };
const rect = (x0, y0, x1, y1) => polyShape([[Math.min(x0, x1), y0], [Math.max(x0, x1), y0], [Math.max(x0, x1), y1], [Math.min(x0, x1), y1]]);
const strip = (ax, ay, bx, by, w) => {
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-6, nx = (-dy / L) * w / 2, ny = (dx / L) * w / 2;
  return polyShape([[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]]);
};
const hash = (n, seed) => { const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return v - Math.floor(v); };
const SIDES = ['left', 'right'];
const sideOf = (x) => (x < 0 ? 'left' : 'right');
// an additive light lying on the page in front of a layer (a pool, a reflection), centred at x, from z0 to z1
let TILT = 0; // set per build: the half's hinge angle away from square to the gutter
function pagePool(color, x, w, z0, z1, opacity = 0) {
  const geo = new THREE.PlaneGeometry(w, z1 - z0); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, (z0 + z1) / 2);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: glowTexture(), color: new THREE.Color(color), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.position.set(x, 0.0016, 0); m.rotation.y = (x < 0 ? -1 : 1) * TILT; m.renderOrder = 3;
  return m;
}
// a paper material that can fade and glow (bursts, streamers, sprays)
function fadeMat(color, glow = true) {
  const m = paperMaterial(color, { noCache: true });
  m.transparent = true; m.opacity = 1;
  if (glow) m.emissive.set(color);
  return m;
}
const flatCard = (shapes, mat, depth = 0.002) => { const c = card(shapes, { material: mat, edgeMaterial: mat, depth, bevel: 0.0004, curveSegments: 6, castShadow: false }); c.receiveShadow = false; return c; };

// ---------------------------------------------------------------- the plan, shared by declare and build
const DEF = {
  city: { x0: 0.34, reach: [0.92, 0.92] },
  show: { x0: 0.14, reach: [0.8, 0.8] },
  bridge: { x0: -0.12, reach: [0.88, 0.88] },
  crowd: { x0: -0.44, reach: [0.62, 0.78] },
};
const DEFAULT_BURSTS = [
  { x: -0.4, y: 0.4, r: 0.085, kind: 'chrys', colors: ['#8C95F7', '#D6D9FF', '#FFFFFF'] },
  { x: -0.18, y: 0.5, r: 0.09, kind: 'peony', colors: ['#F6F2E6', '#F3D79A', '#FFF6E0'] },
  { x: 0.2, y: 0.46, r: 0.08, kind: 'chrys', colors: ['#EC5A4C', '#FFFFFF', '#FFD0C0'] },
  { x: 0.48, y: 0.36, r: 0.08, kind: 'willow', colors: ['#F3B65A', '#FFDA8C', '#FFF1C9'] },
];
function blockList(c) { return (c?.blocks || []).map((b) => (Array.isArray(b) ? { x: b[0], w: b[1], h: b[2], kind: b[3], row: b[4] ?? 1 } : { row: 1, ...b })); }
function plan(s) {
  const city = s.city ? { ...DEF.city, ...s.city } : null;
  const show = { ...DEF.show, ...(s.show || {}) };
  const bridge = s.bridge ? { ...DEF.bridge, ...s.bridge } : null;
  const crowd = s.crowd ? { ...DEF.crowd, ...s.crowd } : null;
  show.bursts = show.bursts || DEFAULT_BURSTS; show.barges = show.barges || [-0.34, 0.34]; show.water = show.water ?? 0.026;
  if (city) city.list = blockList(city);
  if (bridge) { bridge.towers = bridge.towers || [0.27, 0.62]; bridge.towerH = bridge.towerH ?? 0.4; bridge.deckH = bridge.deckH ?? 0.095; }
  if (crowd) { crowd.people = crowd.people || []; crowd.lamps = crowd.lamps || []; }
  const H = {};
  if (city) {
    H.city = [0.03, 0.03];
    for (const b of city.list) { if (b.x - b.w / 2 < 0) H.city[0] = Math.max(H.city[0], b.h + 0.004); if (b.x + b.w / 2 > 0) H.city[1] = Math.max(H.city[1], b.h + 0.004); }
  }
  H.show = [show.water + 0.01, show.water + 0.01];
  for (const x of show.barges) { const i = x < 0 ? 0 : 1; H.show[i] = Math.max(H.show[i], show.fountain ?? 0.14); }
  for (const b of show.bursts) { const i = b.x < 0 ? 0 : 1; H.show[i] = Math.max(H.show[i], b.y + b.r * 1.12); }
  if (bridge) H.bridge = [bridge.towerH + 0.016, bridge.towerH + 0.016];
  if (crowd) {
    H.crowd = [0.075, 0.075];
    for (const l of crowd.lamps) { const i = l.x < 0 ? 0 : 1; H.crowd[i] = Math.max(H.crowd[i], (l.h ?? 0.25) + 0.03); }
    if (crowd.clock) { const c = crowd.clock, i = c.x < 0 ? 0 : 1; H.crowd[i] = Math.max(H.crowd[i], (c.h ?? 0.2) + (c.r ?? 0.042) + 0.026); }
    for (const p of crowd.people) { const i = p.x < 0 ? 0 : 1; H.crowd[i] = Math.max(H.crowd[i], (p.h ?? 0.17) * 1.12); }
  }
  return { city, show, bridge, crowd, H };
}
function fireworksDeclare(s, book) {
  const { theta, gamma } = vAngles(s, book), p = plan(s), vlayers = [];
  for (const name of ['city', 'show', 'bridge', 'crowd']) if (p[name]) vlayers.push({ name, x0: p[name].x0, theta, gamma, reach: p[name].reach, height: p.H[name] });
  const t = s.tab || {};
  return { vlayers, slots: [{ page: t.page || 'near', u0: (t.u ?? 0.5) - 0.03, u1: (t.u ?? 0.5) + 0.03, x0: -0.87, x1: -0.55 }] };
}
function footShades(parts, frames, reach, strength = 0.22) {
  for (const [side, a, b] of [['left', -reach[0], 0], ['right', 0, reach[1]]]) {
    const g = new THREE.Group(); const st = aoStrip(a, b, 0.045, strength); st.position.z = -0.006; g.add(st);
    parts.push(halfPart(g, frames, side, { ao: true }));
  }
}

// ---------------------------------------------------------------- the city: a skyline in two laminated rows
function silhouette(b) {
  const { x, w, h, kind } = b, hw = w / 2;
  return (X) => {
    const d = X - x, a = Math.abs(d);
    if (a > hw) return -1;
    switch (kind) {
      case 'stepped': return a < hw * 0.55 ? h : h * 0.8;
      case 'crown': { const r = hw * 0.96, top = h - r * 1.45; return a > r ? top - 0.004 : top + 1.45 * Math.sqrt(r * r - d * d); }
      case 'pyramid': return Math.max(0.03, h * (1 - a / hw) ** 1.1);
      case 'slant': return h - ((d / hw + 1) / 2) * w * 0.7;
      case 'spire': return a < 0.0022 ? h : h * 0.84;
      case 'hill': return h * Math.cos((d / hw) * Math.PI / 2) ** 2;
      case 'coit': return a < 0.008 ? h : h * 0.62 * Math.cos((d / hw) * Math.PI / 2) ** 2;
      case 'sutro': { const hill = h * 0.42 * Math.cos((d / hw) * Math.PI / 2) ** 2; if (a < 0.0026) return h; if (Math.abs(a - 0.014) < 0.0022) return Math.max(hill, h * 0.92); return hill; }
      default: return h;
    }
  };
}
function breaks(b) {
  const { x, w, kind } = b, e = 1e-4, out = [x - w / 2 - e, x - w / 2 + e, x + w / 2 - e, x + w / 2 + e];
  const add = (d) => out.push(x - d - e, x - d + e, x + d - e, x + d + e);
  if (kind === 'spire') add(0.0022);
  if (kind === 'coit') add(0.008);
  if (kind === 'sutro') { add(0.0026); add(0.014 - 0.0022); add(0.014 + 0.0022); }
  if (kind === 'stepped') add(w / 2 * 0.55);
  return out;
}
const FRONT = ['#E2DCCF', '#C9CFD6', '#D8CFBF', '#B8C2CD', '#EDE8DC', '#CDC3B3', '#A9B5C3'];
const BACK = ['#AEB9C7', '#B9C2CE', '#A3AEBD'];
const HILL = ['#8C9C8B', '#97A595'];
function buildCity(ctx, C, frames, parts, lamps) {
  const pal = ctx.palette, halves = { left: new THREE.Group(), right: new THREE.Group() };
  const [RL, RR] = C.reach, base = C.base ?? 0.02, beacons = [], streaks = [];
  for (const row of [0, 1]) {
    const blocks = C.list.filter((b) => b.row === row);
    if (!blocks.length) continue;
    const sils = blocks.map(silhouette);
    const Hmax = Math.max(...blocks.map((b) => b.h)) + 0.01;
    const box = [-RL, 0, RR, Hmax];
    const heightAt = (X) => { let y = row ? base : 0.004; for (const f of sils) y = Math.max(y, f(X)); return y; };
    const colorOf = (b, i) => b.color || (['hill', 'coit', 'sutro'].includes(b.kind) ? HILL[i % 2] : row ? FRONT[i % FRONT.length] : BACK[i % BACK.length]);
    const lit = (b) => !['hill', 'coit', 'sutro'].includes(b.kind);
    const winRows = (b, f, fn) => { for (let y = 0.016; ; y += 0.0125) { let any = false; for (let xx = b.x - b.w / 2 + 0.006; xx < b.x + b.w / 2 - 0.007; xx += 0.0092) { if (y < f(xx) - 0.012 && y < f(xx + 0.0045) - 0.012) { fn(xx, y); any = true; } } if (!any && y > 0.05) break; } };
    const tex = printTexture(box, (g) => {
      g.fillStyle = row ? (pal.cityBase || '#B9B2A4') : BACK[0]; g.fillRect(box[0], 0, box[2] - box[0], Hmax);
      blocks.forEach((b, i) => {
        const f = sils[i]; g.fillStyle = colorOf(b, i); g.beginPath(); g.moveTo(b.x - b.w / 2, 0);
        for (let X = b.x - b.w / 2; X <= b.x + b.w / 2 + 1e-6; X += 0.001) g.lineTo(X, Math.max(0, f(Math.min(X, b.x + b.w / 2 - 1e-5))));
        g.lineTo(b.x + b.w / 2, 0); g.closePath(); g.fill();
        if (lit(b)) {
          g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(b.x - b.w / 2, 0, b.w * 0.3, b.h * 0.95); // the lit face
          g.fillStyle = row ? 'rgba(38,52,70,0.3)' : 'rgba(60,72,90,0.2)';
          winRows(b, f, (xx, y) => g.fillRect(xx, y, 0.0046, 0.0066));
        } else { // hills: printed houses and trees
          const r = rng(7 + i);
          for (let k = 0; k < b.w * 260; k++) { const xx = b.x - b.w / 2 + r() * b.w, yy = r() * f(xx) * 0.85; g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(40,60,50,0.18)'; g.fillRect(xx, yy, 0.004, 0.003); }
        }
      });
      if (row) { g.fillStyle = 'rgba(40,40,40,0.25)'; g.fillRect(box[0], 0, box[2] - box[0], 0.006); }
    }, 1400, 2048);
    const glow = printTexture(box, (g) => {
      g.fillStyle = '#000'; g.fillRect(box[0], 0, box[2] - box[0], Hmax);
      let n = 0;
      blocks.forEach((b, i) => {
        const f = sils[i];
        if (lit(b)) {
          const cool = hash(i, 4) > 0.55;
          winRows(b, f, (xx, y) => { if (hash(n++, row + 3) > (row ? 0.3 : 0.4)) { g.fillStyle = cool ? '#DDE6FF' : '#FFD9A0'; g.fillRect(xx, y, 0.0046, 0.0066); } });
          if (b.kind === 'crown') { g.fillStyle = '#F4F6FF'; g.beginPath(); for (let X = b.x - b.w / 2; X <= b.x + b.w / 2; X += 0.001) g.lineTo(X, f(X)); for (let X = b.x + b.w / 2; X >= b.x - b.w / 2; X -= 0.001) g.lineTo(X, f(X) - 0.03); g.fill(); }
        } else {
          const r = rng(11 + i); g.fillStyle = '#FFD79A';
          for (let k = 0; k < b.w * 140; k++) { const xx = b.x - b.w / 2 + r() * b.w, yy = r() * f(xx) * 0.8; g.fillRect(xx, yy, 0.0028, 0.0028); }
        }
      });
      if (row) { g.fillStyle = '#FFE2AE'; for (let X = box[0] + 0.004; X < box[2]; X += 0.011) g.fillRect(X, 0.009, 0.004, 0.003); } // the waterfront's lamps
    }, 900, 2048);
    const mat = paperMaterial('#fff', { map: tex, emissiveMap: glow, emissive: '#ffffff' });
    lamps.push((k) => {
      mat.emissiveIntensity = (row ? 1.6 : 1.0) * k;
      const d = row ? [0.6, 0.55, 0.4] : [0.7, 0.64, 0.48];
      mat.color.setRGB(1 - d[0] * k, 1 - d[1] * k, 1 - d[2] * k);
    });
    const xs = new Set();
    for (let X = -RL; X <= RR + 1e-9; X += 0.0025) xs.add(+X.toFixed(5));
    for (const b of blocks) for (const X of breaks(b)) xs.add(X);
    const sorted = [...xs].sort((p, q) => p - q);
    for (const [side, a, z] of [['left', -RL, 0], ['right', 0, RR]]) {
      const pts = [[a, 0]];
      for (const X of sorted) if (X >= a && X <= z) pts.push([X, heightAt(X)]);
      pts.push([z, heightAt(z)], [z, 0]);
      const m = card(polyShape(pts), { material: mat, edgeColor: row ? '#C8C1B3' : BACK[0], depth: 0.004, uvBox: box, curveSegments: 1 });
      m.position.z = row ? 0 : -0.0075;
      halves[side].add(m);
    }
    for (const b of blocks) {
      if (b.kind === 'pyramid' || b.kind === 'spire' || b.kind === 'sutro' || b.beacon) { const s = glowSprite('#FF4B3A', 0.035); s.position.set(b.x, b.h + 0.004, 0.006); halves[sideOf(b.x)].add(s); beacons.push(s); }
      if (row && lit(b) && b.h > 0.15) streaks.push(b);
    }
  }
  // light streaks on the water in front of the city (night)
  const strk = [];
  streaks.forEach((b, i) => {
    const m = pagePool(hash(i, 8) > 0.4 ? '#FFD9A0' : '#DDE6FF', b.x, b.w * 0.45, 0.008, 0.12 + 0.04 * hash(i, 2));
    halves[sideOf(b.x)].add(m); strk.push(m);
  });
  ctx.beacons.push(...beacons);
  lamps.push((k) => { for (const m of strk) m.material.opacity = 0.3 * k; });
  for (const side of SIDES) { mergeStatic(halves[side]); parts.push(halfPart(halves[side], frames, side)); }
  footShades(parts, frames, C.reach, 0.2);
}

// ---------------------------------------------------------------- the bursts: die-cut paper starbursts
function ray(a, r0, r1, w0, w1) {
  const c = Math.cos(a), s = Math.sin(a), px = -s, py = c;
  return polyShape([[c * r0 + px * w0 / 2, s * r0 + py * w0 / 2], [c * r1 + px * w1 / 2, s * r1 + py * w1 / 2], [c * r1 - px * w1 / 2, s * r1 - py * w1 / 2], [c * r0 - px * w0 / 2, s * r0 - py * w0 / 2]]);
}
function star(n, ro, ri, rot = 0) { const pts = []; for (let i = 0; i < n * 2; i++) { const a = rot + (i * Math.PI) / n, r = i % 2 ? ri : ro; pts.push([Math.cos(a) * r, Math.sin(a) * r]); } return polyShape(pts); }
function ringOf(n, r, dr, rot = 0) { const out = []; for (let i = 0; i < n; i++) { const a = rot + (i / n) * Math.PI * 2; out.push(ellipse(Math.cos(a) * r, Math.sin(a) * r, dr, dr)); } return out; }
function burstShapes(kind, R) {
  const L1 = [], L2 = [];
  if (kind === 'peony') {
    L1.push(...ringOf(30, R * 0.98, R * 0.036), ...ringOf(22, R * 0.8, R * 0.032, 0.14), ...ringOf(15, R * 0.62, R * 0.03, 0.2));
    L2.push(star(16, R * 0.47, R * 0.36));
  } else if (kind === 'willow') {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + 0.1; let px = Math.cos(a) * R * 0.16, py = Math.sin(a) * R * 0.16;
      for (let k = 1; k <= 7; k++) {
        const t = k / 7, nx = Math.cos(a) * R * (0.16 + 0.84 * t), ny = Math.sin(a) * R * (0.16 + 0.84 * t) - R * 0.42 * t * t;
        L1.push(strip(px, py, nx, ny, R * (0.04 - 0.022 * t))); px = nx; py = ny;
      }
      L1.push(ellipse(px, py, R * 0.03, R * 0.03));
    }
    for (let i = 0; i < 10; i++) L2.push(ray((i / 10) * Math.PI * 2, R * 0.06, R * 0.4, R * 0.07, R * 0.024));
  } else if (kind === 'ring') {
    for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; L1.push(ray(a, R * 0.74, R * 0.98, R * 0.05, R * 0.03)); const d = ellipse(Math.cos(a + 0.14) * R * 1.05, Math.sin(a + 0.14) * R * 1.05, R * 0.026, R * 0.026); L1.push(d); }
    for (let i = 0; i < 10; i++) L2.push(ray((i / 10) * Math.PI * 2 + 0.3, R * 0.08, R * 0.5, R * 0.07, R * 0.022));
  } else { // chrysanthemum
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; L1.push(ray(a, R * 0.26, R * 0.97, R * 0.05, R * 0.016)); L1.push(ellipse(Math.cos(a) * R * 1.04, Math.sin(a) * R * 1.04, R * 0.03, R * 0.03)); }
    for (let i = 0; i < 13; i++) L2.push(ray((i / 13) * Math.PI * 2 + 0.12, R * 0.08, R * 0.6, R * 0.075, R * 0.024));
  }
  return { L1, L2, L3: [star(8, R * 0.16, R * 0.07, 0.2)] };
}
function makeBurst(b) {
  const R = b.r, [c1, c2, c3] = b.colors || ['#FFFFFF', '#F3D79A', '#FFFFFF'];
  const g = new THREE.Group(); g.position.set(b.x, b.y, 0.014);
  const bloom = new THREE.Group(); g.add(bloom);
  const nightSet = new THREE.Group(); bloom.add(nightSet);
  const sh = burstShapes(b.kind, R);
  const nightMats = [fadeMat(c1), fadeMat(c2), fadeMat(c3)];
  const outer = flatCard(sh.L1, nightMats[0]); const mid = flatCard(sh.L2, nightMats[1]); mid.position.z = 0.0022;
  const core = flatCard(sh.L3, nightMats[2]); core.position.z = 0.0042;
  const outerG = new THREE.Group(); outerG.add(outer);
  nightSet.add(outerG, mid, core);
  const glow = glowSprite(c1, R * 2.6); glow.position.z = -0.004; g.add(glow);
  const flash = glowSprite('#FFFFFF', R * 1.7); flash.position.z = 0.006; g.add(flash);
  g.visible = false;
  return { b, g, bloom, nightSet, outerG, nightMats, glow, flash, age: -1, wait: 0, mode: 'night', color: new THREE.Color(c1) };
}
// timings (s): the climb, the bloom, the hold, the fade
const NIGHT_T = { rise: 0.55, bloom: 0.42, hold: 1.25, fade: 1.15 };
const backOut = (t) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2; };

function buildShow(ctx, S, frames, parts, lamps, st) {
  const pal = ctx.palette, halves = { left: new THREE.Group(), right: new THREE.Group() }, stat = { left: new THREE.Group(), right: new THREE.Group() };
  for (const side of SIDES) halves[side].add(stat[side]);
  const [RL, RR] = S.reach, wh = S.water;
  // the strip of water the barges float on (a V-fold needs paper on both halves)
  const wbox = [-RL, 0, RR, wh + 0.01];
  const wtex = printTexture(wbox, (g) => {
    g.fillStyle = pal.showWater || pal.bay || '#3D6B9C'; g.fillRect(wbox[0], 0, wbox[2] - wbox[0], wbox[3]);
    g.strokeStyle = pal.foam || '#E8EEF2'; g.globalAlpha = 0.6; g.lineWidth = 0.0026; g.beginPath();
    for (let x = wbox[0]; x <= wbox[2]; x += 0.004) g.lineTo(x, wh - 0.008 + 0.003 * Math.sin(x * 60));
    g.stroke(); g.globalAlpha = 1;
  }, 1100, 2048);
  const wmat = paperMaterial('#fff', { map: wtex });
  for (const [side, a, z] of [['left', -RL, 0], ['right', 0, RR]]) {
    const pts = [[a, 0]]; for (let x = a; x <= z + 1e-9; x += 0.006) pts.push([x, wh + 0.004 * Math.sin(x * 38 + 1)]); pts.push([z, 0]);
    stat[side].add(card(polyShape(pts), { material: wmat, edgeColor: pal.showWater || pal.bay || '#3D6B9C', depth: 0.004, uvBox: wbox, curveSegments: 1 }));
  }
  // the barges: a dark deck with racks of mortar tubes and a red mast light
  const barges = S.barges.map((x, i) => {
    const side = sideOf(x), grp = new THREE.Group(); grp.position.set(x, 0.004, 0.012);
    grp.add(card(polyShape([[-0.064, 0], [0.064, 0], [0.072, 0.016], [-0.072, 0.016]]), { color: pal.barge || '#3B3F45', depth: 0.004, curveSegments: 1 }));
    for (let k = 0; k < 4; k++) { const r = card(rect(-0.05 + k * 0.027, 0.016, -0.034 + k * 0.027, 0.03), { color: pal.bargeRack || '#7A6A58', depth: 0.003, curveSegments: 1 }); r.position.z = 0.001; grp.add(r); }
    const mast = card(rect(0.054, 0.016, 0.057, 0.05), { color: '#2B2E33', depth: 0.002, curveSegments: 1 }); grp.add(mast);
    const lamp = glowSprite('#FF5A40', 0.03); lamp.position.set(0.0555, 0.052, 0.003); grp.add(lamp);
    // the finale's spray: gold sparks at night, a fireboat's water fan by day
    const fanMat = fadeMat('#FFD27A');
    const rays = []; for (let k = 0; k < 11; k++) { const a = -0.75 + (k / 10) * 1.5, L = 0.08 + 0.04 * Math.cos(a * 2.2); rays.push(strip(0, 0.03, Math.sin(a) * L, 0.03 + Math.cos(a) * L, 0.0032)); }
    const fan = flatCard(rays, fanMat); fan.position.z = 0.004; fan.visible = false; grp.add(fan);
    const fanGlow = glowSprite('#FFC86A', 0.16); fanGlow.position.set(0, 0.08, 0.002); grp.add(fanGlow);
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.03), new THREE.MeshBasicMaterial({ visible: false })); proxy.userData.hitProxy = true;
    const ph = new THREE.Group(); ph.position.y = 0.025; ph.add(proxy); grp.add(ph);
    halves[side].add(noAO(grp));
    const targets = [proxy]; grp.traverse((m) => { if (m.isMesh && m !== fan) targets.push(m); });
    return { x, side, grp, lamp, fan, fanMat, fanGlow, ph, targets, next: 0 };
  });
  lamps.push((k) => { for (const bg of barges) bg.lamp.material.opacity = 0.85 * k; });
  // bursts, each with a streamer from its half's nearest barge and a reflection on the water
  const bursts = S.bursts.map((b, i) => {
    const B = makeBurst(b), side = sideOf(b.x);
    const from = barges.filter((q) => q.side === side).sort((p, q) => Math.abs(p.x - b.x) - Math.abs(q.x - b.x))[0] || { x: b.x * 0.5 };
    B.side = side; B.i = i;
    B.from = [from.x + (hash(i, 5) - 0.5) * 0.06, 0.04];
    const dx = b.x - B.from[0], dy = b.y - B.from[1]; B.len = Math.hypot(dx, dy);
    const trailMat = fadeMat('#FFE6A8');
    const trail = new THREE.Group(); trail.position.set(B.from[0], B.from[1], 0.013); trail.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
    const wig = []; for (let k = 0; k < 12; k++) wig.push(strip(0.0035 * Math.sin(k * 1.9), k / 12, 0.0035 * Math.sin((k + 1) * 1.9), (k + 1) / 12, 0.0032));
    const tcard = flatCard(wig, trailMat, 0.0015); trail.add(tcard); trail.visible = false;
    const head = glowSprite('#FFF0C8', 0.05); head.position.z = 0.016; halves[side].add(head);
    B.trail = trail; B.trailMat = trailMat; B.tcard = tcard; B.head = head;
    B.refl = pagePool(b.colors?.[0] || '#FFFFFF', b.x, b.r * 0.9, 0.015, S.reflect ?? 0.2);
    halves[side].add(B.g, trail, B.refl);
    // a fingertip zone in the sky: tap there and this burst goes off
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(b.r * 2.2, b.r * 2.2, 0.01), new THREE.MeshBasicMaterial({ visible: false })); proxy.userData.hitProxy = true;
    const ph = new THREE.Group(); ph.position.set(b.x, b.y, 0.02); ph.add(proxy); halves[side].add(ph);
    B.proxy = proxy;
    return B;
  });
  // the show lights the scene: one coloured light per half, following the bursts
  const lights = {};
  for (const side of SIDES) {
    const own = bursts.filter((q) => q.side === side), cx = own.length ? own.reduce((a, q) => a + q.b.x, 0) / own.length : (side === 'left' ? -0.3 : 0.3);
    const L = new THREE.PointLight('#ffffff', 0, 1.3, 1.5); L.position.set(cx, 0.4, 0.22); halves[side].add(L); lights[side] = L;
  }
  mergeStatic(stat.left); mergeStatic(stat.right);
  for (const side of SIDES) parts.push(halfPart(halves[side], frames, side, { noFit: true }));
  footShades(parts, frames, S.reach, 0.16);
  // a static, fitted copy of the water strip's extent so the camera frames the layer's foot (the bursts stay out of the fit)
  for (const side of SIDES) { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(side === 'left' ? RL : RR, wh, 0.002), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(side === 'left' ? -RL / 2 : RR / 2, wh / 2, 0); g.add(m); parts.push(halfPart(g, frames, side)); }

  const fire = (B, wait = 0, quick = false, force = false) => {
    if (st.night <= 0.5 && !force) { launchFlock(B.side, B.b.x); return; } // no fireworks by day: the gulls go up
    B.age = 0; B.held = false; B.release = null; B.wait = wait; B.quick = quick; B.mode = 'night';
    B.g.visible = false; B.trail.visible = false;
    B.T = quick ? { ...NIGHT_T, rise: NIGHT_T.rise * 0.7 } : NIGHT_T;
    B.spin = (hash(B.i, st.fired++) - 0.5) * 0.8;
  };
  // by day: flocks of paper gulls that lift off the water and wheel up and away (two per half, so taps can overlap)
  const gullMats = { body: fadeMat(pal.gullBody || '#F7F5F0', false), wing: fadeMat(pal.gullWing || '#E4E1DA', false), tip: fadeMat(pal.gullTip || '#2E2E2E', false), beak: fadeMat(pal.gullBeak || '#E0A23C', false) };
  const wingShape = () => { const w = new THREE.Shape(); w.moveTo(-0.004, 0); w.quadraticCurveTo(-0.012, 0.018, -0.03, 0.022); w.quadraticCurveTo(-0.016, 0.01, 0.006, 0.002); w.closePath(); return w; };
  const makeGull = () => {
    const g = new THREE.Group(), far = new THREE.Group(), near = new THREE.Group();
    const wf = flatCard([wingShape()], gullMats.wing, 0.0012); wf.scale.set(-0.9, 0.9, 1); far.add(wf); far.position.z = -0.002;
    const body = flatCard([ellipse(0, 0, 0.016, 0.005), ellipse(0.015, 0.003, 0.005, 0.0045)], gullMats.body, 0.0014);
    const beak = flatCard([polyShape([[0.019, 0.003], [0.026, 0.002], [0.019, 0.0015]])], gullMats.beak, 0.001); beak.position.z = 0.0008;
    near.add(flatCard([wingShape()], gullMats.wing, 0.0012), flatCard([polyShape([[-0.024, 0.02], [-0.031, 0.022], [-0.026, 0.017]])], gullMats.tip, 0.0012)); near.position.z = 0.002;
    g.add(far, body, beak, near); g.scale.setScalar(1.5); g.visible = false;
    return { g, far, near, x: 0, y: 0 };
  };
  const flocks = [];
  for (const side of SIDES) for (let f = 0; f < 2; f++) {
    const birds = []; for (let j = 0; j < 7; j++) { const b = makeGull(); halves[side].add(b.g); birds.push(b); }
    flocks.push({ side, birds, age: -1, x: 0 });
  }
  const R = side => side === 'left' ? RL : RR;
  function launchFlock(side, x) {
    const own = flocks.filter((f) => f.side === side), fl = own.find((f) => f.age < 0) || own.sort((p, q) => q.age - p.age)[0];
    fl.age = 0; fl.x = x; fl.seed = st.fired++;
  }
  const FLOCK_T = 4.6;
  const updateFlocks = (dt) => {
    let busy = false;
    for (const fl of flocks) {
      if (fl.age < 0) continue;
      busy = true; fl.age += dt;
      const out = fl.side === 'left' ? -1 : 1, lim = R(fl.side) - 0.03;
      fl.birds.forEach((b, j) => {
        const u = Math.max(0, Math.min(1, (fl.age - j * 0.11) / FLOCK_T));
        if (u <= 0 || u >= 1) { b.g.visible = false; return; }
        const e = sstep(0, 1, u), rad = (0.02 + 0.1 * e) * (0.75 + 0.5 * hash(j, fl.seed)), th = hash(j, fl.seed + 3) * 6.28 + out * 5.2 * u;
        const cx = fl.x + out * 0.14 * e + (j - 3) * 0.012 * (1 - e), cy = 0.05 + 0.5 * e;
        const x = Math.max(-lim, Math.min(lim, cx + rad * Math.cos(th))), y = cy + 0.45 * rad * Math.sin(th);
        const dir = x - b.x >= 0 ? 1 : -1; b.x = x; b.y = y;
        b.g.visible = out * x > 0.015; b.g.position.set(x, y, 0.03 + 0.004 * j);
        const sc = 1.5 * (1 - 0.3 * e); b.g.scale.set(sc * dir, sc, sc);
        const flap = (0.15 + 0.55 * (1 - e)) * Math.sin(fl.age * (16 - 8 * e) + j * 1.3);
        b.near.rotation.z = flap; b.far.rotation.z = -flap * 0.8; b.g.rotation.z = dir * 0.25 * (1 - e);
      });
      const fade = 1 - sstep(0.8, 1, (fl.age - 0.66) / FLOCK_T);
      fl.fade = fade;
      if (fl.age > FLOCK_T + 0.8) { fl.age = -1; for (const b of fl.birds) b.g.visible = false; }
    }
    const f = Math.min(1, ...flocks.filter((q) => q.age >= 0).map((q) => q.fade ?? 1));
    for (const m of Object.values(gullMats)) m.opacity = f;
    return busy;
  };
  const reduced = () => !st.loops;
  const update = (dt) => {
    st.anyHeld = false;
    const k = st.night, sum = { left: 0, right: 0 }, col = { left: new THREE.Color(0, 0, 0), right: new THREE.Color(0, 0, 0) };
    let busy = false;
    for (const B of bursts) {
      if (B.age < 0) continue;
      if (B.held) st.anyHeld = true; else busy = true;
      if (B.wait > 0) { B.wait -= dt; continue; }
      if (B.held && st.loops) { B.release ??= st.t + 0.9 + (B.i % 3) * 0.8; if (st.t >= B.release) { B.held = false; B.release = null; } }
      if (!B.held) B.age += dt;
      const T = B.T, rise = reduced() ? 0 : T.rise, a = B.age, night = B.mode === 'night';
      // the climb: the streamer grows from the barge, a spark at its tip
      if (a < rise) {
        const p = sstep(0, 1, a / rise) * 0.96 + 0.04;
        B.trail.visible = true; B.tcard.scale.set(1, B.len * p, 1); B.trailMat.opacity = night ? 1 : 0.7;
        B.head.position.set(B.from[0] + (B.b.x - B.from[0]) * p, B.from[1] + (B.b.y - B.from[1]) * p, 0.016);
        B.head.material.opacity = night ? 0.9 * k : 0;
        B.g.visible = false; B.refl.material.opacity = 0;
        continue;
      }
      const t = a - rise, end = T.bloom + T.hold + T.fade;
      B.head.material.opacity = 0;
      B.trailMat.opacity = Math.max(0, 1 - t / 0.35) * (night ? 1 : 0.7); B.trail.visible = B.trailMat.opacity > 0.01;
      if (t >= end) { B.age = -1; B.g.visible = false; B.trail.visible = false; B.refl.material.opacity = 0; B.glow.material.opacity = 0; continue; }
      B.g.visible = true;
      const open = t < T.bloom ? backOut(t / T.bloom) : 1, grow = sstep(T.bloom, end, t);
      const s = (night ? 0.22 : 0.3) + (1 - (night ? 0.22 : 0.3)) * open + 0.08 * grow;
      B.bloom.scale.setScalar(Math.max(0.01, s));
      B.bloom.rotation.z = B.spin * (1 - Math.min(1, open));
      const fade = 1 - sstep(T.bloom + T.hold, end, t);
      if (night) {
        B.g.position.y = B.b.y - 0.016 * grow * grow;
        B.outerG.scale.set(1, 1 - 0.08 * grow, 1); B.outerG.position.y = -0.006 * grow;
        B.nightMats.forEach((m, j) => { m.opacity = j === 0 ? fade : Math.max(0, fade * 1.25 - 0.25 * j); m.emissiveIntensity = (0.25 + 0.9 * k) * (0.6 + 0.4 * fade); });
      }
      const env = sstep(0, 0.12, t) * fade;
      B.glow.material.opacity = night ? 0.5 * env * k : 0;
      B.flash.material.opacity = night ? Math.max(0, 1 - t / 0.3) * k : 0;
      B.refl.material.opacity = night ? 0.5 * env * k : 0;
      const wash = night && !B.held ? sstep(0, 0.08, t) * (1 - sstep(0.25, 0.9, t)) : 0;
      if (wash > 0) { sum[B.side] += wash; col[B.side].r += B.color.r * wash; col[B.side].g += B.color.g * wash; col[B.side].b += B.color.b * wash; }
    }
    for (const side of SIDES) {
      const L = lights[side], w = sum[side];
      if (w > 0.001) L.color.setRGB(col[side].r / w, col[side].g / w, col[side].b / w);
      L.intensity = Math.min(0.7, 0.5 * w) * k;
    }
    if (updateFlocks(dt)) busy = true;
    // the finale's sprays
    if (st.spray >= 0) {
      st.spray += dt; const u = st.spray, env = sstep(0, 0.25, u) * (1 - sstep(2.6, 3.4, u)), night = st.night > 0.5;
      for (const bg of barges) {
        bg.fan.visible = env > 0.01;
        bg.fan.scale.set(1, 0.75 + 0.25 * Math.sin(u * 17 + bg.x * 9) * Math.sin(u * 7), 1);
        bg.fanMat.opacity = env; bg.fanMat.color.set(night ? '#FFD27A' : '#EEF4F8'); bg.fanMat.emissive.set(night ? '#FFD27A' : '#000000'); bg.fanMat.emissiveIntensity = 0.9 * st.night;
        bg.fanGlow.material.opacity = 0.7 * env * st.night;
      }
      if (u > 3.5) st.spray = -1;
      busy = true;
    }
    return busy;
  };
  const kill = () => { for (const fl of flocks) { fl.age = -1; for (const b of fl.birds) b.g.visible = false; } for (const B of bursts) { B.age = -1; B.g.visible = false; B.trail.visible = false; B.refl.material.opacity = 0; B.head.material.opacity = 0; } st.spray = -1; for (const bg of barges) bg.fan.visible = false; for (const side of SIDES) lights[side].intensity = 0; };
  // at rest (the book just opened, or reduced motion) the night sky keeps a few bursts standing open, still
  const rest = (S.rest || [0, 1, 2]).map((i) => bursts[i]).filter(Boolean);
  const holdRest = () => { for (const B of rest) { fire(B); B.age = B.T.rise + B.T.bloom + 0.3; B.held = true; } };
  const dropRest = () => { for (const B of bursts) if (B.held) { B.held = false; B.age = -1; B.g.visible = false; B.refl.material.opacity = 0; B.glow.material.opacity = 0; } };
  const idle = (side) => bursts.filter((B) => B.age < 0 && (!side || B.side === side));
  const fromBarge = (bg) => {
    if (st.night <= 0.5) { launchFlock(bg.side, bg.x); return; }
    const own = bursts.filter((B) => B.side === bg.side); if (!own.length) return;
    const free = own.filter((B) => B.age < 0), B = free.length ? free[bg.next++ % free.length] : own.sort((p, q) => q.age - p.age)[0];
    fire(B);
  };
  const finale = () => {
    st.spray = 0;
    if (st.night <= 0.5) { for (const bg of barges) launchFlock(bg.side, bg.x); return; } // noon: every gull goes up, the fireboats spray
    const order = bursts.map((B, i) => [B, hash(i, 21)]).sort((p, q) => p[1] - q[1]);
    order.forEach(([B], j) => fire(B, j * 0.11, true));
  };
  return { bursts, barges, fire, update, kill, idle, fromBarge, finale, holdRest, dropRest };
}

// ---------------------------------------------------------------- the bridge: a double suspension span, anchored on the crease
function buildBridge(ctx, Bd, frames, parts, lamps, st) {
  const pal = ctx.palette;
  const C = { steel: pal.bayBridge || '#B9C0C7', steelDark: pal.bayBridgeDark || '#7F8992', deck: pal.bayDeck || '#8A939C', concrete: pal.pier || '#CFC8BA', cable: pal.cable || '#A3ACB5' };
  const [T1, T2] = Bd.towers, H = Bd.towerH, dT = Bd.deckH, dB = dT - 0.03;
  const halves = { left: new THREE.Group(), right: new THREE.Group() }, beacons = [], cars = [];
  const cableLights = [], ledPts = [];
  for (const side of SIDES) {
    const dir = side === 'left' ? -1 : 1, E = Bd.reach[side === 'left' ? 0 : 1], g = halves[side], X = (x) => dir * x;
    // the deck: a double-deck truss card
    const box = [Math.min(0, X(E)), dB, Math.max(0, X(E)), dT];
    const tex = printTexture(box, (q) => {
      q.fillStyle = C.deck; q.fillRect(box[0], dB, box[2] - box[0], dT - dB);
      q.strokeStyle = C.steelDark; q.lineWidth = 0.0016;
      const ym = (dB + dT) / 2;
      for (const [y0, y1] of [[dB + 0.002, ym], [ym, dT - 0.002]]) { q.beginPath(); for (let x = box[0]; x < box[2]; x += 0.012) { q.moveTo(x, y0); q.lineTo(x + 0.006, y1); q.lineTo(x + 0.012, y0); } q.stroke(); }
      q.lineWidth = 0.0024; q.beginPath(); for (const y of [dB + 0.0015, ym, dT - 0.0015]) { q.moveTo(box[0], y); q.lineTo(box[2], y); } q.stroke();
    }, 1400, 2048);
    g.add(card(rect(0, dB, X(E), dT), { material: paperMaterial('#fff', { map: tex }), edgeColor: C.deck, depth: 0.004, uvBox: box, curveSegments: 1 }));
    const rail = card(rect(0, dT, X(E), dT + 0.0045), { color: C.steelDark, depth: 0.002, curveSegments: 1 }); rail.position.z = 0.009; g.add(rail);
    // towers: two legs, struts and X bracing; a concrete pier at the foot
    const ts = [];
    for (const T of [T1, T2]) {
      const c = X(T), lv = [0.012, dB - 0.004, dT + 0.006, dT + (H - dT) * 0.4, dT + (H - dT) * 0.72, H - 0.006];
      ts.push(rect(c - 0.021, 0.006, c - 0.012, H), rect(c + 0.012, 0.006, c + 0.021, H));
      for (const y of lv) ts.push(rect(c - 0.021, y - 0.0035, c + 0.021, y + 0.0035));
      for (let i = 0; i < lv.length - 1; i++) { if (i === 1) continue; ts.push(strip(c - 0.015, lv[i], c + 0.015, lv[i + 1], 0.003), strip(c + 0.015, lv[i], c - 0.015, lv[i + 1], 0.003)); }
      ts.push(rect(c - 0.025, H - 0.008, c + 0.025, H + 0.005));
      const pier = card(rect(c - 0.032, 0, c + 0.032, 0.03), { color: C.concrete, depth: 0.006, curveSegments: 1 }); pier.position.z = 0.004; g.add(pier);
      const bc = glowSprite('#FF4A3A', 0.032); bc.position.set(c, H + 0.014, 0.008); g.add(bc); beacons.push(bc); ctx.beacons.push(bc);
    }
    const tw = card(ts, { color: C.steel, edgeColor: C.steelDark, depth: 0.005, curveSegments: 1 }); tw.position.z = 0.002; g.add(tw);
    // the centre anchorage on the crease, and the abutment at the far end
    const anch = card(rect(0, 0, X(0.046), dT + 0.07), { color: C.concrete, edgeColor: '#B3AB9C', depth: 0.008, curveSegments: 1 }); anch.position.z = 0.012; g.add(anch);
    const anchCap = card(rect(0, dT + 0.064, X(0.05), dT + 0.074), { color: '#BDB5A6', depth: 0.009, curveSegments: 1 }); anchCap.position.z = 0.012; g.add(anchCap);
    const abut = card(rect(X(E - 0.035), 0, X(E), dT + 0.012), { color: C.concrete, edgeColor: '#B3AB9C', depth: 0.008, curveSegments: 1 }); abut.position.z = 0.012; g.add(abut);
    // the main cable over both towers, and the suspenders hung from it
    const spans = [[0.04, dT + 0.066, T1, H - 0.004, 0.025], [T1, H - 0.004, T2, H - 0.004, H - 0.004 - (dT + 0.02)], [T2, H - 0.004, E - 0.035, dT + 0.016, 0.02]];
    const cy = (x) => { for (const [x1, y1, x2, y2, sag] of spans) if (x >= x1 - 1e-9 && x <= x2 + 1e-9) { const t = (x - x1) / (x2 - x1); return y1 + (y2 - y1) * t - 4 * sag * t * (1 - t); } return dT; };
    const cs = [];
    for (const [x1, , x2] of spans) for (let i = 0; i < 28; i++) { const a = x1 + ((x2 - x1) * i) / 28, b = x1 + ((x2 - x1) * (i + 1)) / 28; cs.push(strip(X(a), cy(a), X(b), cy(b), 0.0038)); }
    const cable = card(cs, { color: C.cable, edgeColor: C.steelDark, depth: 0.003, curveSegments: 1 }); cable.position.z = 0.007; g.add(cable);
    const sus = [], susX = [];
    for (let x = 0.06; x < E - 0.045; x += 0.0165) { if (Math.abs(x - T1) < 0.026 || Math.abs(x - T2) < 0.026) continue; const y = cy(x); if (y - dT < 0.012) continue; sus.push(rect(X(x) - 0.0007, dT, X(x) + 0.0007, y)); susX.push(x); }
    const susp = card(sus, { color: C.cable, depth: 0.0014, bevel: 0.0002, curveSegments: 1 }); susp.position.z = 0.0062; g.add(susp);
    // lights: dots along the cable, and the LEDs on the suspenders (a pattern runs along them at night)
    const cp = []; for (let x = 0.05; x < E - 0.05; x += 0.011) cp.push(X(x), cy(x) + 0.001, 0.0095);
    const lp = [], lx = [];
    for (const x of susX) for (let y = dT + 0.012; y < cy(x) - 0.004; y += 0.0125) { lp.push(X(x), y, 0.0085); lx.push(dir * x, y); }
    const mk = (arr, size, color) => {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
      const cols = new Float32Array(arr.length).fill(1); geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      const m = new THREE.PointsMaterial({ size, map: glowTexture(), color, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
      const p = new THREE.Points(geo, m); p.renderOrder = 4; g.add(p); return p;
    };
    cableLights.push(mk(cp, 0.016, '#FFF2D6'));
    ledPts.push({ pts: mk(lp, 0.012, '#F4F6FF'), lx });
    // traffic: cars ride the top deck in two lanes, out of sight inside the anchorage and the abutment
    mergeStatic(g);
  }
  let ferry = null;
  if (Bd.ferry !== false) {
    const F = { range: Bd.ferry?.range || [0.16, 0.74], z: Bd.ferry?.z ?? 0.075, speed: Bd.ferry?.speed ?? 0.05 }, side = F.range[0] < 0 ? 'left' : 'right';
    const L = 0.12, box = [-L / 2 - 0.002, 0, L / 2 + 0.006, 0.05];
    const hullPts = [[-L / 2, 0.004], [L / 2 - 0.006, 0.004], [L / 2 + 0.006, 0.018], [-L / 2 - 0.002, 0.018]];
    const upper = [[-L / 2 + 0.008, 0.018], [L / 2 - 0.006, 0.018], [L / 2 - 0.012, 0.03], [-L / 2 + 0.012, 0.03]];
    const top = [[-L / 2 + 0.03, 0.03], [L / 2 - 0.022, 0.03], [L / 2 - 0.026, 0.04], [-L / 2 + 0.034, 0.04]];
    const winds = (g, lit) => {
      for (let x = -L / 2 + 0.006; x < L / 2 - 0.01; x += 0.0075) g.fillRect(x, 0.011, 0.0045, 0.004);
      for (let x = -L / 2 + 0.014; x < L / 2 - 0.014; x += 0.0072) g.fillRect(x, 0.022, 0.0042, 0.0045);
      g.fillRect(-L / 2 + 0.036, 0.033, 0.022, 0.004);
    };
    const tex = printTexture(box, (g) => { g.fillStyle = '#F4F2EC'; g.fillRect(box[0], 0, box[2] - box[0], 0.05); g.fillStyle = pal.ferryBand || '#2F4E86'; g.fillRect(box[0], 0.004, box[2] - box[0], 0.0045); g.fillStyle = '#3A4654'; winds(g); }, 6000, 1024);
    const glow = printTexture(box, (g) => { g.fillStyle = '#000'; g.fillRect(box[0], 0, box[2] - box[0], 0.05); g.fillStyle = '#FFDCA0'; winds(g); }, 3000, 512);
    const fm = paperMaterial('#fff', { map: tex, emissiveMap: glow, emissive: '#ffffff', noCache: true });
    const grp = new THREE.Group();
    grp.add(card([polyShape(hullPts), polyShape(upper), polyShape(top)], { material: fm, edgeColor: '#E6E2D8', depth: 0.006, uvBox: box, curveSegments: 1 }));
    const stack = card(rect(-0.006, 0.038, 0.002, 0.047), { color: pal.ferryBand || '#2F4E86', depth: 0.004, curveSegments: 1 }); stack.position.z = -0.001; grp.add(stack);
    const mast = card(rect(0.018, 0.038, 0.0195, 0.056), { color: '#2B2E33', depth: 0.0015, curveSegments: 1 }); grp.add(mast);
    const lights = [glowSprite('#FFF3D6', 0.022), glowSprite('#FFD8A0', 0.1), glowSprite('#FF4A3A', 0.016), glowSprite('#58E08A', 0.016)];
    lights[0].position.set(0.019, 0.058, 0.004); lights[1].position.set(0, 0.022, 0.006); lights[2].position.set(-L / 2 + 0.004, 0.02, 0.006); lights[3].position.set(L / 2, 0.02, 0.006);
    for (const l of lights) grp.add(l);
    const flip = new THREE.Group(); flip.add(grp);
    const holder = new THREE.Group(); holder.add(flip); holder.position.z = F.z; halves[side].add(noAO(holder));
    const wake = aoStrip(-L / 2, L / 2, 0.02, 0.25); holder.add(wake);
    const refl = pagePool('#FFD8A0', 0, 0.09, F.z + 0.005, F.z + 0.09); halves[side].add(refl);
    ferry = { F, holder, flip, refl, lights, fm, x: F.range[0], prev: F.range[0] };
    lamps.push((k) => { fm.emissiveIntensity = 1.3 * k; lights.forEach((l, i) => { l.material.opacity = (i === 1 ? 0.45 : 0.95) * k; }); refl.material.opacity = 0.35 * k; });
  }
  const CAR_COLS = pal.cars || ['#C8473C', '#EDE8DC', '#3E5F8A', '#D9B44A', '#5E6B63', '#B9BFC6', '#7A4E7E', '#E07B39'];
  const nCars = Bd.cars ?? 8, Emin = Math.min(...Bd.reach), speed = Bd.speed ?? 0.05;
  for (let i = 0; i < nCars; i++) {
    const dir = i % 2 ? -1 : 1, color = CAR_COLS[i % CAR_COLS.length], meshes = {};
    for (const side of SIDES) {
      const car = new THREE.Group();
      car.add(card(polyShape([[-0.017, 0.0015], [0.017, 0.0015], [0.0175, 0.006], [0.012, 0.007], [0.007, 0.0108], [-0.008, 0.0108], [-0.013, 0.007], [-0.0175, 0.0066]]), { color, depth: 0.002, bevel: 0.0004, curveSegments: 1 }));
      const win = card(polyShape([[-0.0068, 0.0071], [0.0062, 0.0071], [0.0046, 0.0096], [-0.0062, 0.0096]]), { color: '#2E3A46', depth: 0.0008, bevel: 0.0002, curveSegments: 1 }); win.position.z = 0.0012; car.add(win);
      for (const wx of [-0.01, 0.01]) { const w = card(ellipse(wx, 0.0024, 0.0024, 0.0024), { color: '#26231F', depth: 0.0008, bevel: 0.0002, curveSegments: 6 }); w.position.z = 0.0012; car.add(w); }
      const head = glowSprite('#FFF1C8', 0.032); head.position.set(0.019, 0.0045, 0.002);
      const tail = glowSprite('#FF3B2A', 0.022); tail.position.set(-0.019, 0.0045, 0.002);
      car.add(head, tail);
      car.scale.x = dir; car.position.set(0, dT + 0.0002, dir > 0 ? 0.0052 : 0.0024); car.visible = false;
      halves[side].add(noAO(car));
      meshes[side] = { car, head, tail };
    }
    cars.push({ dir, phase: Math.floor(i / 2) / Math.ceil(nCars / 2) + (i % 2) * 0.13, meshes });
  }
  const RUN = 2 * (Emin - 0.03);
  st.bridgeT = 0;
  const placeCars = () => {
    for (const c of cars) {
      const p = (((c.phase * RUN + st.bridgeT * speed) % RUN) + RUN) % RUN, s = c.dir > 0 ? -RUN / 2 + p : RUN / 2 - p;
      const side = sideOf(s), other = side === 'left' ? 'right' : 'left';
      c.meshes[other].car.visible = false;
      const m = c.meshes[side]; m.car.visible = Math.abs(s) > 0.032 && Math.abs(s) < Emin - 0.04; m.car.position.x = s;
    }
  };
  placeCars();
  lamps.push((k) => {
    for (const c of cars) for (const side of SIDES) { c.meshes[side].head.material.opacity = 0.95 * k; c.meshes[side].tail.material.opacity = 0.9 * k; }
    for (const p of cableLights) p.material.opacity = 0.95 * k;
    for (const l of ledPts) l.pts.material.opacity = k;
  });
  for (const side of SIDES) parts.push(halfPart(halves[side], frames, side));
  footShades(parts, frames, Bd.reach, 0.14);
  return {
    tick(t, dt, loops) {
      if (loops) st.bridgeT += dt;
      placeCars();
      if (ferry) {
        const { F } = ferry, mid = (F.range[0] + F.range[1]) / 2, amp = (F.range[1] - F.range[0]) / 2;
        const x = mid + amp * Math.sin((st.bridgeT * F.speed) / amp + 2.2);
        const dir = x >= ferry.x ? 1 : -1; ferry.x = x;
        ferry.holder.position.x = x; ferry.flip.scale.x = dir; ferry.refl.position.x = x + Math.sin(TILT) * 0.04 * (x < 0 ? -1 : 1);
        ferry.holder.position.y = 0.0015 * Math.sin(t * 1.3);
      }
      if (st.night > 0.02) {
        for (const l of ledPts) {
          const col = l.pts.geometry.attributes.color, a = col.array;
          for (let i = 0, n = l.lx.length / 2; i < n; i++) {
            const x = l.lx[i * 2], y = l.lx[i * 2 + 1];
            const w = 0.5 + 0.5 * Math.sin(x * 26 - t * 1.4 + y * 10), sp = hash(i, Math.floor(t * 3)) > 0.97 ? 1 : 0;
            const v = 0.1 + 0.9 * Math.max(sstep(0.62, 1, w), sp);
            a[i * 3] = v; a[i * 3 + 1] = v; a[i * 3 + 2] = v;
          }
          col.needsUpdate = true;
        }
      }
    },
  };
}

// ---------------------------------------------------------------- the crowd: people seen from behind, looking up
function makeBackFigure(c, opts = {}) {
  const g = new THREE.Group();
  const add = (shape, color, z, parent = g) => { const m = card(shape, { color, depth: 0.004, bevel: 0.001, curveSegments: 10 }); m.position.z = z; parent.add(m); return m; };
  add(capsule(-0.048, 0.42, -0.052, 0.06, 0.078), c.legsBack || c.legs, -0.01);
  add(capsule(0.048, 0.42, 0.052, 0.06, 0.078), c.legs, -0.009);
  add(ellipse(-0.052, 0.034, 0.042, 0.026), c.shoes || '#1E1C1A', -0.006);
  add(ellipse(0.052, 0.034, 0.042, 0.026), c.shoes || '#1E1C1A', -0.006);
  // ears and the nape behind the head and collar
  add(ellipse(-0.077, 0.885, 0.013, 0.02), c.skin, -0.002); add(ellipse(0.077, 0.885, 0.013, 0.02), c.skin, -0.002);
  add(polyShape([[-0.026, 0.77], [0.026, 0.77], [0.026, 0.85], [-0.026, 0.85]]), c.skin, -0.001);
  const coat = new THREE.Shape();
  coat.moveTo(-0.07, 0.8); coat.lineTo(0.07, 0.8); coat.quadraticCurveTo(0.118, 0.795, 0.122, 0.75);
  coat.lineTo(0.165, 0.37); coat.quadraticCurveTo(0, 0.345, -0.165, 0.37); coat.lineTo(-0.122, 0.75); coat.quadraticCurveTo(-0.118, 0.795, -0.07, 0.8);
  add(coat, c.coat, 0);
  add(polyShape([[-0.003, 0.36], [0.003, 0.36], [0.003, 0.5], [-0.003, 0.5]]), c.coatBack || c.coat, 0.003); // the back vent
  add(polyShape([[-0.12, 0.6], [0.12, 0.6], [0.125, 0.585], [-0.125, 0.585]]), c.coatBack || c.coat, 0.003); // a half belt
  // head tipped back to look up: the back of the head, the hair
  add(ellipse(0, 0.9, 0.077, 0.08), c.hair, 0.004);
  if (opts.style === 'long') {
    const hb = new THREE.Shape(); hb.moveTo(-0.096, 0.76); hb.quadraticCurveTo(-0.112, 0.9, -0.075, 0.97); hb.quadraticCurveTo(0, 1.0, 0.075, 0.97); hb.quadraticCurveTo(0.112, 0.9, 0.096, 0.76); hb.quadraticCurveTo(0, 0.74, -0.096, 0.76);
    add(hb, c.hair, 0.012);
  }
  if (opts.style === 'bun') add(ellipse(0, 0.985, 0.036, 0.032), c.hair, 0.006);
  if (opts.style === 'hat') {
    const hat = new THREE.Shape(); hat.absarc(0, 0.9, 0.082, -0.15, Math.PI + 0.15, false); hat.closePath();
    add(hat, c.hat, 0.008);
    add(polyShape([[-0.084, 0.88], [0.084, 0.88], [0.084, 0.905], [-0.084, 0.905]]), c.hatBand || c.hat, 0.009);
    add(ellipse(0, 0.99, 0.03, 0.03), c.hatBand || c.hat, 0.009);
  }
  // scarf over the collar
  if (c.scarf) add(polyShape([[-0.076, 0.815], [0.076, 0.815], [0.07, 0.755], [-0.07, 0.755]]), c.scarf, 0.014);
  // arms on brads at the shoulders
  const arms = [-1, 1].map((sg) => {
    const pv = new THREE.Group(); pv.position.set(sg * 0.112, 0.765, 0.018); g.add(pv);
    add(capsule(0, 0, sg * 0.036, -0.29, 0.062), c.coat, 0, pv);
    add(ellipse(sg * 0.038, -0.305, 0.024, 0.026), c.glove || c.skin, 0.001, pv);
    add(ellipse(0, 0, 0.011, 0.011), c.coatBack || c.coat, 0.002, pv);
    return pv;
  });
  return { group: g, arms };
}
function buildCrowd(ctx, Cw, frames, parts, lamps, st) {
  const pal = ctx.palette, halves = { left: new THREE.Group(), right: new THREE.Group() }, stat = { left: new THREE.Group(), right: new THREE.Group() };
  for (const side of SIDES) halves[side].add(stat[side]);
  const [RL, RR] = Cw.reach;
  // the promenade railing at the water's edge
  for (const side of SIDES) {
    const dir = side === 'left' ? -1 : 1, E = side === 'left' ? RL : RR, sh = [];
    for (let x = 0.01; x < E - 0.005; x += 0.06) sh.push(rect(dir * x - 0.003, 0, dir * x + 0.003, 0.066));
    sh.push(rect(0, 0.06, dir * E, 0.066), rect(0, 0.034, dir * E, 0.038));
    stat[side].add(card(sh, { color: pal.rail || '#3A4750', depth: 0.003, curveSegments: 1 }));
  }
  // string lights draped along the railing, post to post
  const bulbMat = paperMaterial(pal.bulb || '#F3E3BF', { noCache: true }); bulbMat.emissive.set(pal.bulbGlow || '#FFD08A');
  const glowPts = [];
  for (const side of SIDES) {
    const dir = side === 'left' ? -1 : 1, E = (side === 'left' ? RL : RR) - 0.01, wire = [], bulbs = [], pts = [];
    const span = 0.12, top = 0.072, sag = 0.014;
    for (let a = 0.01; a + 0.02 < E; a += span) {
      const b = Math.min(E, a + span), n = 12;
      for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, y = (t) => top - 4 * sag * t * (1 - t); wire.push(strip(dir * (a + (b - a) * t0), y(t0), dir * (a + (b - a) * t1), y(t1), 0.0012)); }
      for (let i = 1; i < 6; i++) { const t0 = i / 6, x = dir * (a + (b - a) * t0), y = top - 4 * sag * t0 * (1 - t0) - 0.004; bulbs.push(ellipse(x, y, 0.0028, 0.0036)); pts.push(x, y, 0.009); }
    }
    const w = card(wire, { color: pal.wire || '#3B342E', depth: 0.0012, bevel: 0.0002, curveSegments: 1 }); w.position.z = 0.006; stat[side].add(w);
    const bl = card(bulbs, { material: bulbMat, edgeMaterial: bulbMat, depth: 0.003, curveSegments: 6 }); bl.position.z = 0.007; halves[side].add(bl);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const pm = new THREE.PointsMaterial({ size: 0.03, map: glowTexture(), color: pal.bulbGlow || '#FFD08A', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const P = new THREE.Points(geo, pm); P.renderOrder = 4; halves[side].add(P); glowPts.push(pm);
  }
  lamps.push((k) => { bulbMat.emissiveIntensity = 1.4 * k; for (const m of glowPts) m.opacity = 0.85 * k; });
  // lamp posts with a glowing head and a pool on the walk
  const lampGlows = [], pools = [], heads = [];
  for (const l of Cw.lamps) {
    const side = sideOf(l.x), h = l.h ?? 0.25, grp = new THREE.Group(); grp.position.set(l.x, 0, 0.006);
    grp.add(card(polyShape([[-0.014, 0], [0.014, 0], [0.008, 0.026], [-0.008, 0.026]]), { color: pal.lampPost || '#2E2B27', depth: 0.006, curveSegments: 1 }));
    grp.add(card(rect(-0.0035, 0.02, 0.0035, h - 0.028), { color: pal.lampPost || '#2E2B27', depth: 0.005, curveSegments: 1 }));
    const glassMat = paperMaterial(pal.lampGlass || '#F6E7BE', { noCache: true }); glassMat.emissive.set('#FFD08A'); heads.push(glassMat);
    const glass = card(ellipse(0, h - 0.014, 0.013, 0.017), { material: glassMat, edgeColor: '#F6E7BE', depth: 0.008, curveSegments: 12 }); grp.add(glass);
    grp.add(card(polyShape([[-0.016, h - 0.002], [0.016, h - 0.002], [0.004, h + 0.01], [-0.004, h + 0.01]]), { color: pal.lampPost || '#2E2B27', depth: 0.009, curveSegments: 1 }));
    const gl = glowSprite(pal.lamp || '#FFD08A', 0.14); gl.position.set(0, h - 0.014, 0.01); grp.add(gl); lampGlows.push(gl);
    const pool = pagePool(pal.lamp || '#FFD08A', l.x, 0.24, -0.04, 0.14); halves[side].add(pool); pools.push(pool);
    halves[side].add(noAO(grp));
  }
  // the post clock: a fluted column with a lit round head; its hands count down the last ten seconds
  let clock = null;
  if (Cw.clock) {
    const c = Cw.clock, side = sideOf(c.x), h = c.h ?? 0.2, r = c.r ?? 0.042, grp = new THREE.Group(); grp.position.set(c.x, 0, c.z ?? 0.02);
    const green = pal.clockCase || '#2F4A3E', gold = pal.clockGold || '#C9A35A';
    grp.add(card(polyShape([[-0.024, 0], [0.024, 0], [0.018, 0.016], [0.011, 0.024], [-0.011, 0.024], [-0.018, 0.016]]), { color: green, depth: 0.014, curveSegments: 1 }));
    const colBox = [-0.009, 0.02, 0.009, h - r];
    const colTex = printTexture(colBox, (q) => { q.fillStyle = green; q.fillRect(colBox[0], colBox[1], 0.018, colBox[3] - colBox[1]); q.strokeStyle = 'rgba(255,255,255,0.16)'; q.lineWidth = 0.0012; for (let x = -0.006; x <= 0.006; x += 0.003) { q.beginPath(); q.moveTo(x, colBox[1]); q.lineTo(x, colBox[3]); q.stroke(); } }, 2400, 512);
    grp.add(card(rect(-0.008, 0.02, 0.008, h - r), { material: paperMaterial('#fff', { map: colTex }), edgeColor: green, depth: 0.012, uvBox: colBox, curveSegments: 1 }));
    grp.add(card(polyShape([[-0.016, h - r - 0.004], [0.016, h - r - 0.004], [0.011, h - r + 0.006], [-0.011, h - r + 0.006]]), { color: gold, depth: 0.014, curveSegments: 1 }));
    const cy = h + 0.004;
    const ring = card(ellipse(0, cy, r + 0.007, r + 0.007), { color: green, edgeColor: green, depth: 0.012, curveSegments: 28 }); grp.add(ring);
    const fin = card(polyShape([[-0.006, cy + r + 0.005], [0.006, cy + r + 0.005], [0.0, cy + r + 0.022]]), { color: gold, depth: 0.006, curveSegments: 1 }); grp.add(fin);
    const fbox = [-r, cy - r, r, cy + r];
    const faceTex = printTexture(fbox, (q) => {
      q.fillStyle = pal.clockFace || '#F7F1E1'; q.beginPath(); q.arc(0, cy, r, 0, 7); q.fill();
      // the last ten seconds, marked in red on the rim (between ten and twelve o'clock)
      q.strokeStyle = 'rgba(200,57,47,0.55)'; q.lineWidth = r * 0.1; q.beginPath(); q.arc(0, cy, r * 0.86, Math.PI / 2, Math.PI / 2 + Math.PI / 3); q.stroke();
      q.strokeStyle = '#2A2724'; q.lineCap = 'round';
      for (let i = 0; i < 60; i++) { const a = Math.PI / 2 - (i / 60) * Math.PI * 2, big = i % 5 === 0, r0 = big ? r * 0.72 : r * 0.84; q.lineWidth = big ? r * 0.07 : r * 0.025; q.beginPath(); q.moveTo(Math.cos(a) * r0, cy + Math.sin(a) * r0); q.lineTo(Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92); q.stroke(); }
    }, 6000, 1024);
    const faceMat = paperMaterial('#fff', { map: faceTex, emissiveMap: faceTex, emissive: '#FFE3B0', noCache: true });
    const face = card(ellipse(0, cy, r, r), { material: faceMat, edgeColor: '#F7F1E1', depth: 0.002, uvBox: fbox, curveSegments: 28 }); face.position.z = 0.0065; grp.add(face);
    const hand = (len, w, color, tail = 0.006) => { const pv = new THREE.Group(); pv.position.set(0, cy, 0.0095); const m = card(strip(0, -tail, 0, len, w), { color, depth: 0.0012, bevel: 0.0003, curveSegments: 1 }); pv.add(m); grp.add(pv); return pv; };
    const hour = hand(r * 0.52, r * 0.13, '#22201E'), minute = hand(r * 0.8, r * 0.09, '#22201E'), second = hand(r * 0.86, r * 0.04, '#C8392F', r * 0.22);
    second.position.z = 0.011;
    const hub = card(ellipse(0, 0, r * 0.08, r * 0.08), { color: '#C8392F', depth: 0.0015, curveSegments: 10 }); hub.position.set(0, cy, 0.0125); grp.add(hub);
    const glow = glowSprite('#FFE3B0', r * 4); glow.position.set(0, cy, 0.0); grp.add(glow);
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(r * 2.6, h + r * 2, 0.03), new THREE.MeshBasicMaterial({ visible: false })); proxy.userData.hitProxy = true;
    const ph = new THREE.Group(); ph.position.set(0, (h + r) / 2, 0.01); ph.add(proxy); grp.add(ph);
    halves[side].add(noAO(grp));
    const targets = [proxy]; grp.traverse((m) => { if (m.isMesh) targets.push(m); });
    clock = { grp, hour, minute, second, faceMat, glow, targets, ph, z: c.z ?? 0.02, sec: 0, secV: 0 };
    lamps.push((k) => { faceMat.emissiveIntensity = 0.75 * k; glow.material.opacity = 0.55 * k; });
    const ao = aoStrip(c.x - 0.03, c.x + 0.03, 0.03, 0.3); ao.position.z = clock.z; halves[side].add(ao);
  }
  lamps.push((k) => { for (const gl of lampGlows) gl.material.opacity = 0.9 * k; for (const p of pools) p.material.opacity = 0.62 * k; for (const m of heads) m.emissiveIntensity = 1.2 * k; });
  // the people
  const people = Cw.people.map((p, i) => {
    const me = p.me ? (pal.figure || {}) : {};
    const c = { coat: p.coat || me.coat || '#5A6B7E', coatBack: p.coatBack || me.coatBack || p.coat || '#4A596A', legs: p.legs || me.legs || '#2E3440', legsBack: p.legsBack || me.legsBack, shoes: p.shoes || me.shoes, skin: p.skin || me.skin || '#E2C3A7', hair: p.hair || me.hair || '#2A211B', scarf: p.scarf === false ? null : (p.scarf || me.scarf), hat: p.hat || '#B8403A', hatBand: p.hatBand, glove: p.glove };
    const f = makeBackFigure(c, { style: p.style });
    const H = p.h ?? 0.17, side = sideOf(p.x);
    mergeStatic(f.group, (o) => f.arms.includes(o));
    const holder = new THREE.Group(); holder.position.set(p.x, 0, p.z ?? 0.038); holder.scale.setScalar(H); holder.add(f.group);
    halves[side].add(holder);
    const blob = aoStrip(p.x - 0.035 * H / 0.17, p.x + 0.035 * H / 0.17, 0.03, 0.32); blob.position.z = p.z ?? 0.038; halves[side].add(blob);
    return { p, f, holder, i, H };
  });
  mergeStatic(stat.left); mergeStatic(stat.right);
  for (const side of SIDES) parts.push(halfPart(halves[side], frames, side));
  footShades(parts, frames, Cw.reach, 0.2);
  const poseArms = (t, loops) => {
    const cheer = Math.max(0, Math.min(1, (st.cheerUntil - t) / 0.6)) * sstep(0, 0.35, t - st.cheerFrom);
    for (const q of people) {
      const [L, R] = q.f.arms, pose = q.p.pose, ph = q.i * 1.7;
      let l = 0.04, r = -0.04;
      if (pose === 'point') { const cyc = loops ? (t + ph) % 9 : 0, env = sstep(0.5, 1.2, cyc) * (1 - sstep(4.6, 5.4, cyc)); r = -0.04 + env * 2.75; }
      if (pose === 'reach') { r = 2.2 + (loops ? 0.08 * Math.sin(t * 2 + ph) : 0); }
      if (pose === 'hold') { l = 0.35; }
      const wig = loops ? 0.14 * Math.sin(t * 9 + ph) : 0;
      L.rotation.z = l + (-2.65 + wig - l) * cheer; R.rotation.z = r + (2.65 - wig - r) * cheer;
      q.f.group.position.y = cheer * 0.025 * Math.abs(Math.sin(t * 6 + ph));
    }
  };
  return { clock, people, poseArms };
}

// ---------------------------------------------------------------- the piece
export function fireworks(ctx, s) {
  const pal = ctx.palette, { theta, gamma } = vAngles(s, ctx.book), P = plan(s);
  TILT = theta - Math.PI / 2;
  ctx.beacons = [];
  const parts = [], lamps = [], st = { night: 0, lit: 1, loops: true, open: false, fired: 0, spray: -1, cheerUntil: -9, cheerFrom: -9 };
  const frames = {};
  for (const name of ['city', 'show', 'bridge', 'crowd']) if (P[name]) frames[name] = layerFrames(P[name].x0, theta, gamma);
  if (P.city) buildCity(ctx, P.city, frames.city, parts, lamps);
  const show = buildShow(ctx, P.show, frames.show, parts, lamps, st);
  const bridge = P.bridge ? buildBridge(ctx, P.bridge, frames.bridge, parts, lamps, st) : null;
  const crowd = P.crowd ? buildCrowd(ctx, P.crowd, frames.crowd, parts, lamps, st) : null;
  // ticks only run once the book is open and still: the rest state is set from the page's pose and the light
  let restShown = false;
  const restCheck = () => {
    if (st.ticked && st.loops) return; // a running book has the live show
    if (st.open && st.night > 0.5 && !restShown && show.idle().length === show.bursts.length) { show.holdRest(); show.update(0); restShown = true; }
    else if (st.night < 0.5 && restShown) { show.dropRest(); restShown = false; }
  };
  ctx.lamp((k) => { st.night = k; for (const f of lamps) f(k * st.lit); restCheck(); }); // st.lit: pageLight

  // the countdown: a pull-tab at the reader's edge; the clock's second hand ticks from ten to twelve
  // the tab always springs back; every pull (or a tap on the clock) plays the countdown from the start. After the
  // finale the clock holds twelve a few seconds while the tab returns, then the hand goes back on its own.
  let tNow = 0, armed = true, auto = null, nextAuto = 0, wasLoops = false, twelveUntil = -1;
  const tab = makePullTab(ctx, { ...s.tab, page: s.tab?.page || 'near', color: s.tab?.color || pal.tab || '#C8392F', backTime: s.tab?.backTime ?? 1.4, springBack: true, onBegin: () => { armed = true; auto = null; twelveUntil = -1; } });
  parts.push(tab.part);
  const R = rng(s.seed ?? 31);
  const finale = () => { show.finale(); st.cheerFrom = tNow; st.cheerUntil = tNow + 4.2; twelveUntil = tNow + 4.5; armed = false; st.finales = (st.finales || 0) + 1; };
  const countdown = () => { if (auto || tab.pulling) return; armed = true; twelveUntil = -1; auto = { n: 0, next: tNow + 0.35 }; };
  const steps = () => Math.min(10, Math.floor(tab.k * 10 + 1e-6));

  const pokes = [], proxies = [...tab.proxies];
  if (crowd?.clock) { const c = crowd.clock; pokes.push({ targets: c.targets, run: countdown, hover(on) { c.grp.position.z = c.z + (on ? 0.003 : 0); } }); proxies.push({ mesh: c.ph, size: 0.08 }); }
  for (const bg of show.barges) { pokes.push({ targets: bg.targets, run: () => show.fromBarge(bg), hover(on) { bg.grp.position.z = 0.012 + (on ? 0.003 : 0); } }); proxies.push({ mesh: bg.ph, size: 0.12 }); }
  for (const B of show.bursts) pokes.push({ targets: [B.proxy], run: () => show.fire(B), hover() {} });

  return {
    parts, pokes, proxies,
    drag: tab.drag, nudge: () => tab.nudge(),
    actions: { countdown, finale, finales: () => st.finales || 0, fire(i = 0) { const B = show.bursts[i % show.bursts.length]; if (B) show.fire(B); }, barge(i = 0) { show.fromBarge(show.barges[i % show.barges.length]); } },
    tick(t, dt, loops) {
      tNow = t; st.loops = loops; st.t = t; st.ticked = true;
      if (auto && t >= auto.next) { auto.n++; auto.next = t + 0.5; if (auto.n >= 10) { auto.n = 10; } }
      if (auto) tab.set(auto.n / 10);
      const tabBusy = tab.tick(Math.min(dt, 0.05));
      const raw = steps();
      if (raw >= 10 && armed) { finale(); auto = null; }
      if (!tab.pulling && !auto && tab.k < 0.25) armed = true;
      const n = tab.pulling || auto ? raw : t < twelveUntil ? 10 : raw;
      // the clock: the second hand snaps to each tick with a little overshoot; minute and hour reach twelve at the end
      const c = crowd?.clock;
      if (c) {
        const target = (10 - n) * (Math.PI / 30), a = 260 * (target - c.sec) - 18 * c.secV;
        c.secV += a * Math.min(dt, 0.033); c.sec += c.secV * Math.min(dt, 0.033);
        c.second.rotation.z = c.sec;
        c.minute.rotation.z = n >= 10 ? 0 : Math.PI / 30; c.hour.rotation.z = n >= 10 ? 0 : Math.PI / 360;
      }
      // the show by itself at night
      if (loops && !wasLoops && st.night > 0.5 && !restShown) { const free = show.idle(); for (let j = 0; j < 2 && free.length; j++) show.fire(free.splice(Math.floor(R() * free.length), 1)[0], j * 0.3, true); nextAuto = t + 1.4; }
      if (loops && restShown) nextAuto = Math.max(nextAuto, t + 1.2);
      if (loops) restShown = false;
      wasLoops = loops;
      if (loops && st.night > 0.5 && t >= nextAuto) { const free = show.idle(); if (free.length) show.fire(free[Math.floor(R() * free.length)]); nextAuto = t + 0.75 + R() * 0.9; }
      const busy = show.update(Math.min(dt, 0.05));
      bridge?.tick(t, dt, loops);
      ctx.beacons.forEach((b, i) => { b.material.opacity = st.night * st.lit * (loops ? 0.4 + 0.6 * sstep(0.2, 0.9, 0.5 + 0.5 * Math.sin(t * 2.1 + i * 1.7)) : 0.9); });
      crowd?.poseArms(t, loops);
      return busy || tabBusy || loops || auto || t < twelveUntil || (c && Math.abs(c.secV) > 1e-3) ? 'fast' : st.anyHeld ? 'slow' : false;
    },
    dynamic(sp) {
      const lit = pageLight(sp); if (lit !== st.lit) { st.lit = lit; for (const f of lamps) f(st.night * lit); } // the lights are out before the cover comes down
      const was = st.open; st.open = sp.phi >= Math.PI - 0.05; if (!st.open) { show.kill(); restShown = false; st.ticked = false; } else if (!was) restCheck(); },
    mount: {
      frames: frames.city || frames.show, x0: (P.city || P.show).x0, theta, gamma,
      layers: ['city', 'show', 'bridge', 'crowd'].filter((n) => P[n]).map((n) => ({ x0: P[n].x0, frames: frames[n] })),
    },
  };
}

export const declares6 = { fireworks: fireworksDeclare };
