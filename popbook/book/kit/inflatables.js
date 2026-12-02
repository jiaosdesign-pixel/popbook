// Kit, part 6: the house on the street that goes all out for December.
//   inflatables   three V-fold layers in front of a house, plus lights glued onto the house's own layers:
//                 - the yard (back): a big yard tree wrapped in coloured mini lights with giant ornaments hanging
//                   from it on threads (two slotted discs each, so they read round as they turn), and cone trees made
//                   of light strands;
//                 - the lawn: blow-up inflatables (a snowman and a little one, Santa, a reindeer) standing behind a
//                   white picket fence strung with bulbs, candy canes at the gap where the front walk runs through;
//                 - the street (front): a kerb strip and a slit where a car of lookers creeps up, stops (a phone
//                   flash), turns and drives off;
//                 - on the house (option `house`): coloured C9 bulbs along the roof's hips and ridge, a star on top,
//                   icicle lights under the eave and mini lights round the upstairs windows.
//                 By day the inflatables slump (bodies squashed, heads flopped forward) and the lights are off. At
//                 night they stand up tall and glow, and everything lights in a wave from the fence back to the star.
//                 Drag: the extension cord (a pull-tab at the reader's edge, springs back) plugs it all in by day: the
//                 same wave, lit for `tab.hold` seconds, then dark again, so every pull replays it. At night a pull
//                 sets off a bright flare and every inflatable bounces. Options `street.parked / mailboxes / lookers /
//                 trees` and `neighbours.strings / porches` fill out the rest of the street (the neighbours' lights
//                 are on at night only, never on the cord, so the winner stays the brightest). Tap an inflatable: it wobbles and bounces (a
//                 slumped one puffs up for a moment). Tap an ornament: it spins. Tap the car: it hops and flashes.
//                 On its own: the car of lookers, the ornaments turning on their threads, the inflatables swaying
//                 in the wind once they are up.
import * as THREE from 'three';
import { card, polyShape, printTexture, paperMaterial, aoStrip, glowTexture, roundRect } from '../engine/paper.js';
import { sstep, hop, popDepth } from '../engine/motion.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { vAngles } from './panorama.js';
import { mergeStatic, ellipse, rng, capsule } from './filoli.js';
import { makePullTab } from './panorama2.js';

function layerFrames(x0, theta, gamma) {
  const f = { right: new THREE.Matrix4(), left: new THREE.Matrix4() };
  let sp0 = null, phi0 = null;
  return (sp) => { if (sp !== sp0 || sp.phi !== phi0) { sp.vlayer(x0, theta, gamma, f); sp0 = sp; phi0 = sp.phi; } return f; };
}
// a half of a V-fold layer; its depth (spacers, boxes, things set off the paper) folds flat with the book (popDepth)
const squashZ = new THREE.Matrix4();
const halfPart = (obj, frames, side, extra = {}) => ({ obj, frame: (sp, m) => m.copy(frames(sp)[side]).multiply(squashZ.makeScale(1, 1, popDepth(sp))), ...extra });
const noAO = (obj) => { obj.traverse((m) => { if (m.isMesh) m.userData.noAO = true; }); return obj; };
const rect = (x0, y0, x1, y1) => polyShape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
const TAN15 = Math.tan(15 * Math.PI / 180);
const sideOf = (x) => (x < 0 ? 'left' : 'right');
// a polyline thickened into a die-cut strip (a candy cane)
function thickLine(pts, w) {
  const L = [], Rt = [];
  pts.forEach((q, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1;
    L.push([q[0] - dy / n * w, q[1] + dx / n * w]); Rt.push([q[0] + dy / n * w, q[1] - dx / n * w]);
  });
  return polyShape([...L, ...Rt.reverse()]);
}

// ---------------------------------------------------------------- the plan, shared by declare and build
const BLOWUPS = [
  { kind: 'snowman', x: -0.36, h: 0.22 },
  { kind: 'snowman', x: -0.2, h: 0.13, hat: 'green' },
  { kind: 'santa', x: 0.22, h: 0.24 },
  { kind: 'reindeer', x: 0.42, h: 0.16, dir: -1 },
];
const HALF_W = { snowman: 0.42, santa: 0.46, reindeer: 0.5 }; // half width, in heights
function plan(s) {
  const y = s.yard || {}, l = s.lawn || {}, st = s.street || {};
  const tree = { x: -0.43, h: 0.41, w: 0.3, ...(y.tree || {}) };
  const cones = y.cones || [{ x: -0.21, h: 0.2, c: 'white' }, { x: 0.3, h: 0.16, c: 'green' }, { x: 0.41, h: 0.24, c: 'blue' }, { x: 0.52, h: 0.15, c: 'green' }];
  const yardSpan = (sg) => {
    let reach = 0.12, height = 0.02;
    if (sg * tree.x > 0) { reach = Math.max(reach, Math.abs(tree.x) + tree.w / 2 + 0.03); height = Math.max(height, tree.h + 0.01); }
    for (const c of cones) if (sg * c.x > 0) { reach = Math.max(reach, Math.abs(c.x) + c.h * 0.25 + 0.02); height = Math.max(height, c.h + 0.03); }
    return { reach, height };
  };
  const blowups = l.blowups || BLOWUPS, fence = l.fence || [0.075, 0.62], fenceH = l.fenceH ?? 0.045;
  const lawnSpan = (sg) => {
    let reach = Math.max(0.12, fence[1] + 0.01), height = fenceH + 0.012;
    for (const b of blowups) if (sg * b.x > 0) { reach = Math.max(reach, Math.abs(b.x) + b.h * HALF_W[b.kind] + 0.02); height = Math.max(height, b.h * 1.12 + 0.02); }
    return { reach, height };
  };
  const [a, b] = st.slot || [0.06, 0.88], lo = Math.min(a, b), hi = Math.max(a, b), sc = st.car?.scale ?? 1;
  const carH = 0.1 * sc, cSide = lo < 0 ? -1 : 1, tReach = Math.max(Math.abs(lo), Math.abs(hi)) + 0.02;
  // the rest of the street: a parked car, the neighbours' mailboxes, lookers on the sidewalk, kerbside trees
  const parked = st.parked || null, mailboxes = st.mailboxes || [], lookers = st.lookers || null, kerbTrees = st.trees || [];
  const strSpan = (sg) => {
    let reach = Math.max(st.reach ?? 0.62, sg === cSide ? tReach : 0), height = Math.max(0.022, sg === cSide ? carH + 0.04 : 0);
    if (parked && sg * parked.x > 0) { reach = Math.max(reach, Math.abs(parked.x) + 0.13 * sc); height = Math.max(height, carH + 0.02); }
    for (const m of mailboxes) if (sg * m.x > 0) { reach = Math.max(reach, Math.abs(m.x) + 0.04); height = Math.max(height, 0.12); }
    if (lookers && sg * lookers.x > 0) { reach = Math.max(reach, Math.abs(lookers.x) + 0.12); height = Math.max(height, 0.23); }
    for (const t of kerbTrees) if (sg * t.x > 0) { reach = Math.max(reach, Math.abs(t.x) + t.w / 2 + 0.02); height = Math.max(height, t.h + 0.01); }
    return { reach, height };
  };
  const Y = [yardSpan(-1), yardSpan(1)], L = [lawnSpan(-1), lawnSpan(1)], S = [strSpan(-1), strSpan(1)];
  return {
    tree, cones, blowups, fence, fenceH, lo, hi, sc, carH, parked, mailboxes, lookers, kerbTrees,
    yard: { x0: y.x0 ?? 0.1, reach: Y.map((q) => q.reach), height: Y.map((q) => q.height) },
    lawn: { x0: l.x0 ?? -0.07, reach: L.map((q) => q.reach), height: L.map((q) => q.height), behind: l.behind ?? 0.03 },
    street: { x0: st.x0 ?? -0.48, reach: S.map((q) => q.reach), height: S.map((q) => q.height), strip: st.strip ?? 0.02 },
  };
}
function inflatablesDeclare(s, book) {
  const { theta, gamma } = vAngles(s, book), p = plan(s), sn = Math.sin(theta);
  const out = { on: s.house?.on, vlayers: ['yard', 'lawn', 'street'].map((k) => ({ name: k, x0: p[k].x0, theta, gamma, reach: p[k].reach, height: p[k].height })), slots: [] };
  out.slots.push({ page: p.lo < 0 ? 'far' : 'near', u0: Math.min(Math.abs(p.lo), Math.abs(p.hi)) * sn, u1: Math.max(Math.abs(p.lo), Math.abs(p.hi)) * sn, x0: -0.75, x1: 0.75 });
  const t = s.tab || {};
  out.slots.push({ page: t.page || 'near', u0: (t.u ?? 0.5) - 0.03, u1: (t.u ?? 0.5) + 0.03, x0: -0.87, x1: -0.55 });
  return out;
}

// ---------------------------------------------------------------- bulbs: discs that glow, with a soft halo each
// list: [{x, y, c, k?}] (k: which wave step the bulb belongs to, 0..1). One mesh per colour, one Points cloud for the halos.
function makeBulbs(list, o = {}) {
  const g = new THREE.Group(), byC = new Map(), r = o.r ?? 0.003, z = o.z ?? 0.004;
  for (const b of list) { if (!byC.has(b.c)) byC.set(b.c, []); byC.get(b.c).push(b); }
  const mats = [];
  for (const [c, bs] of byC) {
    const geos = bs.map((b) => { const ge = new THREE.CircleGeometry(b.r ?? r, 10); ge.translate(b.x, b.y, 0); return ge; });
    const col = new THREE.Color(c);
    const mat = new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color('#fffaf0'), o.pale ?? 0.6), emissive: col, emissiveIntensity: 0, roughness: 0.45 });
    const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat); geos.forEach((q) => q.dispose());
    mesh.position.z = z; mesh.castShadow = false; mesh.userData.noAO = true; g.add(mesh); mats.push(mat);
  }
  const n = list.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), base = list.map((b) => new THREE.Color(b.c));
  list.forEach((b, i) => pos.set([b.x, b.y, z + 0.002], i * 3));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const halo = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTexture(), size: (o.halo ?? 0.02) / TAN15, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true }));
  halo.frustumCulled = false; halo.visible = false; halo.userData.glow = true; g.add(halo);
  const phase = list.map((b, i) => b.ph ?? i * 1.7);
  let last = -1;
  return {
    group: g,
    set(p, t, night) { // p: 0..1 power; night: 0..1 (halos are softer by day)
      for (const m of mats) m.emissiveIntensity = (o.glow ?? 1.7) * p;
      halo.visible = p > 0.01;
      if (!halo.visible && last <= 0.01) return;
      last = p;
      const hk = p * (o.haloK ?? 0.8) * (0.35 + 0.65 * night);
      for (let i = 0; i < n; i++) {
        const tw = o.chase ? 0.55 + 0.45 * Math.sin(t * 2.6 - list[i].k * 9) : 0.72 + 0.28 * Math.sin(t * 1.9 + phase[i]) * Math.sin(t * 0.63 + phase[i] * 2.1);
        const v = hk * tw;
        col[i * 3] = base[i].r * v; col[i * 3 + 1] = base[i].g * v; col[i * 3 + 2] = base[i].b * v;
      }
      geo.attributes.color.needsUpdate = true;
    },
  };
}
// a flat additive halo lying in the layer's plane (a sprite would cut through an angled layer)
function flatHalo(color, w, h) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h ?? w), new THREE.MeshBasicMaterial({ map: glowTexture(), color: new THREE.Color(color), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.userData.glow = true; m.userData.noAO = true; m.renderOrder = 3;
  return m;
}

// ---------------------------------------------------------------- the inflatables: printed cards in two parts, body and head
// Each is drawn in unit coordinates (height 1, x centred, y up) and scaled to h. dir -1 mirrors it.
function puppet(def, h, dir) {
  const X = (x) => dir * x * h, Yv = (y) => y * h;
  const E = (cx, cy, rx, ry, rot = 0) => ellipse(X(cx), Yv(cy), rx * h, ry * h, dir * rot);
  const P = (pts) => polyShape(pts.map(([x, y]) => [X(x), Yv(y)]));
  const R = (x0, y0, x1, y1) => P([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  const boxOf = (b) => [Math.min(X(b[0]), X(b[2])), Yv(b[1]), Math.max(X(b[0]), X(b[2])), Yv(b[3])];
  const make = (b, draw, shapes, depth) => {
    const box = boxOf(b);
    const tex = printTexture(box, (g) => { g.save(); g.scale(dir * h, h); draw(g); g.restore(); }, 2600, 1024);
    const mat = paperMaterial('#fff', { map: tex, emissiveMap: tex, emissive: '#ffffff' });
    const grp = new THREE.Group();
    shapes({ E, P, R }).forEach((sh, i) => { const c = card(sh, { material: mat, edgeColor: def.edge, edgeMix: 0.35, depth, uvBox: box, curveSegments: 18 }); c.position.z = i * 0.0004; grp.add(c); });
    mergeStatic(grp);
    return { grp, mat };
  };
  const body = make(def.bodyBox, def.drawBody, def.bodyShapes, 0.006);
  const head = make(def.headBox, def.drawHead, def.headShapes, 0.006);
  return { body, head, pivot: [X(def.pivot[0]), Yv(def.pivot[1])], halo: def.halo, top: def.top * h };
}
const shadeBall = (g, cx, cy, rx, ry, light, dark) => {
  const gr = g.createRadialGradient(cx - rx * 0.35, cy + ry * 0.35, 0, cx, cy, Math.max(rx, ry) * 1.05);
  gr.addColorStop(0, light); gr.addColorStop(0.65, light); gr.addColorStop(1, dark);
  g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.fill();
};
const seams = (g, cx, cy, rx, ry) => { // the stitched panels of a blow-up
  g.strokeStyle = 'rgba(90,100,120,0.16)'; g.lineWidth = 0.006;
  for (const k of [-0.45, 0.45]) { g.beginPath(); g.ellipse(cx + k * rx * 0.2, cy, rx * Math.abs(k) * 1.4, ry * 0.98, 0, 0, 7); g.stroke(); }
};
function snowmanDef(o) {
  const hat = o.hat === 'green' ? ['#3E8A5A', '#C8392F'] : ['#C8392F', '#3E8A5A'];
  return {
    edge: '#E8EEF5', halo: '#CFE0FF', top: 1.12, pivot: [0, 0.75],
    bodyBox: [-0.42, 0, 0.42, 0.82], headBox: [-0.2, 0.7, 0.2, 1.14],
    bodyShapes: ({ E, P }) => [E(0, 0.25, 0.27, 0.25), E(0, 0.58, 0.2, 0.18), E(-0.25, 0.63, 0.13, 0.045, 0.55), E(0.25, 0.63, 0.13, 0.045, -0.55), E(-0.35, 0.71, 0.052, 0.052), E(0.35, 0.71, 0.052, 0.052), P([[-0.17, 0.72], [0.17, 0.72], [0.17, 0.79], [-0.17, 0.79]]), P([[0.05, 0.76], [0.13, 0.76], [0.15, 0.55], [0.08, 0.55]])],
    headShapes: ({ E, P }) => [E(0, 0.87, 0.15, 0.14), E(0, 0.965, 0.15, 0.1), P([[-0.16, 0.935], [0.16, 0.935], [0.16, 0.99], [-0.16, 0.99]]), E(0, 1.075, 0.048, 0.048)],
    drawBody(g) {
      shadeBall(g, 0, 0.25, 0.27, 0.25, '#FBFCFF', '#C9D4E2'); shadeBall(g, 0, 0.58, 0.2, 0.18, '#FBFCFF', '#C9D4E2');
      seams(g, 0, 0.25, 0.27, 0.25); seams(g, 0, 0.58, 0.2, 0.18);
      g.fillStyle = '#F4F6FA'; for (const sx of [-1, 1]) { g.save(); g.translate(sx * 0.25, 0.63); g.rotate(-sx * 0.55); g.beginPath(); g.ellipse(0, 0, 0.13, 0.045, 0, 0, 7); g.fill(); g.restore(); }
      g.fillStyle = hat[0]; for (const sx of [-1, 1]) { g.beginPath(); g.arc(sx * 0.35, 0.71, 0.052, 0, 7); g.fill(); }
      g.fillStyle = '#2B2A2E'; for (const by of [0.63, 0.53, 0.43]) { g.beginPath(); g.arc(0, by, 0.022, 0, 7); g.fill(); }
      g.fillStyle = hat[0]; g.fillRect(-0.17, 0.72, 0.34, 0.07); g.beginPath(); g.moveTo(0.05, 0.76); g.lineTo(0.13, 0.76); g.lineTo(0.15, 0.55); g.lineTo(0.08, 0.55); g.fill();
      g.fillStyle = hat[1]; g.fillRect(-0.17, 0.745, 0.34, 0.012); g.fillRect(0.08, 0.6, 0.065, 0.012);
      g.fillStyle = '#F4F1E8'; for (let x = 0.085; x < 0.15; x += 0.016) g.fillRect(x, 0.55, 0.007, 0.018);
    },
    drawHead(g) {
      shadeBall(g, 0, 0.87, 0.15, 0.14, '#FBFCFF', '#C9D4E2');
      g.fillStyle = '#2B2A2E'; for (const ex of [-0.055, 0.055]) { g.beginPath(); g.arc(ex, 0.895, 0.019, 0, 7); g.fill(); }
      for (let i = 0; i < 5; i++) { const a = Math.PI * (1.2 + i * 0.15); g.beginPath(); g.arc(0.075 * Math.cos(a), 0.86 + 0.06 * Math.sin(a), 0.009, 0, 7); g.fill(); }
      g.fillStyle = '#E8833A'; g.beginPath(); g.moveTo(-0.01, 0.875); g.lineTo(0.12, 0.855); g.lineTo(-0.01, 0.845); g.fill();
      g.fillStyle = 'rgba(232,120,120,0.45)'; for (const cx of [-0.09, 0.09]) { g.beginPath(); g.arc(cx, 0.85, 0.022, 0, 7); g.fill(); }
      g.fillStyle = hat[0]; g.beginPath(); g.ellipse(0, 0.965, 0.15, 0.1, 0, 0, Math.PI); g.fill(); g.fillRect(-0.16, 0.92, 0.32, 0.05);
      g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 0.008; for (let x = -0.1; x <= 0.1; x += 0.05) { g.beginPath(); g.moveTo(x, 0.99); g.lineTo(x * 0.6, 1.05); g.stroke(); }
      g.fillStyle = hat[1]; g.fillRect(-0.16, 0.935, 0.32, 0.055);
      g.fillStyle = '#F7F5EE'; g.beginPath(); g.arc(0, 1.075, 0.048, 0, 7); g.fill();
    },
  };
}
function santaDef() {
  const red = '#C8392F', redDk = '#8E2A24', fur = '#FBF8F0';
  return {
    edge: red, halo: '#FFB08A', top: 1.04, pivot: [0, 0.63],
    bodyBox: [-0.48, 0, 0.48, 0.84], headBox: [-0.2, 0.52, 0.34, 1.04],
    bodyShapes: ({ E, P, R }) => [R(-0.17, 0, -0.03, 0.16), R(0.03, 0, 0.17, 0.16), E(0, 0.36, 0.27, 0.26), E(0, 0.56, 0.21, 0.12), E(-0.27, 0.42, 0.07, 0.17, -0.3), E(-0.31, 0.27, 0.055, 0.055), E(0.3, 0.63, 0.07, 0.17, -0.65), E(0.4, 0.77, 0.055, 0.055)],
    headShapes: ({ E, P }) => [E(0, 0.665, 0.165, 0.135), E(0, 0.77, 0.12, 0.11), P([[-0.15, 0.82], [0.15, 0.82], [0.27, 0.95], [0.03, 1.02]]), P([[-0.165, 0.8], [0.165, 0.8], [0.165, 0.865], [-0.165, 0.865]]), E(0.28, 0.95, 0.048, 0.048)],
    drawBody(g) {
      g.fillStyle = '#2A2523'; g.fillRect(-0.17, 0, 0.14, 0.16); g.fillRect(0.03, 0, 0.14, 0.16);
      shadeBall(g, 0, 0.36, 0.27, 0.26, red, redDk); shadeBall(g, 0, 0.56, 0.21, 0.12, red, redDk);
      for (const [cx, cy, ry, rot] of [[-0.27, 0.42, 0.17, -0.3], [0.3, 0.63, 0.17, -0.65]]) { g.save(); g.translate(cx, cy); g.rotate(rot); g.fillStyle = red; g.beginPath(); g.ellipse(0, 0, 0.07, ry, 0, 0, 7); g.fill(); g.fillStyle = fur; g.fillRect(-0.07, (cx < 0 ? -1 : 1) * ry * 0.7 - 0.02, 0.14, 0.04); g.restore(); }
      g.fillStyle = fur; g.beginPath(); g.arc(-0.31, 0.27, 0.055, 0, 7); g.arc(0.4, 0.77, 0.055, 0, 7); g.fill();
      g.fillStyle = fur; g.fillRect(-0.035, 0.12, 0.07, 0.56); g.beginPath(); g.ellipse(0, 0.13, 0.25, 0.04, 0, 0, 7); g.fill();
      g.fillStyle = '#26211F'; g.fillRect(-0.27, 0.31, 0.54, 0.06);
      g.fillStyle = '#E2BE5A'; g.fillRect(-0.045, 0.3, 0.09, 0.08); g.fillStyle = '#26211F'; g.fillRect(-0.025, 0.32, 0.05, 0.04);
      g.fillStyle = '#E2BE5A'; for (const by of [0.47, 0.56]) { g.beginPath(); g.arc(0, by, 0.012, 0, 7); g.fill(); }
      seams(g, 0, 0.36, 0.27, 0.26);
    },
    drawHead(g) {
      shadeBall(g, 0, 0.665, 0.165, 0.135, fur, '#D9D6CE');
      g.fillStyle = '#F2C9A8'; g.beginPath(); g.ellipse(0, 0.77, 0.12, 0.11, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(225,110,100,0.5)'; for (const cx of [-0.07, 0.07]) { g.beginPath(); g.arc(cx, 0.755, 0.025, 0, 7); g.fill(); }
      g.fillStyle = '#2B2A2E'; for (const ex of [-0.045, 0.045]) { g.beginPath(); g.arc(ex, 0.795, 0.016, 0, 7); g.fill(); }
      g.fillStyle = '#E39A86'; g.beginPath(); g.arc(0, 0.76, 0.024, 0, 7); g.fill();
      g.fillStyle = fur; for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(sx * 0.045, 0.725, 0.055, 0.022, sx * 0.25, 0, 7); g.fill(); }
      g.fillStyle = red; g.beginPath(); g.moveTo(-0.15, 0.82); g.lineTo(0.15, 0.82); g.lineTo(0.27, 0.95); g.lineTo(0.03, 1.02); g.fill();
      g.fillStyle = fur; g.fillRect(-0.165, 0.8, 0.33, 0.065); g.beginPath(); g.arc(0.28, 0.95, 0.048, 0, 7); g.fill();
    },
  };
}
function reindeerDef() {
  const fur = '#9A6A44', belly = '#DCC29C', dark = '#5E3F2A', antler = '#D9C49C';
  return {
    edge: fur, halo: '#FFC88A', top: 1.02, pivot: [0.2, 0.52],
    bodyBox: [-0.44, 0, 0.32, 0.64], headBox: [0.08, 0.4, 0.52, 1.03],
    bodyShapes: ({ E, R }) => [E(-0.05, 0.45, 0.32, 0.15), R(-0.3, 0, -0.22, 0.42), R(-0.18, 0, -0.1, 0.42), R(0.08, 0, 0.16, 0.42), R(0.18, 0, 0.26, 0.42), E(-0.37, 0.53, 0.05, 0.035, 0.5)],
    headShapes: ({ E, P }) => [P([[0.12, 0.46], [0.29, 0.49], [0.35, 0.74], [0.21, 0.78]]), E(0.33, 0.77, 0.13, 0.072, -0.35), E(0.23, 0.85, 0.055, 0.022, 0.7),
      P([[0.25, 0.82], [0.27, 0.82], [0.24, 0.92], [0.17, 0.99], [0.15, 0.98], [0.21, 0.92]]), P([[0.22, 0.9], [0.24, 0.9], [0.27, 1.0], [0.25, 1.01]]),
      P([[0.3, 0.83], [0.32, 0.83], [0.33, 0.93], [0.29, 1.01], [0.27, 1.0], [0.3, 0.93]]), E(0.45, 0.725, 0.035, 0.035)],
    drawBody(g) {
      shadeBall(g, -0.05, 0.45, 0.32, 0.15, fur, '#7A5236');
      g.fillStyle = belly; g.beginPath(); g.ellipse(-0.05, 0.37, 0.24, 0.06, 0, 0, 7); g.fill();
      for (const [a, b] of [[-0.3, -0.22], [-0.18, -0.1], [0.08, 0.16], [0.18, 0.26]]) { g.fillStyle = fur; g.fillRect(a, 0.04, b - a, 0.38); g.fillStyle = dark; g.fillRect(a, 0, b - a, 0.05); }
      g.fillStyle = belly; g.beginPath(); g.ellipse(-0.37, 0.53, 0.05, 0.035, 0.5, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,240,215,0.22)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(-0.25 + i * 0.05, 0.5 + 0.03 * Math.sin(i * 2.1), 0.012, 0, 7); g.fill(); }
    },
    drawHead(g) {
      g.fillStyle = antler; g.beginPath();
      for (const pts of [[[0.25, 0.82], [0.27, 0.82], [0.24, 0.92], [0.17, 0.99], [0.15, 0.98], [0.21, 0.92]], [[0.22, 0.9], [0.24, 0.9], [0.27, 1.0], [0.25, 1.01]], [[0.3, 0.83], [0.32, 0.83], [0.33, 0.93], [0.29, 1.01], [0.27, 1.0], [0.3, 0.93]]]) { g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.closePath(); }
      g.fill();
      g.fillStyle = fur; g.beginPath(); g.moveTo(0.12, 0.46); g.lineTo(0.29, 0.49); g.lineTo(0.35, 0.74); g.lineTo(0.21, 0.78); g.fill();
      g.save(); g.translate(0.33, 0.77); g.rotate(-0.35); shadeBall(g, 0, 0, 0.13, 0.072, fur, '#7A5236'); g.restore();
      g.fillStyle = dark; g.beginPath(); g.ellipse(0.23, 0.85, 0.055, 0.022, 0.7, 0, 7); g.fill();
      g.fillStyle = '#C8392F'; g.fillRect(0.14, 0.53, 0.16, 0.035);
      g.fillStyle = '#E2BE5A'; g.beginPath(); g.arc(0.23, 0.52, 0.022, 0, 7); g.fill();
      g.fillStyle = '#2B2A2E'; g.beginPath(); g.arc(0.33, 0.795, 0.015, 0, 7); g.fill();
      g.fillStyle = '#D8352C'; g.beginPath(); g.arc(0.45, 0.725, 0.035, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.arc(0.44, 0.74, 0.01, 0, 7); g.fill();
    },
  };
}
const DEFS = { snowman: snowmanDef, santa: santaDef, reindeer: reindeerDef };

// ---------------------------------------------------------------- a giant ornament: two printed discs slotted at right angles
const ORNAMENTS = [
  { x: -0.6, hang: 0.26, len: 0.05, r: 0.026, c: ['#C8392F', '#F3E3BF'], kind: 'stripe' },
  { x: -0.52, hang: 0.2, len: 0.035, r: 0.032, c: ['#D8B060', '#9C6A2A'], kind: 'swirl' },
  { x: -0.44, hang: 0.27, len: 0.075, r: 0.022, c: ['#2F7A5E', '#E9CF8A'], kind: 'stripe' },
  { x: -0.37, hang: 0.22, len: 0.04, r: 0.03, c: ['#C9D2DC', '#8F9BA8'], kind: 'mirror' },
  { x: -0.48, hang: 0.36, len: 0.03, r: 0.022, c: ['#B04A86', '#F3E3BF'], kind: 'swirl' },
  { x: -0.34, hang: 0.3, len: 0.03, r: 0.012, c: ['#D8B060', '#9C6A2A'], kind: 'drop' },
  { x: -0.57, hang: 0.36, len: 0.025, r: 0.02, c: ['#3E6FB8', '#F3E3BF'], kind: 'stripe' },
];
function makeOrnament(o) {
  const r = o.r, box = [-r, -r, r, r], [a, b] = o.c;
  const drop = o.kind === 'drop';
  const shape = drop ? polyShape([[0, r * 0.9], [r * 0.9, r * 0.3], [r * 0.55, -r * 1.2], [0, -r * 3.2], [-r * 0.55, -r * 1.2], [-r * 0.9, r * 0.3]]) : ellipse(0, 0, r, r);
  const pbox = drop ? [-r, -r * 3.2, r, r] : box;
  const tex = printTexture(pbox, (g) => {
    const gr = g.createRadialGradient(-r * 0.35, r * 0.35, 0, 0, 0, r * 1.1); gr.addColorStop(0, b); gr.addColorStop(0.35, a); gr.addColorStop(1, a);
    g.fillStyle = gr; g.fillRect(pbox[0], pbox[1], pbox[2] - pbox[0], pbox[3] - pbox[1]);
    g.fillStyle = b; g.strokeStyle = b; g.lineWidth = r * 0.16;
    if (o.kind === 'stripe') { g.fillRect(-r, -r * 0.18, 2 * r, r * 0.36); g.globalAlpha = 0.6; g.fillRect(-r, r * 0.42, 2 * r, r * 0.1); g.fillRect(-r, -r * 0.52, 2 * r, r * 0.1); }
    if (o.kind === 'swirl') for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(0, 0, r * (0.25 + i * 0.22), i, i + 2.4); g.stroke(); }
    if (o.kind === 'mirror') { g.globalAlpha = 0.5; for (let i = -3; i <= 3; i++) { g.fillRect(i * r * 0.28 - r * 0.05, -r, r * 0.1, 2 * r); g.fillRect(-r, i * r * 0.28 - r * 0.05, 2 * r, r * 0.1); } }
    if (drop) { g.globalAlpha = 0.7; for (let y = r * 0.6; y > -r * 3; y -= r * 0.5) g.fillRect(-r, y, 2 * r, r * 0.14); }
    g.globalAlpha = 1; g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(-r * 0.4, r * 0.4, r * 0.18, r * 0.11, -0.7, 0, 7); g.fill();
  }, 3200, 256);
  const mat = paperMaterial('#fff', { map: tex, emissiveMap: tex, emissive: '#ffffff', noCache: true });
  const spin = new THREE.Group();
  const d1 = card(shape, { material: mat, edgeColor: a, edgeMix: 0.3, depth: 0.0016, uvBox: pbox, curveSegments: 20 });
  const d2 = card(shape, { material: mat, edgeColor: a, edgeMix: 0.3, depth: 0.0016, uvBox: pbox, curveSegments: 20 }); d2.rotation.y = Math.PI / 2;
  const cap = card(rect(-r * 0.22, r * 0.85, r * 0.22, r * 1.15), { color: '#C9A24E', depth: 0.004, curveSegments: 1 });
  spin.add(d1, d2, cap);
  spin.position.y = -o.len - r * 1.1;
  const swing = new THREE.Group(); swing.position.set(o.x, o.hang, 0);
  const thread = card(rect(-0.0007, -o.len - r * 0.2, 0.0007, 0), { color: '#2E2A26', depth: 0.0008, curveSegments: 1, castShadow: false });
  swing.add(thread, spin);
  const proxy = new THREE.Mesh(new THREE.BoxGeometry(r * 2.4, r * 2.4 * (drop ? 2 : 1), r * 2.4), new THREE.MeshBasicMaterial({ visible: false })); proxy.userData.hitProxy = true;
  const ph = new THREE.Group(); ph.position.y = spin.position.y - (drop ? r : 0); ph.add(proxy); swing.add(ph);
  return { swing, spin, mat, ph, proxy, targets: [d1, d2, cap, proxy] };
}

// ---------------------------------------------------------------- a looker seen from behind (they are all looking at the house)
function makePerson(o) {
  const h = o.h, g = new THREE.Group(), U = (v) => v * h;
  const add = (sh, color, z = 0) => { const c = card(sh, { color, depth: 0.003, curveSegments: 10 }); c.position.z = z; g.add(c); return c; };
  add(rect(U(-0.09), 0, U(-0.02), U(0.42)), o.legs || '#2E3B4E');
  add(rect(U(0.02), 0, U(0.09), U(0.42)), o.legs || '#2E3B4E');
  add(polyShape([[-0.17, 0.36], [0.17, 0.36], [0.15, 0.74], [0.1, 0.8], [-0.1, 0.8], [-0.15, 0.74]].map(([x, y]) => [U(x), U(y)])), o.coat, 0.001);
  add(capsule(U(-0.15), U(0.74), U(-0.19), U(0.45), U(0.075)), o.coat, 0.0015);
  add(ellipse(0, U(0.875), U(0.095), U(0.1)), o.hair, 0.002);
  add(rect(U(-0.1), U(0.76), U(0.1), U(0.81)), o.scarf || '#C8392F', 0.0025);
  if (o.hat) { add(ellipse(0, U(0.93), U(0.1), U(0.07)), o.hat, 0.003); add(ellipse(0, U(1.0), U(0.035), U(0.035)), '#F4F1E8', 0.0035); }
  mergeStatic(g);
  // the right arm on a brad at the shoulder: hanging, or raised to point (or to hold up a phone)
  const arm = new THREE.Group(); arm.position.set(U(0.14), U(0.74), 0.0018);
  arm.add(card(capsule(0, 0, 0, -U(0.3), U(0.075)), { color: o.coat, depth: 0.003, curveSegments: 8 }));
  const hand = card(ellipse(0, -U(0.32), U(0.04), U(0.04)), { color: o.skin || '#E2C3A7', depth: 0.003, curveSegments: 8 }); hand.position.z = 0.0005; arm.add(hand);
  let phone = null;
  if (o.phone) { phone = card(rect(-U(0.035), -U(0.42), U(0.035), -U(0.3)), { color: '#26231F', depth: 0.003, curveSegments: 1 }); phone.position.z = 0.001; arm.add(phone); }
  g.add(arm);
  return { group: g, arm, phone };
}

// ---------------------------------------------------------------- the car of lookers: a side view facing +x, origin at its foot
function makeCar(pal, sc, o = {}) {
  const C = { body: o.color || pal.car || '#4D6B8A', dark: o.dark || pal.carDark || '#36506B', glass: pal.truckGlass || '#2C3742', tire: pal.tire || '#26231F', hub: pal.hub || '#B9B4AA', hair: ['#2A221E', '#6B4A32', '#C99A5B'] };
  const L = 0.24, r = 0.019, wy = r + 0.002, x0 = -L / 2, x1 = L / 2;
  const out = [[x0 + 0.004, 0.018], [x1 - 0.006, 0.018], [x1, 0.026], [x1, 0.046], [x1 - 0.014, 0.054], [x1 - 0.058, 0.058], [x1 - 0.082, 0.09], [x0 + 0.03, 0.092], [x0 + 0.012, 0.07], [x0, 0.058], [x0, 0.026]];
  const box = [x0 - 0.002, 0, x1 + 0.002, 0.096];
  const tex = printTexture(box, (g) => {
    g.fillStyle = C.body; g.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
    g.fillStyle = C.dark; g.fillRect(x0, 0.018, L, 0.012);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x0, 0.052, L - 0.02, 0.003);
    // three windows, a looker's head in each (the backs of their heads: they are all looking at the house)
    const wins = [[x1 - 0.064, 0.06, x1 - 0.084, 0.086, x1 - 0.112, 0.086, x1 - 0.112, 0.06], [x1 - 0.118, 0.06, x1 - 0.118, 0.086, x0 + 0.078, 0.086, x0 + 0.078, 0.06], [x0 + 0.072, 0.06, x0 + 0.072, 0.086, x0 + 0.032, 0.086, x0 + 0.018, 0.064]];
    wins.forEach((w, i) => {
      g.fillStyle = C.glass; g.beginPath(); g.moveTo(w[0], w[1]); for (let k = 2; k < 8; k += 2) g.lineTo(w[k], w[k + 1]); g.closePath(); g.fill();
      if (o.empty) return;
      const hx = (w[0] + w[4]) / 2 + (i === 2 ? 0.004 : 0), hr = i === 2 ? 0.0085 : 0.0105;
      g.fillStyle = C.hair[i]; g.beginPath(); g.ellipse(hx, 0.07 + hr, hr, hr * 1.05, 0, 0, 7); g.fill();
      g.beginPath(); g.ellipse(hx, 0.062, hr * 1.5, 0.006, 0, Math.PI, 0); g.fill();
    });
    // the kid in the back points at the house
    if (!o.empty) g.fillStyle = '#E2C3A7'; else g.fillStyle = 'rgba(0,0,0,0)';
    g.save(); g.translate(x0 + 0.06, 0.076); g.rotate(0.9); g.fillRect(0, -0.002, 0.016, 0.004); g.restore();
    g.fillStyle = 'rgba(230,236,245,0.16)'; g.beginPath(); g.moveTo(x1 - 0.07, 0.06); g.lineTo(x1 - 0.062, 0.06); g.lineTo(x1 - 0.08, 0.086); g.lineTo(x1 - 0.088, 0.086); g.fill();
    g.strokeStyle = 'rgba(30,30,30,0.25)'; g.lineWidth = 0.0012; g.beginPath(); g.moveTo(x1 - 0.115, 0.024); g.lineTo(x1 - 0.115, 0.06); g.stroke(); g.beginPath(); g.moveTo(x0 + 0.075, 0.024); g.lineTo(x0 + 0.075, 0.06); g.stroke();
    g.fillStyle = 'rgba(30,30,30,0.4)'; g.fillRect(x1 - 0.1, 0.048, 0.01, 0.0025); g.fillRect(x0 + 0.09, 0.048, 0.01, 0.0025);
    g.fillStyle = '#F6E7BE'; g.fillRect(x1 - 0.006, 0.036, 0.006, 0.008);
    g.fillStyle = '#B8403A'; g.fillRect(x0, 0.034, 0.005, 0.012);
    g.fillStyle = 'rgba(40,36,32,0.55)'; for (const wx of [x0 + 0.042, x1 - 0.045]) { g.beginPath(); g.arc(wx, wy, r + 0.005, 0, Math.PI); g.fill(); }
  }, 2400, 1024);
  const root = new THREE.Group();
  root.add(card(polyShape(out), { material: paperMaterial('#fff', { map: tex }), edgeColor: C.body, depth: 0.004, uvBox: box, curveSegments: 1 }));
  for (const [a, b] of [[x0 - 0.004, x0 + 0.012], [x1 - 0.012, x1 + 0.004]]) { const bm = card(rect(a, 0.016, b, 0.027), { color: '#2E2B27', depth: 0.004, curveSegments: 1 }); bm.position.z = 0.002; root.add(bm); }
  mergeStatic(root);
  const wheels = [];
  for (const wx of [x0 + 0.042, x1 - 0.045]) {
    const wg = new THREE.Group(); wg.position.set(wx, wy, 0.003);
    wg.add(card(ellipse(0, 0, r, r), { color: C.tire, depth: 0.004, curveSegments: 16 }));
    const hub = card(ellipse(0, 0, r * 0.55, r * 0.55), { color: C.hub, depth: 0.003, curveSegments: 12 }); hub.position.z = 0.002; wg.add(hub);
    for (let i = 0; i < 5; i++) { const n = card(ellipse(Math.cos(i * 1.2566) * r * 0.32, Math.sin(i * 1.2566) * r * 0.32, 0.0022, 0.0022), { color: C.tire, depth: 0.002, curveSegments: 6 }); n.position.z = 0.0035; wg.add(n); }
    root.add(wg); wheels.push(wg);
  }
  const head = flatHalo('#FFE2A8', 0.07); head.position.set(x1 + 0.004, 0.04, 0.012);
  const beam = flatHalo('#FFE9BE', 0.2, 0.07); beam.position.set(x1 + 0.08, 0.035, 0.01);
  const tail = flatHalo('#FF5A40', 0.045); tail.position.set(x0 - 0.002, 0.04, 0.012);
  const flash = flatHalo('#FFFFFF', 0.16); flash.position.set(x0 + 0.05, 0.08, 0.014);
  root.add(head, beam, tail, flash);
  root.scale.setScalar(sc);
  return { root, wheels, r: r * sc, L: L * sc, lights: { head, beam, tail, flash } };
}

// ---------------------------------------------------------------- a tree: one die-cut crown printed with mini lights (lit by its emissive map)
function makeTree(pal, R, T, o = {}) {
  const crownY0 = T.h * 0.3;
  const tw = T.w / 2, cx = T.x;
  const blobs = [[0, 0.62, 0.62, 0.34], [-0.5, 0.48, 0.42, 0.26], [0.52, 0.5, 0.42, 0.27], [-0.2, 0.82, 0.42, 0.2], [0.25, 0.8, 0.4, 0.2], [0.02, 0.4, 0.7, 0.16]]; // [x, y, rx, ry] in crown units
  const crownBox = [cx - tw - 0.01, crownY0 - 0.01, cx + tw + 0.01, T.h + 0.01];
  const toW = (bx, by, rx, ry) => [cx + bx * tw * 0.98, crownY0 + by * (T.h - crownY0), rx * tw * 0.98, ry * (T.h - crownY0) * 1.15];
  const lights = []; const LC = o.lights || ['#FF4A3A', '#3CCB6A', '#3F7BFF', '#FFB23A', '#E85BD0', '#FFF1D0'];
  for (let i = 0; i < (o.n ?? 420); i++) { const [bx, by, rx, ry] = toW(...blobs[i % blobs.length]); const a = R() * 6.283, d = Math.sqrt(R()) * 0.9; lights.push([bx + Math.cos(a) * rx * d, by + Math.sin(a) * ry * d, LC[i % LC.length]]); }
  const drawCrown = (lit) => (g) => {
    if (lit) { g.fillStyle = '#000'; g.fillRect(crownBox[0], crownBox[1], crownBox[2] - crownBox[0], crownBox[3] - crownBox[1]); }
    else {
      g.fillStyle = (o.color || pal.yardTree || '#3D6346'); g.fillRect(crownBox[0], crownBox[1], crownBox[2] - crownBox[0], crownBox[3] - crownBox[1]);
      for (const bl of blobs) { const [bx, by, rx, ry] = toW(...bl); g.fillStyle = 'rgba(0,0,0,0.12)'; g.beginPath(); g.ellipse(bx + rx * 0.1, by - ry * 0.35, rx * 0.9, ry * 0.55, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(200,230,170,0.12)'; g.beginPath(); g.ellipse(bx - rx * 0.3, by + ry * 0.35, rx * 0.5, ry * 0.35, 0, 0, 7); g.fill(); }
      for (let i = 0; i < 500; i++) { const x = crownBox[0] + R() * (crownBox[2] - crownBox[0]), y = crownBox[1] + R() * (crownBox[3] - crownBox[1]); g.fillStyle = R() < 0.5 ? 'rgba(20,40,25,0.2)' : 'rgba(170,200,140,0.16)'; g.beginPath(); g.ellipse(x, y, 0.005, 0.003, R() * 3, 0, 7); g.fill(); }
    }
    for (const [x, y, c] of lights) { g.fillStyle = lit ? c : 'rgba(250,245,225,0.75)'; g.beginPath(); g.arc(x, y, lit ? 0.0021 : 0.0015, 0, 7); g.fill(); }
  };
  const mat = paperMaterial('#fff', { map: printTexture(crownBox, drawCrown(false), 2000, 2048), emissiveMap: printTexture(crownBox, drawCrown(true), 1200, 1024), emissive: '#ffffff' });
  const crown = new THREE.Group();
  // one die-cut crown: the union of the blobs, traced as rays from the middle (it is star-shaped)
  const ccx = cx, ccy = crownY0 + 0.55 * (T.h - crownY0), outline = [];
  for (let i = 0; i < 180; i++) {
    const a = (i / 180) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a);
    let best = 0.01;
    for (const bl of blobs) {
      const [bx, by, rx, ry] = toW(...bl), ox = (ccx - bx) / rx, oy = (ccy - by) / ry, ux = dx / rx, uy = dy / ry;
      const A = ux * ux + uy * uy, B = 2 * (ox * ux + oy * uy), C = ox * ox + oy * oy - 1, disc = B * B - 4 * A * C;
      if (disc >= 0) best = Math.max(best, (-B + Math.sqrt(disc)) / (2 * A));
    }
    outline.push([ccx + dx * best, ccy + dy * best]);
  }
  const cc = card(polyShape(outline), { material: mat, edgeColor: (o.color || pal.yardTree || '#3D6346'), edgeMix: 0.08, depth: 0.005, uvBox: crownBox, curveSegments: 1 }); cc.position.z = 0.004; crown.add(cc);
  // the trunk and two limbs
  const tc = pal.trunk || '#6E5A44';
  crown.add(card(polyShape([[cx - 0.016, 0], [cx + 0.016, 0], [cx + 0.011, crownY0 + 0.05], [cx - 0.011, crownY0 + 0.05]]), { color: tc, depth: 0.006, curveSegments: 1 }));
  crown.add(card(polyShape([[cx - 0.006, crownY0 - 0.02], [cx + 0.004, crownY0 - 0.01], [cx - 0.07, crownY0 + 0.06], [cx - 0.08, crownY0 + 0.055]]), { color: tc, depth: 0.005, curveSegments: 1 }));
  crown.add(card(polyShape([[cx + 0.004, crownY0 - 0.015], [cx + 0.012, crownY0 - 0.005], [cx + 0.08, crownY0 + 0.07], [cx + 0.07, crownY0 + 0.075]]), { color: tc, depth: 0.005, curveSegments: 1 }));
  mergeStatic(crown);
  const halo = flatHalo('#FFD9A0', T.w * 1.2, (T.h - crownY0) * 1.3); halo.position.set(cx, (crownY0 + T.h) / 2, -0.004); 
  return { crown, mat, halo };
}

// ---------------------------------------------------------------- the piece
export function inflatables(ctx, s) {
  const pal = ctx.palette, { theta, gamma } = vAngles(s, ctx.book), p = plan(s);
  const parts = [], pokes = [], proxies = [], items = []; // items: things that light / inflate, each with its wave step k
  const nightItems = []; // the neighbours' own lights: on at night, never on the cord
  const R = rng(s.seed ?? 12);
  const layer = (key) => {
    const q = p[key], frames = layerFrames(q.x0, theta, gamma), halves = { left: new THREE.Group(), right: new THREE.Group() };
    return { ...q, frames, halves };
  };
  const Y = layer('yard'), Lw = layer('lawn'), S = layer('street');
  const night = { k: 0 };

  // ======== the yard: a tree hung with giant ornaments, cone trees of light
  const T = p.tree, crownY0 = T.h * 0.3;
  {
    const yt = makeTree(pal, R, T);
    Y.halves[sideOf(T.x)].add(yt.crown, yt.halo);
    items.push({ k: 0.55, set(pw) { yt.mat.emissiveIntensity = 1.25 * pw; yt.halo.material.opacity = 0.1 * pw * night.k; } });
  }
  // the ornaments
  const ornaments = (s.yard?.ornaments || ORNAMENTS).map((o, i) => {
    const k = T.w / 0.34, orn = makeOrnament({ ...o, x: T.x + (o.x + 0.46) * k, hang: o.hang * T.h / 0.44 }); // authored for a tree at x -0.46, 0.34 wide, 0.44 tall
    orn.swing.position.z = 0.016; Y.halves[sideOf(orn.swing.position.x)].add(noAO(orn.swing));
    const st = { ph: i * 1.9 + 0.4, spin: 0, spinT: 9, spinFrom: 0, spinTo: 0 };
    proxies.push({ mesh: orn.ph, size: o.r * 2.4 });
    const run = () => { st.spinFrom = st.spin; st.spinTo = st.spin + Math.PI * 4 * (i % 2 ? -1 : 1); st.spinT = 0; };
    pokes.push({ targets: orn.targets, run, hover(on) { orn.swing.position.z = 0.016 + (on ? 0.004 : 0); } });
    items.push({ k: 0.6, set(pw) { orn.mat.emissiveIntensity = 0.3 * pw; } });
    return { ...orn, st };
  });
  // cone trees: strands from a top ring to the ground, bulbs all down them
  const CONE = { green: ['#5BE37A', '#2E4A36'], blue: ['#7FB2FF', '#2E3E56'], white: ['#FFF4D8', '#4A4A44'] };
  p.cones.forEach((c, ci) => {
    const [bc, wire] = CONE[c.c] || CONE.green, h = c.h, w = h * 0.25, N = 9, top = h - 0.012, grp = new THREE.Group();
    const strands = [], bulbs = [];
    for (let i = 0; i < N; i++) {
      const xb = c.x - w + (2 * w * i) / (N - 1), dx = xb - c.x, len = Math.hypot(dx, top), nx = -top / len * 0.0007, ny = dx / len * 0.0007;
      strands.push(polyShape([[c.x + nx, top + ny], [c.x - nx, top - ny], [xb - nx, -ny], [xb + nx, ny]]));
      const nb = Math.round(len / 0.0105);
      for (let j = 1; j <= nb; j++) { const t = j / nb; bulbs.push({ x: c.x + dx * t, y: top * (1 - t), c: bc, k: t + i * 0.03 }); }
    }
    strands.forEach((sh) => { const m = card(sh, { color: wire, depth: 0.0012, curveSegments: 1, castShadow: false }); grp.add(m); });
    grp.add(card(polyShape([[c.x - 0.008, top], [c.x + 0.008, top], [c.x + 0.006, h + 0.004], [c.x - 0.006, h + 0.004]]), { color: wire, depth: 0.003, curveSegments: 1 }));
    mergeStatic(grp);
    const B = makeBulbs(bulbs, { r: 0.0021, z: 0.003, halo: 0.014, haloK: 0.55, chase: true, pale: 0.7 }); grp.add(B.group);
    const halo = flatHalo(bc, w * 4.2, h * 1.5); halo.position.set(c.x, h * 0.45, -0.003); grp.add(halo);
    grp.position.z = 0.006 + ci * 0.002;
    Y.halves[sideOf(c.x)].add(grp);
    items.push({ k: 0.42 + 0.03 * ci, set(pw, t) { B.set(pw, t, night.k); halo.material.opacity = 0.32 * pw * (0.25 + 0.75 * night.k); } });
  });
  // a low strip along the yard layer's foot on both halves (a V-fold needs paper on both pages)
  for (const [side, a, b] of [['left', -Y.reach[0], 0], ['right', 0, Y.reach[1]]]) Y.halves[side].add(card(rect(a, 0, b, 0.006), { color: pal.walk || '#9AAB7C', depth: 0.003, curveSegments: 1, castShadow: false }));

  // ======== the lawn: the inflatables behind a lit picket fence, candy canes at the gap
  const [f0, f1] = p.fence, fh = p.fenceH, white = pal.fence || '#F6F3EA';
  for (const sg of [-1, 1]) {
    const grp = new THREE.Group(), side = sg < 0 ? 'left' : 'right';
    // rails across, then pickets with pointed tops
    grp.add(card(rect(sg < 0 ? -f1 : f0, fh * 0.28, sg < 0 ? -f0 : f1, fh * 0.42), { color: white, edgeColor: '#D8D2C4', depth: 0.003, curveSegments: 1 }));
    grp.add(card(rect(sg < 0 ? -f1 : f0, fh * 0.66, sg < 0 ? -f0 : f1, fh * 0.8), { color: white, edgeColor: '#D8D2C4', depth: 0.003, curveSegments: 1 }));
    for (let x = f0 + 0.004; x <= f1 - 0.004; x += 0.0165) {
      const X0 = sg * x - 0.0055, X1 = sg * x + 0.0055;
      const pk = card(polyShape([[X0, 0], [X1, 0], [X1, fh - 0.006], [(X0 + X1) / 2, fh], [X0, fh - 0.006]]), { color: white, edgeColor: '#D8D2C4', depth: 0.003, curveSegments: 1 }); pk.position.z = 0.002; grp.add(pk);
    }
    // a lawn strip under it all
    grp.add(card(rect(sg < 0 ? -Lw.reach[0] : 0, 0, sg < 0 ? 0 : Lw.reach[1], 0.006), { color: pal.walk || '#9AAB7C', depth: 0.003, curveSegments: 1, castShadow: false }));
    // the gap where the walk runs through: a low strip in the walk's colour
    grp.add(card(rect(sg < 0 ? -f0 : 0, 0, sg < 0 ? 0 : f0, 0.004), { color: pal.path || '#CDBDA2', depth: 0.003, curveSegments: 1, castShadow: false }));
    mergeStatic(grp);
    Lw.halves[side].add(grp);
    const fb = []; for (let x = f0 + 0.006; x <= f1 - 0.004; x += 0.0165) fb.push({ x: sg * x, y: fh * 0.8 + 0.004, c: '#FFE3A6' });
    const B = makeBulbs(fb, { r: 0.0032, z: 0.006, halo: 0.026, haloK: 0.7 }); Lw.halves[side].add(B.group);
    items.push({ k: 0.02, set(pw, t) { B.set(pw, t, night.k); } });
  }
  // candy canes either side of the gap
  for (const sg of [-1, 1]) {
    const x = sg * (f0 - 0.004), ch = fh * 2.1, cw = 0.006, hr = 0.014, hx = x - sg * hr;
    // the centre line: up the stick, over the hook toward the walk, a short drop at the end; then thickened
    const line = [[x, 0], [x, ch]];
    for (let i = 1; i <= 12; i++) { const a = sg < 0 ? Math.PI - Math.PI * i / 12 : Math.PI * i / 12; line.push([hx + hr * Math.cos(a), ch + hr * Math.sin(a)]); }
    line.push([hx - sg * hr, ch - 0.012]);
    const sh = thickLine(line, cw);
    const box = [Math.min(x, hx) - hr - cw - 0.002, 0, Math.max(x, hx) + hr + cw + 0.002, ch + hr + cw + 0.002];
    const tex = printTexture(box, (g) => { g.fillStyle = '#FBF6EC'; g.fillRect(box[0], 0, box[2] - box[0], box[3]); g.fillStyle = '#D23A33'; for (let y = -0.05; y < box[3]; y += 0.012) { g.beginPath(); g.moveTo(box[0], y); g.lineTo(box[2], y + 0.03); g.lineTo(box[2], y + 0.036); g.lineTo(box[0], y + 0.006); g.fill(); } }, 2400, 512);
    const mat = paperMaterial('#fff', { map: tex, emissiveMap: tex, emissive: '#ffffff' });
    const cane = card(sh, { material: mat, edgeColor: '#D23A33', edgeMix: 0.4, depth: 0.004, uvBox: box, curveSegments: 16 }); cane.position.z = 0.008;
    Lw.halves[sg < 0 ? 'left' : 'right'].add(cane);
    items.push({ k: 0.05, set(pw) { mat.emissiveIntensity = 0.5 * pw; } });
  }
  // the inflatables, a step behind the fence
  const blowups = p.blowups.map((b, i) => {
    const def = DEFS[b.kind](b), dir = b.dir ?? 1, P = puppet(def, b.h, dir);
    const root = new THREE.Group(); root.position.set(b.x, 0, -p.lawn.behind);
    const sway = new THREE.Group(); root.add(sway);
    const body = new THREE.Group(); body.add(P.body.grp); sway.add(body);
    const neck = new THREE.Group(); neck.position.set(P.pivot[0], P.pivot[1], 0.004); sway.add(neck);
    P.head.grp.position.set(-P.pivot[0], -P.pivot[1], 0); neck.add(P.head.grp);
    const halo = flatHalo(P.halo, b.h * 1.5, b.h * 1.6); halo.position.set(0, b.h * 0.5, -0.008); root.add(halo);
    const blob = aoStrip(-b.h * 0.3, b.h * 0.3, 0.03, 0.3); root.add(blob);
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(b.h * 0.6, b.h * 0.9, 0.04), new THREE.MeshBasicMaterial({ visible: false })); proxy.userData.hitProxy = true;
    const ph = new THREE.Group(); ph.position.y = b.h * 0.45; ph.add(proxy); root.add(ph);
    proxies.push({ mesh: ph, size: b.h * 0.6 });
    Lw.halves[sideOf(b.x)].add(noAO(root));
    const st = { f: 0, v: 0, a: 0, av: 0, hop: 9, ph: i * 2.3 + 0.7, side: (i % 2 ? 1 : -1) * dir, pw: 0 };
    const targets = [proxy]; for (const g of [P.body.grp, P.head.grp]) g.traverse((m) => { if (m.isMesh) targets.push(m); });
    const run = () => {
      if (st.f < 0.4) st.v += 3.2; // a slumped one puffs up for a moment, then sags again
      else { st.av += (R() < 0.5 ? -1 : 1) * 2.4; st.hop = 0; }
    };
    pokes.push({ targets, run, hover(on) { root.position.z = -p.lawn.behind + (on ? 0.004 : 0); } });
    const k = 0.1 + 0.07 * i;
    (b.rival ? nightItems : items).push({ k, set(pw) { st.pw = pw; } }); // a neighbour's lone blow-up is on its own circuit
    return { b, P, root, sway, body, neck, halo, st };
  });
  // the inflatables' light on the lawn in front of them (night)
  const pools = [];
  const poolOn = (x, x0, color, w, d) => {
    const page = x < 0 ? 'far' : 'near', sv = Math.abs(x), sg = page === 'near' ? 1 : -1;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: glowTexture(), color: new THREE.Color(color), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 2;
    mesh.position.set(x0 + sv * Math.cos(theta) - 0.07, 0.0015, sg * sv * Math.sin(theta));
    const g = new THREE.Group(); g.add(mesh);
    parts.push({ obj: g, noFit: true, frame: (sp, m) => sp.pageFrame(page, m) });
    pools.push(mesh.material);
    return mesh.material;
  };
  for (const bu of blowups) { const m = poolOn(bu.b.x, p.lawn.x0, bu.P.halo, bu.b.h * 1.4, 0.16); items.push({ k: 0.15, set(pw) { m.opacity = 0.32 * pw * night.k; } }); }

  // ======== the street: a kerb strip, the car of lookers in a slit
  const kerb = pal.kerb || '#D3CBBB';
  S.halves.left.add(card(rect(-S.reach[0], 0, 0, p.street.strip), { color: kerb, depth: 0.004, curveSegments: 1 }));
  S.halves.right.add(card(rect(0, 0, S.reach[1], p.street.strip), { color: kerb, depth: 0.004, curveSegments: 1 }));
  const { lo, hi, sc } = p, cSide = lo < 0 ? 'left' : 'right';
  const car = makeCar(pal, sc);
  const flip = new THREE.Group(); flip.add(car.root);
  const off = s.street?.car?.standoff ?? 0.05;
  const slide = new THREE.Group(); slide.add(flip); slide.position.set(0, 0.004, off);
  const carProxy = new THREE.Mesh(new THREE.BoxGeometry(car.L, p.carH, 0.03), new THREE.MeshBasicMaterial({ visible: false })); carProxy.userData.hitProxy = true;
  const cph = new THREE.Group(); cph.position.y = p.carH / 2; cph.add(carProxy); slide.add(cph);
  slide.add(aoStrip(-car.L / 2, car.L / 2, 0.03, 0.35));
  const cut = new THREE.Mesh(new THREE.PlaneGeometry(hi - lo + 0.02, 0.0032), new THREE.MeshBasicMaterial({ color: '#2a2418', transparent: true, opacity: 0.16, depthWrite: false }));
  cut.position.set((lo + hi) / 2, 0.012, 0.0026); cut.renderOrder = 2;
  S.halves[cSide].add(cut, noAO(slide));
  proxies.push({ mesh: cph, size: 0.14 });
  const carTargets = [carProxy]; car.root.traverse((m) => { if (m.isMesh) carTargets.push(m); });
  const cs = { x: 0, dir: 1, dist: 0, hop: 9, flash: 0 };
  const honk = () => { if (cs.hop > 0.7) { cs.hop = 0; cs.flash = 1; } };
  pokes.push({ targets: carTargets, run: honk, hover(on) { slide.position.z = off + (on ? 0.003 : 0); } });


  // ---- the rest of the street: a parked car, mailboxes, lookers on the sidewalk, kerbside trees
  const keepS = [];
  if (p.parked) {
    const pc = makeCar(pal, sc, { color: p.parked.color || '#8E8A80', dark: p.parked.dark || '#6E6A62', empty: true });
    const hold = new THREE.Group(); hold.position.set(p.parked.x, 0.004, off); hold.add(pc.root);
    if (p.parked.dir === -1) { pc.root.rotation.y = Math.PI; pc.root.position.z = 0.004; }
    hold.add(aoStrip(-pc.L / 2, pc.L / 2, 0.03, 0.35));
    S.halves[sideOf(p.parked.x)].add(noAO(hold));
  }
  for (const m of p.mailboxes) {
    const g = new THREE.Group(); g.position.set(m.x, 0, 0.012);
    g.add(card(rect(-0.006, 0, 0.006, 0.075), { color: pal.wood || '#9A7550', edgeColor: pal.woodDark || '#6E5238', depth: 0.01, curveSegments: 1 }));
    const bw = 0.04, bh = 0.034, body = card(roundRect(-bw / 2, 0.075, bw / 2, 0.075 + bh, 0.016, [0, 0, 1, 1]), { color: m.color || '#2E2E30', depth: 0.03, curveSegments: 6 }); g.add(body);
    const fl = card(polyShape([[bw / 2 + 0.002, 0.08], [bw / 2 + 0.006, 0.08], [bw / 2 + 0.006, 0.1], [bw / 2 + 0.02, 0.1], [bw / 2 + 0.02, 0.114], [bw / 2 + 0.002, 0.114]]), { color: '#C8392F', depth: 0.002, curveSegments: 1 }); fl.position.z = 0.012; g.add(fl);
    if (m.bow) for (const sx of [-1, 1]) { const bo = card(ellipse(sx * 0.009, 0.06, 0.01, 0.006, sx * 0.35), { color: '#B8403A', depth: 0.003, curveSegments: 8 }); bo.position.z = 0.007; g.add(bo); }
    mergeStatic(g); S.halves[sideOf(m.x)].add(g);
  }
  const lookers = [];
  if (p.lookers) {
    const g = new THREE.Group(); g.position.set(p.lookers.x, 0, -(p.lookers.behind ?? 0.03));
    const folks = p.lookers.people || [
      { dx: -0.05, h: 0.17, coat: '#7A4A5A', hat: '#E9CF8A', hair: '#2A221E', phone: true },
      { dx: 0.0, h: 0.105, coat: '#E0A13A', hat: '#C8392F', hair: '#6B4A32', point: true, scarf: '#3E8A5A' },
      { dx: 0.05, h: 0.165, coat: '#3E5A73', hair: '#4A3A30', scarf: '#E9CF8A' },
    ];
    folks.forEach((o, i) => {
      const pp = makePerson(o); pp.group.position.set(o.dx, 0, i * 0.002); g.add(pp.group);
      const glow = o.phone ? flatHalo('#CFE0FF', 0.05) : null;
      if (glow) { glow.position.set(0, -0.36 * o.h, 0.006); pp.arm.add(glow); }
      lookers.push({ ...pp, o, glow, ph: i * 2.1 });
    });
    g.add(aoStrip(-0.09, 0.09, 0.03, 0.3));
    S.halves[sideOf(p.lookers.x)].add(noAO(g)); keepS.push(g);
  }
  for (const t of p.kerbTrees) {
    const kt = makeTree(pal, R, t, { lights: t.lights || ['#FFF1D0', '#FFE3A6'], n: t.lit === false ? 0 : (t.n ?? 140), color: t.color || '#46684A' });
    const g = new THREE.Group(); g.position.z = -0.012; g.add(kt.crown, kt.halo); S.halves[sideOf(t.x)].add(g);
    nightItems.push({ set(pw) { kt.mat.emissiveIntensity = 1.0 * pw; kt.halo.material.opacity = 0.06 * pw; } });
  }

  // ---- the neighbours' own lights, glued on their layers: a modest string or two, porch lamps (night only)
  const hostLayer = (on, layer) => { const f = ctx.pieces[on]?.mount?.layers?.[layer ?? 0]?.frames; if (!f) throw new Error(`inflatables: '${on}' has no layer ${layer ?? 0} to hang lights on`); return f; };
  const onHost = (on, layer, side, obj) => { const f = hostLayer(on, layer); parts.push({ obj: noAO(obj), frame: (sp, m) => m.copy(f(sp)[side]) }); };
  for (const st of s.neighbours?.strings || []) {
    const list = [], step = st.step ?? 0.012, span = st.span ?? 0.05;
    for (let x = st.x0; x <= st.x1 + 1e-6; x += step) { const f = ((x - st.x0) % span) / span; list.push({ x, y: st.y - (st.sag ?? 0.005) * Math.sin(Math.PI * f), c: st.c || '#FFE3A6' }); }
    for (const side of ['left', 'right']) {
      const li = list.filter((b) => sideOf(b.x) === side); if (!li.length) continue;
      const B = makeBulbs(li, { r: st.r ?? 0.0026, z: 0.006, halo: st.halo ?? 0.02, haloK: 0.6 });
      onHost(st.on, st.layer, side, B.group); nightItems.push({ set(pw, t) { B.set(pw, t, night.k); } });
    }
  }
  for (const pc of s.neighbours?.porches || []) {
    const g = new THREE.Group(), glass = new THREE.MeshStandardMaterial({ color: '#F6E7BE', emissive: new THREE.Color('#FFD08A'), emissiveIntensity: 0, roughness: 0.5 });
    g.add(card(rect(pc.x - 0.0065, pc.y - 0.01, pc.x + 0.0065, pc.y + 0.01), { color: '#2E2B27', depth: 0.004, curveSegments: 1 }));
    const gl = card(rect(pc.x - 0.0042, pc.y - 0.007, pc.x + 0.0042, pc.y + 0.006), { material: glass, edgeColor: '#2E2B27', depth: 0.002, curveSegments: 1 }); gl.position.z = 0.0025; g.add(gl);
    const halo = flatHalo('#FFC878', pc.size ?? 0.1); halo.position.set(pc.x, pc.y - 0.01, 0.006); g.add(halo);
    g.position.z = 0.004;
    onHost(pc.on, pc.layer, sideOf(pc.x), g);
    nightItems.push({ set(pw) { glass.emissiveIntensity = 1.8 * pw; halo.material.opacity = 0.5 * pw; } });
  }

  // ======== lights on the house (on the host's own layers)
  if (s.house?.on) {
    const host = ctx.pieces[s.house.on], H = s.house;
    const roofF = host?.mount?.layers?.[H.roof ?? 0]?.frames, faceF = host?.mount?.layers?.[H.facade ?? 1]?.frames;
    if (!roofF || !faceF) throw new Error(`inflatables: '${H.on}' has no roof and facade layers to hang lights on`);
    const w = H.width / 2, hf = H.facadeH, top = hf + (H.pitch ?? 0.11), inset = H.inset ?? 0.12, hx = H.x ?? 0;
    const roofG = { left: new THREE.Group(), right: new THREE.Group() }, faceG = { left: new THREE.Group(), right: new THREE.Group() };
    // C9 bulbs up the hips and along the ridge
    const C9 = ['#FF4A3A', '#3CCB6A', '#3F7BFF', '#FFB23A'], roofB = [];
    const run = (ax, ay, bx, by) => { const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 0.0165)); for (let i = 0; i <= n; i++) roofB.push({ x: hx + ax + (bx - ax) * i / n, y: ay + (by - ay) * i / n + 0.003 }); };
    const eaveX = w + 0.018 - (0.022 + 0.004) * (w + 0.018 - (w - inset)) / (top - hf + 0.022);
    run(-eaveX, hf + 0.004, -(w - inset), top); run(-(w - inset) + 0.0165, top, (w - inset) - 0.0165, top); run(w - inset, top, eaveX, hf + 0.004);
    roofB.forEach((b, i) => { b.c = C9[i % 4]; b.k = 0.8 + 0.1 * Math.abs(b.x - hx) / w; });
    // a star on the ridge
    const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 0.011 : 0.026; const pt = [hx + rr * Math.cos(a), top + 0.034 + rr * Math.sin(a)]; i ? star.lineTo(...pt) : star.moveTo(...pt); }
    const starMat = new THREE.MeshStandardMaterial({ color: '#F2D27A', emissive: new THREE.Color('#FFD36A'), emissiveIntensity: 0, roughness: 0.5 });
    const starM = card(star, { material: starMat, edgeColor: '#C9A24E', depth: 0.004, curveSegments: 1 }); starM.position.z = 0.005;
    const post = card(rect(hx - 0.002, top - 0.01, hx + 0.002, top + 0.012), { color: '#6E6A62', depth: 0.002, curveSegments: 1 }); post.position.z = 0.004;
    const starHalo = flatHalo('#FFD36A', 0.075); starHalo.position.set(hx, top + 0.034, 0.008);
    roofG[sideOf(hx + 0.001)].add(post, starM, starHalo);
    for (const side of ['left', 'right']) {
      const list = roofB.filter((b) => sideOf(b.x) === side);
      if (!list.length) continue;
      const B = makeBulbs(list, { r: 0.0048, z: 0.006, halo: 0.034, haloK: 0.75, pale: 0.5 }); roofG[side].add(B.group);
      items.push({ k: 0.82, set(pw, t) { B.set(pw, t, night.k); } });
    }
    items.push({ k: 0.96, set(pw, t) { starMat.emissiveIntensity = 1.4 * pw; starHalo.material.opacity = (0.4 + 0.08 * Math.sin(t * 2)) * pw * night.k; } });
    // icicle lights under the eave, and mini lights round the upstairs windows
    const ice = [], wins = [];
    for (let x = -w + 0.006; x <= w - 0.006; x += 0.0085) { const n = 1 + Math.floor(R() * 4); for (let j = 0; j < n; j++) ice.push({ x: hx + x, y: hf - 0.004 - j * 0.0068, c: '#EEF3FF', k: 0.7 }); }
    const bays = H.bays ?? 5, bw = 0.042, mx = 0.075, bx = (i) => -w + mx + ((2 * w - 2 * mx) * i) / (bays - 1);
    for (let i = 0; i < bays; i++) {
      const x0 = hx + bx(i) - bw / 2 - 0.008, x1 = hx + bx(i) + bw / 2 + 0.008, y0 = 0.124 - 0.008, y1 = 0.18 + 0.008;
      for (let x = x0; x <= x1 + 1e-6; x += (x1 - x0) / 7) wins.push({ x, y: y1 }, { x, y: y0 });
      for (let y = y0 + (y1 - y0) / 6; y < y1 - 1e-6; y += (y1 - y0) / 6) wins.push({ x: x0, y }, { x: x1, y });
    }
    wins.forEach((b) => { b.c = '#FFD9A0'; });
    for (const side of ['left', 'right']) {
      const li = ice.filter((b) => sideOf(b.x) === side), lw = wins.filter((b) => sideOf(b.x) === side);
      if (li.length) { const B = makeBulbs(li, { r: 0.0021, z: 0.0045, halo: 0.012, haloK: 0.5, pale: 0.8 }); faceG[side].add(B.group); items.push({ k: 0.7, set(pw, t) { B.set(pw, t, night.k); } }); }
      if (lw.length) { const B = makeBulbs(lw, { r: 0.0021, z: 0.0045, halo: 0.012, haloK: 0.45, pale: 0.7 }); faceG[side].add(B.group); items.push({ k: 0.66, set(pw, t) { B.set(pw, t, night.k); } }); }
    }
    // a wash of coloured light on the facade from the yard below (night)
    for (const sg of [-1, 1]) {
      const wash = flatHalo('#FFB8A0', w * 1.6, hf * 1.1); wash.position.set(hx + sg * w * 0.5, hf * 0.35, 0.003);
      faceG[sg < 0 ? 'left' : 'right'].add(wash);
      items.push({ k: 0.5, set(pw) { wash.material.opacity = 0.1 * pw * night.k; } });
    }
    for (const side of ['left', 'right']) {
      if (roofG[side].children.length) parts.push({ obj: noAO(roofG[side]), frame: (sp, m) => m.copy(roofF(sp)[side]) });
      if (faceG[side].children.length) parts.push({ obj: noAO(faceG[side]), frame: (sp, m) => m.copy(faceF(sp)[side]) });
    }
  }

  // ======== assemble the three layers
  const keep = new Set();
  for (const ob of ornaments) keep.add(ob.swing);
  for (const bu of blowups) keep.add(bu.root);
  keep.add(slide); keep.add(cut); for (const g of keepS) keep.add(g);
  for (const L of [Y, Lw, S]) {
    for (const side of ['left', 'right']) {
      mergeStatic(L.halves[side], (o) => keep.has(o));
      parts.push(halfPart(L.halves[side], L.frames, side));
      const g = new THREE.Group(); const st = aoStrip(side === 'left' ? -L.reach[0] : 0, side === 'left' ? 0 : L.reach[1], 0.04, s.footStrength ?? 0.2); st.position.z = -0.006; g.add(st);
      parts.push(halfPart(g, L.frames, side, { ao: true }));
    }
  }

  // ======== the extension cord: a pull-tab that springs back. Every pull plugs it all in from the start: by day the
  // wave runs, everything stays lit `hold` seconds, then goes dark again; at night (all on anyway) a pull sets off a
  // bright flare and every inflatable bounces.
  let P = 0, tNow = 0, holdUntil = -1, fired = false, flare = 0;
  const fire = () => {
    fired = true;
    holdUntil = Math.max(holdUntil, tNow + (s.tab?.hold ?? 5));
    if (night.k > 0.5) { flare = 1; blowups.forEach((bu, i) => { if (!bu.b.rival) bu.st.hopAt = tNow + 0.1 + i * 0.12; }); }
  };
  const tab = makePullTab(ctx, {
    ...s.tab, page: s.tab?.page || 'near', color: s.tab?.color || pal.cord || '#E07A2E', backTime: s.tab?.backTime ?? 0.5,
    onBegin() { fired = false; if (night.k < 0.5) { P = 0; holdUntil = -1; } }, // unplug, so this pull replays the wave from dark
    onEnd() { if (!fired && tab.k > 0.3) fire(); if (fired) holdUntil = Math.max(holdUntil, tNow + (s.tab?.hold ?? 5) * 0.8); },
  });
  parts.push(tab.part); proxies.push(...tab.proxies);

  // ======== power, and the wave
  let placeAll = () => {};
  ctx.lamp((k) => {
    // a jump (the page opened at night, or the theme was set at once) lands lit and standing; a dial turn runs the wave
    const jump = Math.abs(k - night.k) > 0.5;
    night.k = k;
    if (jump) {
      P = Math.max(k, tNow < holdUntil ? 1 : 0);
      for (const it of items) it.set(sstep(it.k * 0.55, it.k * 0.55 + 0.45, P), tNow);
      for (const bu of blowups) { bu.st.f = bu.st.pw; bu.st.v = 0; }
    }
    placeAll(tNow, 0);
  });
  const applyCar = () => {
    slide.position.x = cs.x; flip.rotation.y = cs.dir === 1 ? 0 : Math.PI; flip.position.z = cs.dir === 1 ? 0 : 0.004;
    const L = car.lights; L.head.material.opacity = 0.9 * night.k; L.beam.material.opacity = 0.3 * night.k; L.tail.material.opacity = 0.8 * night.k;
    L.flash.material.opacity = cs.flash * (0.55 + 0.45 * night.k);
  };
  const Pc = 24, far = (cSide === 'left' ? lo : hi) + (cSide === 'left' ? 1 : -1) * (car.L / 2 + 0.01), stop = cSide === 'left' ? hi - car.L / 2 - 0.02 : lo + car.L / 2 + 0.03;
  const toward = cSide === 'left' ? 1 : -1;
  const ease = (u) => u * u * (3 - 2 * u);
  const carAt = (u) => {
    if (u < 0.36) return { x: far + (stop - far) * ease(u / 0.36), dir: toward };
    if (u < 0.62) return { x: stop, dir: toward };
    if (u < 0.64) return { x: stop, dir: -toward };
    if (u < 0.92) return { x: stop + (far - stop) * ease((u - 0.64) / 0.28), dir: -toward };
    return { x: far, dir: -toward };
  };
  cs.x = far; cs.dir = toward;
  placeAll = (t, dt) => {
    const boost = 1 + 1.1 * flare;
    for (const it of items) it.set(sstep(it.k * 0.55, it.k * 0.55 + 0.45, P) * boost, t);
    for (const it of nightItems) it.set(night.k, t);
    for (const bu of blowups) {
      const { st, body, neck, sway, halo, P: pp, b } = bu;
      const f = Math.max(0, Math.min(1.12, st.f)), fs = Math.min(1, f);
      // slumped: the body sags to about half and leans, the head flops over sideways (face and hat still facing the reader)
      const sy = 0.52 + 0.48 * f, sx = 1 + 0.1 * (1 - fs);
      const hp = st.hop < 0.7 ? hop(st.hop / 0.7, 0.018) : { y: 0, sx: 1, sy: 1 };
      body.scale.set(sx * hp.sx, sy * hp.sy, 1);
      neck.position.set(pp.pivot[0] * sx, pp.pivot[1] * sy * hp.sy, 0.004);
      neck.rotation.x = 0.22 * (1 - fs); neck.rotation.z = 1.0 * (1 - fs) * st.side;
      neck.scale.setScalar(0.9 + 0.1 * fs);
      sway.position.y = hp.y;
      sway.rotation.z = st.a + 0.2 * (1 - fs) * st.side;
      for (const m of [pp.body.mat, pp.head.mat]) m.emissiveIntensity = 0.62 * Math.min(1.9, st.pw) * fs;
      halo.material.opacity = 0.35 * st.pw * fs * (0.25 + 0.75 * night.k);
      void b;
    }
    for (const ob of ornaments) {
      const { st } = ob;
      const spinE = st.spinT < 1 ? st.spinFrom + (st.spinTo - st.spinFrom) * ease(st.spinT) : st.spinTo;
      ob.spin.rotation.y = spinE + 0.6 * Math.sin(t * 0.45 + st.ph);
      ob.swing.rotation.z = 0.05 * Math.sin(t * 0.9 + st.ph * 1.3);
    }
    applyCar();
    void dt;
  };
  placeAll(0, 0);
  return {
    parts, pokes, proxies,
    targets: pokes.flatMap((pk) => pk.targets),
    drag: tab.drag, nudge: () => tab.nudge(),
    actions: {
      plug() { if (night.k < 0.5) P = 0; fire(); },
      honk,
      wobble(i = 0) { pokes[ornaments.length + i]?.run(); },
      spin(i = 0) { pokes[i]?.run(); },
    },
    tick(t, dt, loops) {
      tNow = t; const rawDt = Math.min(dt, 0.5); dt = Math.min(dt, 0.05);
      // the cord: a pull past half way plugs it in (once per pull); the hold keeps it lit after the tab springs back
      if (tab.pulling && !fired && tab.k > 0.55) fire();
      const busy = tab.tick(dt);
      const want = Math.max(night.k, tab.k * 0.6, t < holdUntil ? 1 : 0);
      // power runs up in a wave (about 1.2 s), and drops a little faster
      P += Math.sign(want - P) * Math.min(Math.abs(want - P), rawDt * (want > P ? 0.85 : 1.2));
      flare = Math.max(0, flare - rawDt / 1.3);
      // each inflatable fills toward its own share of the wave, with a springy overshoot as it stands up
      for (const bu of blowups) {
        const st = bu.st, target = st.pw;
        // wind: a slow sway once it is up, and a damped wobble after a tap
        const wind = loops ? 0.035 * Math.min(1, st.f) * Math.sin(t * 1.1 + st.ph) * (0.7 + 0.3 * Math.sin(t * 0.37 + st.ph * 2)) : 0;
        const n = Math.ceil(rawDt / 0.02), h = rawDt / n;
        for (let i = 0; i < n; i++) {
          st.v += (38 * (target - st.f) - 6.5 * st.v) * h; st.f += st.v * h;
          if (st.f < -0.05) { st.f = -0.05; st.v = 0; }
          st.av += (-30 * (st.a - wind) - 3.2 * st.av) * h; st.a += st.av * h;
        }
        if (st.hopAt != null && t >= st.hopAt) { st.hop = 0; st.hopAt = null; }
        if (st.hop < 0.7) st.hop += rawDt;
      }
      // the lookers: the kid points now and then, the phone goes up (its screen glows on them at night)
      for (const lk of lookers) {
        const cyc = (t + lk.ph * 3) % 7, up = loops ? sstep(0, 0.6, cyc) * (1 - sstep(3.2, 3.9, cyc)) : 1;
        if (lk.o.point) lk.arm.rotation.z = 0.15 + up * (2.35 + 0.12 * Math.sin(t * 5));
        else if (lk.o.phone) lk.arm.rotation.z = 0.1 + 2.9 * up;
        else lk.arm.rotation.z = 0.1;
        if (lk.glow) lk.glow.material.opacity = 0.55 * night.k * up;
      }
      for (const ob of ornaments) if (ob.st.spinT < 1) ob.st.spinT = Math.min(1, ob.st.spinT + rawDt / 1.8);
      // the car of lookers
      const x0 = cs.x;
      if (loops) {
        const u = ((t / Pc) % 1 + 1) % 1, a = carAt(u);
        cs.x = a.x; cs.dir = a.dir;
        const fl = (u > 0.44 && u < 0.455) || (u > 0.5 && u < 0.515) ? 1 : 0; // two phone flashes while it waits
        cs.flash = Math.max(cs.flash - rawDt * 5, fl);
      } else cs.flash = Math.max(0, cs.flash - dt * 5);
      cs.dist += (cs.x - x0) * cs.dir;
      for (const w of car.wheels) w.rotation.z = -cs.dist / car.r;
      if (cs.hop < 0.7) {
        cs.hop = Math.min(0.7, cs.hop + rawDt); const q = cs.hop / 0.7, up = q < 0.6 ? Math.sin(Math.PI * q / 0.6) : 0;
        car.root.position.y = 0.018 * up; car.root.rotation.z = 0.05 * up;
      }
      placeAll(t, dt);
      return busy || loops || P > 0.001 || cs.flash > 0 || flare > 0 ? 'fast' : false;
    },
    mount: { layers: [Y, Lw, S].map((L) => ({ x0: L.x0, frames: L.frames })), frames: S.frames, x0: p.street.x0, theta, gamma },
  };
}

export const declares6 = { inflatables: inflatablesDeclare };
