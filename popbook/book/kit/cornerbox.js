// Kit, part 7: the collection box on the corner, and a car crawling by to see the lights.
//   corner-box   one V-fold layer at the street: a low kerb strip across both halves; on one half a street
//                collection box on four short legs (plain paint, a seam or two, a blank pickup plate: no eagle, no
//                lettering, no carrier mark) with a pull-down chute and a small fan of holiday envelopes at its lip;
//                on the other half a car in a slit, on a spacer so its wheels sit out on the street. Pull the tab at
//                the reader's edge, or tap the box: the chute drops open, the envelopes tip in and slide down out of
//                sight, the chute snaps shut and the box gives a little jolt. The tab springs back; the envelopes are
//                back at the lip `hold` seconds later, so every pull posts them again from the start. Tap the car: it
//                hops and blinks its headlight. On its own: the car creeps along slowly, almost stops in front of the
//                houses, crawls on, turns at the end and comes back. Night: headlight with a beam and tail light.
import * as THREE from 'three';
import { card, polyShape, printTexture, paperMaterial, aoStrip, glowTexture } from '../engine/paper.js';
import { sstep, popDepth } from '../engine/motion.js';
import { vAngles } from './panorama.js';
import { mergeStatic, ellipse } from './filoli.js';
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
// a flat additive halo lying in the layer's plane (a sprite would cut through an angled layer)
function flatHalo(color, w, h) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h ?? w), new THREE.MeshBasicMaterial({ map: glowTexture(), color: new THREE.Color(color), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.userData.glow = true; m.userData.noAO = true; m.renderOrder = 3;
  return m;
}

// ---------------------------------------------------------------- the plan, shared by declare and build
// The box is drawn at its foot (y 0), centred, front face at z = depth / 2; all of it scales by box.scale.
function plan(s) {
  const [a, b] = s.slot || [0.06, 0.88];
  const lo = Math.min(a, b), hi = Math.max(a, b), sc = s.car?.scale ?? 1;
  const B = { x: s.box?.x ?? -0.32, w: s.box?.w ?? 0.06, h: s.box?.h ?? 0.13, d: s.box?.depth ?? 0.05, k: s.box?.scale ?? 1 };
  B.leg = 0.024; B.dome = B.w * 0.28;
  B.dy0 = B.h * 0.6; B.dy1 = B.dy0 + 0.03; // the chute door, hinged at its foot
  B.hy0 = B.dy0 + 0.003; B.hy1 = B.dy1 - 0.003; B.hw = B.w - 0.02; // the opening behind it
  const env = { w: 0.031, h: 0.021, lift: 0.007 }; // the envelopes stand a little above the chute's handle
  const top = (Math.max(B.h, B.dy1 + env.lift + env.h + 0.004) + 0.01) * B.k;
  const carH = 0.1 * sc, carL = 0.24 * sc;
  const mSide = B.x < 0 ? -1 : 1, cSide = lo < 0 ? -1 : 1;
  const mReach = Math.abs(B.x) + (B.w / 2 + 0.02) * B.k, cReach = Math.max(Math.abs(lo), Math.abs(hi)) + 0.02;
  const room = s.room ?? 0.2; // headroom on the box's half for a layer-figure standing beside it
  const reach = [Math.max(0.12, mSide < 0 ? mReach : 0, cSide < 0 ? cReach : 0, s.reach?.[0] ?? 0), Math.max(0.12, mSide > 0 ? mReach : 0, cSide > 0 ? cReach : 0, s.reach?.[1] ?? 0)];
  const height = [Math.max(0.022, mSide < 0 ? Math.max(top, room) : 0, cSide < 0 ? carH + 0.04 : 0), Math.max(0.022, mSide > 0 ? Math.max(top, room) : 0, cSide > 0 ? carH + 0.04 : 0)];
  return { lo, hi, sc, B, env, carH, carL, reach, height, strip: s.strip ?? 0.02 };
}
function cornerBoxDeclare(s, book) {
  const { theta, gamma } = vAngles(s, book), p = plan(s), sn = Math.sin(theta);
  const out = { vlayers: [{ name: 'corner box', x0: s.x0, theta, gamma, reach: p.reach, height: p.height }], slots: [] };
  out.slots.push({ page: p.lo < 0 ? 'far' : 'near', u0: Math.min(Math.abs(p.lo), Math.abs(p.hi)) * sn, u1: Math.max(Math.abs(p.lo), Math.abs(p.hi)) * sn, x0: -0.75, x1: 0.75 });
  const t = s.tab || {};
  out.slots.push({ page: t.page || 'near', u0: (t.u ?? 0.5) - 0.03, u1: (t.u ?? 0.5) + 0.03, x0: -0.87, x1: -0.55 });
  return out;
}

// ---------------------------------------------------------------- a holiday envelope: flap lines, a stamp, a few address strokes
function makeEnvelope(w, h, base, ink, o = {}) {
  const box = [-w / 2, 0, w / 2, h];
  const tex = printTexture(box, (g) => {
    g.fillStyle = base; g.fillRect(box[0], 0, w, h);
    g.strokeStyle = ink; g.globalAlpha = 0.35; g.lineWidth = 0.0009; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-w / 2 + 0.001, h - 0.001); g.lineTo(0, h * 0.42); g.lineTo(w / 2 - 0.001, h - 0.001); g.stroke(); // the flap
    g.globalAlpha = 0.45; g.lineWidth = 0.0012; // address strokes, no words
    for (const [y, l] of [[h * 0.3, 0.012], [h * 0.2, 0.014], [h * 0.1, 0.01]]) { g.beginPath(); g.moveTo(-0.004, y); g.lineTo(-0.004 + l, y); g.stroke(); }
    g.globalAlpha = 1;
    g.fillStyle = o.stamp || '#3E6A4D'; g.fillRect(w / 2 - 0.009, h - 0.01, 0.006, 0.007); // the stamp
    if (o.seal) { g.fillStyle = o.seal; g.beginPath(); g.arc(0, h * 0.44, 0.0032, 0, 7); g.fill(); } // a round sticker on the flap
  }, 6000, 512);
  const g = new THREE.Group();
  g.add(card(rect(-w / 2, 0, w / 2, h), { material: paperMaterial('#fff', { map: tex }), edgeColor: base, depth: 0.0012, uvBox: box, curveSegments: 1, castShadow: false }));
  if (o.bow) { // a tiny bow on the corner
    const bw = new THREE.Group(); bw.position.set(-w / 2 + 0.007, h - 0.006, 0.0012);
    bw.add(card(ellipse(-0.0038, 0, 0.004, 0.0024, 0.35), { color: o.bow, depth: 0.0012, curveSegments: 8, castShadow: false }), card(ellipse(0.0038, 0, 0.004, 0.0024, -0.35), { color: o.bow, depth: 0.0012, curveSegments: 8, castShadow: false }));
    g.add(bw);
  }
  return g;
}

// ---------------------------------------------------------------- the car: a side view facing +x, origin at its foot, middle
// (the lookers' car of `inflatables`, with plain heads in the front windows and no pointing hand or phone)
function makeCar(pal, sc) {
  const C = { body: pal.car || '#A4463A', dark: pal.carDark || '#7A3029', glass: pal.truckGlass || '#2C3742', tire: pal.tire || '#26231F', hub: pal.hub || '#B9B4AA', hair: ['#2A221E', '#6B4A32'] };
  const L = 0.24, r = 0.019, wy = r + 0.002, x0 = -L / 2, x1 = L / 2;
  const out = [[x0 + 0.004, 0.018], [x1 - 0.006, 0.018], [x1, 0.026], [x1, 0.046], [x1 - 0.014, 0.054], [x1 - 0.058, 0.058], [x1 - 0.082, 0.09], [x0 + 0.03, 0.092], [x0 + 0.012, 0.07], [x0, 0.058], [x0, 0.026]];
  const box = [x0 - 0.002, 0, x1 + 0.002, 0.096];
  const tex = printTexture(box, (g) => {
    g.fillStyle = C.body; g.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
    g.fillStyle = C.dark; g.fillRect(x0, 0.018, L, 0.012);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x0, 0.052, L - 0.02, 0.003);
    const wins = [[x1 - 0.064, 0.06, x1 - 0.084, 0.086, x1 - 0.112, 0.086, x1 - 0.112, 0.06], [x1 - 0.118, 0.06, x1 - 0.118, 0.086, x0 + 0.078, 0.086, x0 + 0.078, 0.06], [x0 + 0.072, 0.06, x0 + 0.072, 0.086, x0 + 0.032, 0.086, x0 + 0.018, 0.064]];
    wins.forEach((w, i) => {
      g.fillStyle = C.glass; g.beginPath(); g.moveTo(w[0], w[1]); for (let k = 2; k < 8; k += 2) g.lineTo(w[k], w[k + 1]); g.closePath(); g.fill();
      if (i > 1) return; // the driver and one passenger, looking at the lights
      const hx = (w[0] + w[4]) / 2, hr = 0.0105;
      g.fillStyle = C.hair[i]; g.beginPath(); g.ellipse(hx, 0.07 + hr, hr, hr * 1.05, 0, 0, 7); g.fill();
      g.beginPath(); g.ellipse(hx, 0.062, hr * 1.5, 0.006, 0, Math.PI, 0); g.fill();
    });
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
  // the lights live outside the flipping card (the caller places them by direction), so they always face the reader
  const head = flatHalo('#FFE2A8', 0.09 * sc), beam = flatHalo('#FFE9BE', 0.28 * sc, 0.08 * sc), tail = flatHalo('#FF4A34', 0.065 * sc);
  root.scale.setScalar(sc);
  return { root, wheels, r: r * sc, L: L * sc, lights: { head, beam, tail }, at: { head: [(x1 + 0.004) * sc, 0.04 * sc], beam: [(x1 + 0.1) * sc, 0.034 * sc], tail: [(x0 - 0.002) * sc, 0.04 * sc] } };
}

// ---------------------------------------------------------------- the piece
export function cornerBox(ctx, s) {
  const pal = ctx.palette, { theta, gamma } = vAngles(s, ctx.book), p = plan(s);
  const frames = layerFrames(s.x0, theta, gamma);
  const { lo, hi, sc, B, env: E } = p;
  const [L, R] = p.reach;
  const halves = { left: new THREE.Group(), right: new THREE.Group() };
  const kerb = pal.kerb || '#D3CBBB';
  halves.left.add(card(rect(-L, 0, 0, p.strip), { color: kerb, depth: 0.004, curveSegments: 1 }));
  halves.right.add(card(rect(0, 0, R, p.strip), { color: kerb, depth: 0.004, curveSegments: 1 }));
  const mSide = B.x < 0 ? 'left' : 'right', cSide = lo < 0 ? 'left' : 'right';

  // ---- the collection box
  const K = { paint: pal.postBox || '#2F4E86', dark: pal.postBoxDark || '#233B66', trim: pal.postBoxTrim || '#D9DEE4', inside: pal.postBoxInside || '#151B26' };
  const { w, h: H, d, leg, dome, dy0, dy1, hy0, hy1, hw } = B;
  const mb = new THREE.Group(), jolt = new THREE.Group(); mb.add(jolt); // jolt: the little shake after the chute shuts, about the foot
  // four short legs on small feet (the back pair shows a little above and behind the front pair)
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const lg = card(rect(lx * (w / 2 - 0.007) - 0.003, 0, lx * (w / 2 - 0.007) + 0.003, leg + 0.004), { color: K.dark, edgeMix: 0.08, depth: 0.006, curveSegments: 1 });
    lg.position.z = lz * (d / 2 - 0.006); jolt.add(lg);
    const ft = card(rect(lx * (w / 2 - 0.007) - 0.0055, 0, lx * (w / 2 - 0.007) + 0.0055, 0.003), { color: K.dark, edgeMix: 0.08, depth: 0.009, curveSegments: 1 });
    ft.position.z = lz * (d / 2 - 0.006); jolt.add(ft);
  }
  // the body: a deep card with a domed top and a real opening behind the chute door
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, leg); shape.lineTo(w / 2, leg); shape.lineTo(w / 2, H - dome);
  shape.absellipse(0, H - dome, w / 2, dome, 0, Math.PI, false); shape.lineTo(-w / 2, leg);
  const hole = new THREE.Path(); hole.moveTo(-hw / 2, hy0); hole.lineTo(-hw / 2, hy1); hole.lineTo(hw / 2, hy1); hole.lineTo(hw / 2, hy0); hole.lineTo(-hw / 2, hy0);
  shape.holes.push(hole);
  const bbox = [-w / 2, leg, w / 2, H];
  const bodyTex = printTexture(bbox, (g) => {
    g.fillStyle = K.paint; g.fillRect(bbox[0], bbox[1], w, H - leg);
    // a soft light down the left, shade down the right (it reads rounded)
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(-w / 2 + 0.004, leg, 0.007, H - leg);
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(w / 2 - 0.008, leg, 0.008, H - leg);
    // seams: where the dome meets the sides, and a base band
    g.strokeStyle = 'rgba(10,16,30,0.35)'; g.lineWidth = 0.0011;
    g.beginPath(); g.moveTo(-w / 2, H - dome); g.lineTo(w / 2, H - dome); g.stroke();
    g.fillStyle = K.dark; g.fillRect(-w / 2, leg, w, 0.008);
    // a blank pickup plate, a few grey rules on it (no words)
    const px0 = -0.015, px1 = 0.015, py0 = leg + 0.024, py1 = leg + 0.046;
    g.fillStyle = K.trim; g.fillRect(px0, py0, px1 - px0, py1 - py0);
    g.strokeStyle = 'rgba(40,46,60,0.35)'; g.lineWidth = 0.0009;
    for (let y = py0 + 0.005; y < py1 - 0.003; y += 0.004) { g.beginPath(); g.moveTo(px0 + 0.004, y); g.lineTo(px1 - 0.004, y); g.stroke(); }
    // the trim round the chute
    g.strokeStyle = 'rgba(10,16,30,0.4)'; g.lineWidth = 0.0012; g.strokeRect(-(w - 0.01) / 2, dy0 - 0.002, w - 0.01, dy1 - dy0 + 0.004);
  }, 2400, 512);
  const body = card(shape, { material: paperMaterial('#fff', { map: bodyTex }), edgeColor: K.paint, edgeMix: 0.06, depth: d, uvBox: bbox, curveSegments: 18 });
  jolt.add(body);
  // the dark inside, plugging the opening from behind
  const inside = card(rect(-hw / 2 - 0.004, hy0 - 0.004, hw / 2 + 0.004, hy1 + 0.004), { color: K.inside, depth: 0.0015, curveSegments: 1, castShadow: false });
  inside.position.z = -d / 2 - 0.0008; jolt.add(inside);
  // the chute door, hinged at its foot, dropping toward the reader; a handle along its top lip
  const door = new THREE.Group(); door.position.set(0, dy0, d / 2 + 0.002);
  const dh = dy1 - dy0, dw = w - 0.012, dbox = [-dw / 2, 0, dw / 2, dh];
  const doorTex = printTexture(dbox, (g) => {
    g.fillStyle = K.paint; g.fillRect(dbox[0], 0, dw, dh);
    g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(-dw / 2, dh - 0.004, dw, 0.004);
    g.strokeStyle = 'rgba(10,16,30,0.3)'; g.lineWidth = 0.001; g.strokeRect(-dw / 2 + 0.003, 0.003, dw - 0.006, dh - 0.006);
  }, 2400, 512);
  door.add(card(rect(-dw / 2, 0, dw / 2, dh), { material: paperMaterial('#fff', { map: doorTex }), edgeColor: K.paint, edgeMix: 0.08, depth: 0.003, uvBox: dbox, curveSegments: 1 }));
  const handle = card(rect(-0.013, dh - 0.008, 0.013, dh - 0.002), { color: K.trim, edgeColor: '#8E96A0', depth: 0.003, curveSegments: 1 }); handle.position.z = 0.003; door.add(handle);
  jolt.add(door);
  // the envelopes: a small fan, red and cream, one with a bow and one sealed with a sticker, standing at the chute lip
  const envG = new THREE.Group(), envIn = new THREE.Group(); envG.add(envIn);
  const red = pal.envelopeAlt || '#B8403A', cream = pal.envelope || '#F6F0E2', ink = pal.envelopeInk || '#5A4A40';
  [[-0.007, 0.002, 0.2, cream, { bow: red }], [0.006, 0.0, -0.16, red, { seal: cream, stamp: '#E9CF8A' }], [0.0, -0.002, 0.03, cream, { seal: red }]].forEach(([x, y, rz, col, o], i) => {
    const e = makeEnvelope(E.w, E.h, col, ink, o); e.position.set(x, y, i * 0.0016); e.rotation.z = rz; envIn.add(e);
  });
  jolt.add(envG);
  // hit box: the box, its chute and the envelopes (fingertip-sized)
  const boxProxy = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, H + 0.03, d + 0.02), new THREE.MeshBasicMaterial({ visible: false })); boxProxy.userData.hitProxy = true;
  const bph = new THREE.Group(); bph.position.set(0, H / 2 + 0.01, 0); bph.add(boxProxy); jolt.add(bph);
  mb.position.set(B.x, 0, 0.012 + d / 2 * B.k); mb.scale.setScalar(B.k);
  halves[mSide].add(noAO(mb));
  const boxAO = aoStrip(B.x - (w / 2 + 0.012) * B.k, B.x + (w / 2 + 0.012) * B.k, 0.05, 0.32); boxAO.position.z = 0.012 + d / 2 * B.k; halves[mSide].add(boxAO);

  // ---- the car in a slit along the other half, on a spacer out on the street
  const car = makeCar(pal, sc);
  const flip = new THREE.Group(); flip.add(car.root);
  const off = s.car?.standoff ?? 0.1; // far enough out that both wheels sit on the asphalt, clear of the kerb
  const slide = new THREE.Group(); slide.add(flip); slide.position.set(0, 0.004, off);
  const carProxy = new THREE.Mesh(new THREE.BoxGeometry(car.L, p.carH, 0.03), new THREE.MeshBasicMaterial({ visible: false })); carProxy.userData.hitProxy = true;
  const cph = new THREE.Group(); cph.position.y = p.carH / 2; cph.add(carProxy); slide.add(cph);
  slide.add(aoStrip(-car.L / 2, car.L / 2, 0.03, 0.35));
  const cut = new THREE.Mesh(new THREE.PlaneGeometry(hi - lo + 0.02, 0.0032), new THREE.MeshBasicMaterial({ color: '#2a2418', transparent: true, opacity: 0.16, depthWrite: false }));
  cut.position.set((lo + hi) / 2, 0.012, 0.0026); cut.renderOrder = 2;
  halves[cSide].add(cut, noAO(slide));

  mergeStatic(halves.left, (o) => o === mb || o === slide || o === cut || o === boxAO);
  mergeStatic(halves.right, (o) => o === mb || o === slide || o === cut || o === boxAO);
  const parts = [halfPart(halves.left, frames, 'left'), halfPart(halves.right, frames, 'right')];
  for (const [side, a, b] of [['left', -L, 0], ['right', 0, R]]) {
    const g = new THREE.Group(); const st = aoStrip(a, b, 0.04, s.footStrength ?? 0.2); st.position.z = -0.006; g.add(st);
    parts.push(halfPart(g, frames, side, { ao: true }));
  }

  // ---- the pull-tab: it springs back as soon as it is let go; the posting plays on from there, so every pull starts it
  // again from the beginning
  const tab = makePullTab(ctx, { ...s.tab, page: s.tab?.page || 'near', color: s.tab?.color || red, backTime: s.tab?.backTime ?? 0.35 });
  parts.push(tab.part);

  // ---- the posting, one timeline tau 0..1: the chute drops open (0..0.3), the envelopes come down onto it (0.2..0.5),
  // slide in (0.5..0.62) and down out of sight (0.62..0.72), the chute snaps shut (0.7..0.84) and the box jolts (0.84..1)
  const ease = (u) => u * u * (3 - 2 * u), seg = (a, b, x) => Math.max(0, Math.min(1, (x - a) / (b - a)));
  const lerp = (a, b, u) => a + (b - a) * u;
  const A = { y: dy1 + E.lift, z: d / 2 + 0.012, rx: -0.08 }, Bt = { y: hy0 + 0.001, z: d / 2 + 0.008, rx: -0.6 };
  const Cn = { y: hy0 + 0.001, z: d / 2 - 0.012, rx: -0.6 }, Dn = { y: hy0 - 0.026, z: d / 2 - 0.014, rx: -0.6 };
  const OPEN = 1.25;
  const mo = { mode: 'idle', tau: 0, peak: 0, holdUntil: 0, was: false, appear: 1 };
  const hold = s.hold ?? 2.5;
  let tNow = 0;
  const placeBox = () => {
    const tau = mo.tau;
    // the door: open, shut, a small rebound
    let th = OPEN * ease(seg(0, 0.3, tau));
    if (tau > 0.7) th = OPEN * (1 - ease(seg(0.7, 0.84, tau)));
    if (tau > 0.84) { const v = seg(0.84, 0.95, tau); th = 0.14 * Math.sin(Math.PI * v) * (1 - v); }
    door.rotation.x = th;
    // the envelopes
    let q;
    if (tau < 0.2) q = A;
    else if (tau < 0.5) { const u = ease(seg(0.2, 0.5, tau)); q = { y: lerp(A.y, Bt.y, u), z: lerp(A.z, Bt.z, u), rx: lerp(A.rx, Bt.rx, u) }; }
    else if (tau < 0.62) { const u = ease(seg(0.5, 0.62, tau)); q = { y: lerp(Bt.y, Cn.y, u), z: lerp(Bt.z, Cn.z, u), rx: Bt.rx }; }
    else { const u = seg(0.62, 0.72, tau) ** 1.6; q = { y: lerp(Cn.y, Dn.y, u), z: lerp(Cn.z, Dn.z, u), rx: Cn.rx }; }
    envG.position.set(0, q.y, q.z); envG.rotation.x = q.rx;
    envG.visible = tau < 0.72;
    // they gather into a neat stack as they go in (the fan closes)
    const gather = ease(seg(0.25, 0.5, tau));
    envIn.children.forEach((e, i) => { e.rotation.z = [0.2, -0.16, 0.03][i] * (1 - gather); e.position.x = [-0.007, 0.006, 0][i] * (1 - gather); });
    // back at the lip after the hold: they pop up into place
    const ap = mo.appear; envIn.scale.setScalar(0.7 + 0.3 * ease(ap)); envIn.position.y = -0.01 * (1 - ease(ap));
    // the jolt after the chute shuts
    const v = seg(0.84, 1, tau), j = tau > 0.84 && tau < 1 ? Math.sin(2 * Math.PI * v * 1.5) * (1 - v) : 0;
    jolt.rotation.z = 0.035 * j; jolt.scale.set(1 + 0.012 * Math.abs(j), 1 - 0.02 * Math.abs(j), 1);
  };
  placeBox();
  const post = () => { mo.tau = 0; mo.appear = 1; mo.mode = 'play'; mo.rate = 1 / 2.4; }; // a tap posts them from the start

  // ---- the car: creeps along, almost stops in front of the houses, crawls on, turns at the end and comes back
  const xa = lo + car.L / 2 + 0.012, xb = hi - car.L / 2 - 0.012, toward = cSide === 'right' ? -1 : 1; // first trip runs toward the gutter
  const TRIP = s.car?.trip ?? 20, PAUSE = 1.4, PER = 2 * (TRIP + PAUSE);
  // time density: a smooth start and stop, and a slow crawl in the middle of the trip (the lights)
  const N = 240, cum = new Float32Array(N + 1);
  for (let i = 1; i <= N; i++) { const q = (i - 0.5) / N; const v = sstep(0, 0.12, q) * sstep(1, 0.88, q) * (1 - 0.86 * Math.exp(-(((q - (s.car?.slowAt ?? 0.5)) / 0.15) ** 2))); cum[i] = cum[i - 1] + v; }
  for (let i = 1; i <= N; i++) cum[i] /= cum[N];
  const along = (u) => { const f = u * N, i = Math.min(N - 1, Math.floor(f)); return cum[i] + (cum[i + 1] - cum[i]) * (f - i); };
  const start = toward === -1 ? xb : xa, end = toward === -1 ? xa : xb;
  const carAt = (t) => {
    const ph = (((t + (s.car?.at ?? 0.42) * TRIP) % PER) + PER) % PER;
    if (ph < TRIP) return { x: lerp(start, end, along(ph / TRIP)), dir: toward };
    if (ph < TRIP + PAUSE) return { x: end, dir: ph < TRIP + PAUSE * 0.6 ? toward : -toward };
    if (ph < 2 * TRIP + PAUSE) return { x: lerp(end, start, along((ph - TRIP - PAUSE) / TRIP)), dir: -toward };
    return { x: start, dir: ph < 2 * TRIP + PAUSE * 1.6 ? -toward : toward };
  };
  const cs = { ...carAt(0), dist: 0, hop: 9, blink: 0, lamps: 0 };
  // the car's lights on the slide (in front of the card whichever way it faces), and a pool of headlight on the road ahead
  const Lt = car.lights; slide.add(Lt.head, Lt.beam, Lt.tail);
  const pageC = cSide === 'right' ? 'near' : 'far', sgC = cSide === 'right' ? 1 : -1;
  const roadPool = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.3), new THREE.MeshBasicMaterial({ map: glowTexture(), color: new THREE.Color(pal.lamp || '#FFD08A'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  roadPool.rotation.x = -Math.PI / 2; roadPool.renderOrder = 2; roadPool.userData.noAO = true;
  const poolG = new THREE.Group(); poolG.add(roadPool);
  parts.push({ obj: poolG, noFit: true, frame: (sp, m) => sp.pageFrame(pageC, m) });
  const placeCar = () => {
    slide.position.x = cs.x; flip.rotation.y = cs.dir === 1 ? 0 : Math.PI; flip.position.z = cs.dir === 1 ? 0 : 0.004;
    const k = cs.lamps, bl = cs.blink, lift = car.root.position.y;
    for (const n of ['head', 'beam', 'tail']) Lt[n].position.set(cs.dir * car.at[n][0], car.at[n][1] + lift, 0.014);
    Lt.head.material.opacity = Math.max(k, bl); Lt.beam.material.opacity = Math.max(0.5 * k, 0.45 * bl); Lt.tail.material.opacity = 0.95 * k;
    // the pool: on the page, ahead of the nose and out toward the reader (front-view x along the half, standoff o off the layer)
    const sv = Math.abs(cs.x + cs.dir * (car.L / 2 + 0.11)), o = off + 0.03;
    roadPool.position.set(s.x0 + sv * Math.cos(theta) - o * Math.sin(theta), 0.0016, sgC * (sv * Math.sin(theta) + o * Math.cos(theta)));
    roadPool.material.opacity = 0.55 * k;
  };
  placeCar();
  ctx.lamp((k) => { cs.lamps = k; placeCar(); });
  const honk = () => { if (cs.hop > 0.7) { cs.hop = 0; cs.blink = 1; } };

  const boxTargets = [boxProxy], carTargets = [carProxy];
  for (const o of [body, door, envG]) o.traverse((m) => { if (m.isMesh) boxTargets.push(m); });
  car.root.traverse((m) => { if (m.isMesh && !m.userData.glow) carTargets.push(m); });
  return {
    parts, targets: [...boxTargets, ...carTargets],
    proxies: [{ mesh: bph, size: 0.12 }, { mesh: cph, size: 0.14 }, ...tab.proxies],
    drag: tab.drag, nudge: () => tab.nudge(),
    pokes: [
      { targets: boxTargets, run: post, hover(on) { mb.position.z = 0.012 + d / 2 * B.k + (on ? 0.003 : 0); } },
      { targets: carTargets, run: honk, hover(on) { slide.position.z = off + (on ? 0.003 : 0); } },
    ],
    actions: { post, honk, state(o) { if (o) Object.assign(o, { mode: mo.mode, tau: mo.tau, tab: tab.k }); } }, // state: for test scripts
    tick(t, dt, loops) {
      tNow = t; dt = Math.min(dt, 0.05);
      const tabBusy = tab.tick(dt);
      if (tab.pulling) { // a new pull posts them again from the start: the chute follows the hand from shut
        if (!mo.was) { mo.mode = 'drag'; mo.peak = 0; mo.tau = 0; mo.appear = 1; }
        mo.peak = Math.max(mo.peak, tab.k);
        mo.tau += (0.5 * tab.k - mo.tau) * Math.min(1, dt * 10);
      } else if (mo.was) { // let go: a real pull plays the rest; a nudge of a pull settles back
        mo.mode = mo.peak > 0.25 ? 'play' : 'fall'; mo.rate = 1 / 1.6;
      } else if (mo.mode === 'play') { mo.tau = Math.min(1, mo.tau + dt * mo.rate); if (mo.tau >= 1) { mo.mode = 'hold'; mo.holdUntil = t + hold; } }
      else if (mo.mode === 'hold') { if (t > mo.holdUntil) { mo.mode = 'back'; mo.tau = 0; mo.appear = 0; } }
      else if (mo.mode === 'back') { mo.appear = Math.min(1, mo.appear + dt / 0.45); if (mo.appear >= 1) mo.mode = 'idle'; }
      else if (mo.mode === 'fall') { mo.tau = Math.max(0, mo.tau - dt / 0.6); if (mo.tau <= 0) mo.mode = 'idle'; }
      else mo.tau = 0.3 * tab.k; // idle: the engine's hint wiggle peeks the chute
      mo.was = tab.pulling;
      placeBox();
      const x0 = cs.x;
      if (loops) { const a = carAt(t); cs.x = a.x; cs.dir = a.dir; }
      cs.dist += (cs.x - x0) * cs.dir;
      for (const wh of car.wheels) wh.rotation.z = -cs.dist / car.r;
      cs.blink = Math.max(0, cs.blink - dt * 2.2);
      if (cs.hop < 0.7) {
        cs.hop = Math.min(0.7, cs.hop + dt); const q = cs.hop / 0.7, up = q < 0.6 ? Math.sin(Math.PI * q / 0.6) : 0;
        car.root.position.y = 0.018 * up; car.root.rotation.z = 0.05 * up;
      }
      placeCar();
      return tabBusy || mo.mode !== 'idle' || cs.hop < 0.7 || cs.blink > 0 || loops ? 'fast' : false;
    },
    mount: { layers: [{ x0: s.x0, frames }], frames, x0: s.x0, theta, gamma },
  };
}

export const declares7 = { cornerBox: cornerBoxDeclare };
