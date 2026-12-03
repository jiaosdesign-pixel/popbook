// Kit, part 4: a gate on the side-bound panorama (SFO, Nov 2026).
//   gate-plane      the apron outside a gate window as one V-fold layer: a jet bridge with its gate sign on one half,
//                   a paper airliner parked nose-in to it on the other, a baggage tug and two carts shuttling under
//                   the bridge, a light mast. Pull the tab at the reader's edge: the jet bridge's cab pulls in from the
//                   door, then a pushback tug backs the plane along its slit, tail first; let go and it all runs back.
//                   On its own: the tug runs its carts out and back, the plane's red beacon blinks. Night: cabin windows, bridge windows, the mast lamp.
//                   Options: airliners at the next gates on a second layer (tails), apron paint with taxiway lights,
//                   cones, a red barrier row.
//   travelers      strangers in the terminal on a host layer: backs to the reader at the glass, or walking past
//                   pulling a carry-on; warm pools on the floor at night.
import * as THREE from 'three';
import { card, polyShape, printTexture, paperMaterial, aoStrip, glowSprite, glowTexture, roundRect } from '../engine/paper.js';
import { sstep } from '../engine/motion.js';
import { vAngles } from './panorama.js';
import { mergeStatic, rng, ellipse, capsule } from './filoli.js';
import { makePullTab } from './panorama2.js';

function layerFrames(x0, theta, gamma) {
  const f = { right: new THREE.Matrix4(), left: new THREE.Matrix4() };
  let sp0 = null, phi0 = null;
  return (sp) => { if (sp !== sp0 || sp.phi !== phi0) { sp.vlayer(x0, theta, gamma, f); sp0 = sp; phi0 = sp.phi; } return f; };
}
const halfPart = (obj, frames, side, extra = {}) => ({ obj, frame: (sp, m) => m.copy(frames(sp)[side]), ...extra });
const rect = (x0, y0, x1, y1) => polyShape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
const noAO = (obj) => { obj.traverse((m) => { if (m.isMesh) m.userData.noAO = true; }); return obj; };

// the front-view plan, shared by declare and build. The plane sits on the side `planeSide` (-1 left, the far page;
// 1 right) with its nose at the crease end of the bridge; the bridge, the tug and the mast are on the other half.
function plan(s) {
  const ps = s.planeSide === 1 ? 1 : -1, len = s.len ?? 0.52, nose = s.nose ?? 0.03, travel = s.travel ?? 0.22;
  const tail = len * 0.31 + 0.03, bridgeEnd = s.bridge ?? 0.36, bridgeY = s.bridgeY ?? 0.07, bridgeH = s.bridgeH ?? 0.05;
  const sign = { x: s.signX ?? 0.08, y: bridgeY + bridgeH + 0.045, w: s.signW ?? 0.09, h: (s.signW ?? 0.09) * 0.64 };
  const mast = s.mast === false ? null : { x: s.mast ?? 0.56, h: s.mastH ?? 0.34 };
  // the carts trail 0.15 behind the tug: it turns round no closer to the crease than that, or the last cart would
  // hang past the crease and poke out of the spine as the book closes
  const tugK = s.tugScale ?? 1;
  const tug = s.tug === false ? null : { a: Math.max(s.tugFrom ?? 0.1, 0.155 * tugK), b: s.tugTo ?? 0.5, k: tugK };
  const planeReach = nose + len + travel + 0.04;
  const otherReach = Math.max(bridgeEnd + 0.06, mast ? mast.x + 0.05 : 0, tug ? tug.b + 0.08 * tug.k : 0);
  const otherH = Math.max(sign.y + sign.h / 2 + 0.008, mast ? mast.h + 0.02 : 0);
  // other airliners parked at the next gates, on their own layer behind this one: [{ x (signed), len, dir }]
  const tails = s.tails ? { x0: s.tails.x0 ?? (s.x0 + 0.24), planes: s.tails.planes || [] } : null;
  if (tails) {
    // on the same layer: the control tower ({x, h}) and an elevated people mover ({from, to, y, cars, beam})
    const tw = s.tails.tower, tr = s.tails.train;
    tails.tower = tw ? { x: tw.x ?? -0.26, h: tw.h ?? 0.42 } : null;
    tails.train = tr ? { a: tr.from ?? 0.08, b: tr.to ?? 0.86, y: tr.y ?? 0.2, cars: tr.cars ?? 3, beam: tr.beam ?? 0.9, period: tr.period ?? 18 } : null;
    const side = (sg) => tails.planes.filter((q) => Math.sign(q.x) === sg);
    const r = (sg) => Math.max(0.05, ...side(sg).map((q) => Math.abs(q.x) + (q.len ?? 0.34) * 0.75 + 0.02),
      tails.tower && Math.sign(tails.tower.x) === sg ? Math.abs(tails.tower.x) + 0.06 : 0, tails.train && Math.sign(tails.train.a) === sg ? tails.train.beam + 0.01 : 0);
    const h = (sg) => Math.max(0.02, ...side(sg).map((q) => (q.len ?? 0.34) * 0.31 + 0.03),
      tails.tower && Math.sign(tails.tower.x) === sg ? tails.tower.h + 0.01 : 0, tails.train && Math.sign(tails.train.a) === sg ? tails.train.y + 0.045 : 0);
    tails.reach = [r(-1), r(1)]; tails.height = [h(-1), h(1)];
  }
  // the terminal behind it all: a wave-roofed hall on one stretch, plain blocks with windows elsewhere
  const T = s.terminal;
  const terminal = T ? { x0: T.x0 ?? 0.3, reach: T.reach || [0.96, 0.96], wave: T.wave || [-0.92, -0.08], bays: T.bays ?? 3, glassH: T.glassH ?? 0.075, roofH: T.roofH ?? 0.135, blocks: T.blocks || [] } : null;
  if (terminal) {
    const hs = (sg) => Math.max(0.03, Math.sign(terminal.wave[0]) === sg ? terminal.roofH : 0, ...terminal.blocks.filter((b) => Math.sign(b[0]) === sg).map((b) => b[2])) + 0.01;
    terminal.height = [hs(-1), hs(1)];
  }
  return { ps, len, nose, travel, tail, bridgeEnd, bridgeY, bridgeH, sign, mast, tug, planeReach, otherReach, otherH, tails, terminal };
}
function gateDeclare(s, book) {
  const { theta, gamma } = vAngles(s, book), p = plan(s), sn = Math.sin(theta);
  const reach = p.ps < 0 ? [p.planeReach, p.otherReach] : [p.otherReach, p.planeReach];
  const height = p.ps < 0 ? [p.tail + 0.01, p.otherH] : [p.otherH, p.tail + 0.01];
  const t = s.tab || {}, tabPage = t.page || (p.ps < 0 ? 'far' : 'near');
  return {
    vlayers: [{ name: 'gate', x0: s.x0, theta, gamma, reach, height }, ...(p.tails ? [{ name: 'next gates', x0: p.tails.x0, theta, gamma, reach: p.tails.reach, height: p.tails.height }] : []),
      ...(p.terminal ? [{ name: 'terminal', x0: p.terminal.x0, theta, gamma, reach: p.terminal.reach, height: p.terminal.height }] : [])],
    slots: [
      // the slit the plane's gear rides in, and the tab at the reader's edge
      { page: p.ps < 0 ? 'far' : 'near', u0: p.nose * sn, u1: (p.nose + p.travel + 0.05) * sn, x0: -0.75, x1: 0.75 },
      { page: tabPage, u0: (t.u ?? 0.5) - 0.03, u1: (t.u ?? 0.5) + 0.03, x0: -0.87, x1: -0.55 },
    ],
  };
}

// the airliner in side view, nose toward +x, its main gear at x = 0. Drawn once as a print with a lit twin for night.
function* makePlane(pal, len) {
  const L = len, H = L * 0.31; // fuselage to fin tip
  const C = { body: pal.planeBody || '#F3F1EC', belly: pal.planeBelly || '#C9CDD3', tail: pal.planeTail || '#2E58A8', tailLight: pal.planeTailLight || '#6E93D6', ink: pal.planeInk || '#2B2E35', engine: pal.planeEngine || '#D9DCE0', win: pal.planeWindow || '#3A4150' };
  const fy = 0.028, fh = L * 0.115; // fuselage bottom, height
  const xT = -L * 0.72, xN = L * 0.28; // tail end, nose tip (gear at 0)
  const body = new THREE.Shape();
  body.moveTo(xT, fy + fh * 0.62);
  body.lineTo(xT + L * 0.06, fy + fh);                         // tail cone top
  body.lineTo(xN - L * 0.1, fy + fh);                          // crown
  body.quadraticCurveTo(xN - L * 0.02, fy + fh * 0.98, xN, fy + fh * 0.42); // the nose
  body.quadraticCurveTo(xN - 0.004, fy + fh * 0.05, xN - L * 0.07, fy);
  body.lineTo(xT + L * 0.2, fy);
  body.quadraticCurveTo(xT + L * 0.08, fy + fh * 0.2, xT, fy + fh * 0.62);
  // fin: swept, from the tail cone up to the tip
  const fin = polyShape([[xT + L * 0.03, fy + fh * 0.9], [xT + L * 0.21, fy + fh * 0.98], [xT + L * 0.12, H], [xT + L * 0.04, H]]);
  const stab = polyShape([[xT + L * 0.01, fy + fh * 0.72], [xT + L * 0.12, fy + fh * 0.78], [xT + L * 0.03, fy + fh * 0.92], [xT - L * 0.01, fy + fh * 0.88]]);
  const box = [xT - 0.01, 0, xN + 0.01, H + 0.01];
  const winY = fy + fh * 0.6, winR = fh * 0.075;
  const print = (lit) => (g) => {
    if (lit) { g.fillStyle = '#000'; g.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]); }
    else {
      g.fillStyle = C.body; g.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
      g.fillStyle = C.belly; g.fillRect(box[0], 0, box[2] - box[0], fy + fh * 0.3);
      // the fin's colour runs down onto the tail cone
      const gr = g.createLinearGradient(0, fy + fh, 0, H); gr.addColorStop(0, C.tail); gr.addColorStop(1, C.tailLight);
      g.fillStyle = gr; g.beginPath(); g.moveTo(xT - 0.01, fy + fh * 0.55); g.lineTo(xT + L * 0.24, fy + fh * 0.98); g.lineTo(xT + L * 0.14, H + 0.01); g.lineTo(xT - 0.01, H + 0.01); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.moveTo(xT + L * 0.07, fy + fh * 1.2); g.lineTo(xT + L * 0.1, fy + fh * 1.2); g.lineTo(xT + L * 0.13, H - 0.008); g.lineTo(xT + L * 0.1, H - 0.008); g.closePath(); g.fill();
      // a thin cheat line and the door outlines
      g.fillStyle = C.tail; g.fillRect(xT + L * 0.2, fy + fh * 0.34, xN - L * 0.08 - (xT + L * 0.2), fh * 0.05);
      g.strokeStyle = 'rgba(40,44,52,0.45)'; g.lineWidth = 0.0012;
      for (const dx of [xN - L * 0.14, xT + L * 0.24]) g.strokeRect(dx, fy + fh * 0.22, fh * 0.32, fh * 0.62);
    }
    // cabin windows (lit warm at night) and the cockpit glass
    g.fillStyle = lit ? '#ffe2a8' : C.win;
    for (let x = xT + L * 0.29; x < xN - L * 0.17; x += L * 0.031) { g.beginPath(); g.ellipse(x, winY, winR * 0.8, winR, 0, 0, 7); g.fill(); }
    g.fillStyle = lit ? '#cfe0ff' : C.ink;
    g.beginPath(); g.moveTo(xN - L * 0.085, fy + fh * 0.66); g.lineTo(xN - L * 0.035, fy + fh * 0.66); g.lineTo(xN - L * 0.012, fy + fh * 0.5); g.lineTo(xN - L * 0.085, fy + fh * 0.5); g.closePath(); g.fill();
  };
  yield;
  const tex = printTexture(box, print(false), 2400, 2048);
  yield;
  const em = printTexture(box, print(true), 900, 1024);
  yield;
  const mat = paperMaterial('#fff', { map: tex, emissiveMap: em, emissive: '#ffd59a', noCache: true });
  const g = new THREE.Group();
  g.add(card(body, { material: mat, edgeColor: C.body, depth: 0.004, uvBox: box, curveSegments: 12 }));
  const finM = card(fin, { material: mat, edgeColor: C.tail, depth: 0.004, uvBox: box, curveSegments: 1 }); g.add(finM);
  const stabM = card(stab, { color: C.tail, depth: 0.003, curveSegments: 1 }); stabM.position.z = 0.004; g.add(stabM);
  // the wing seen from the side: a swept sliver, the engine slung under it on a pylon (both stand proud of the body)
  const wing = polyShape([[-L * 0.2, fy + fh * 0.28], [L * 0.05, fy + fh * 0.36], [L * 0.03, fy + fh * 0.22], [-L * 0.24, fy + fh * 0.14]]);
  const wingM = card(wing, { color: C.belly, depth: 0.003, curveSegments: 1 }); wingM.position.z = 0.005; g.add(wingM);
  const eng = new THREE.Group(); eng.position.z = 0.009;
  eng.add(card(roundRect(-L * 0.12, fy - fh * 0.08, L * 0.02, fy + fh * 0.26, fh * 0.16), { color: C.engine, depth: 0.004, curveSegments: 6 }));
  const lip = card(rect(L * 0.006, fy - fh * 0.06, L * 0.02, fy + fh * 0.24), { color: C.tail, depth: 0.003, curveSegments: 1 }); lip.position.z = 0.003; eng.add(lip);
  g.add(eng);
  // gear: the main pair under the wing, the nose gear forward; black wheels on short legs
  const gear = new THREE.Group(); gear.position.z = 0.002;
  for (const [x, r] of [[0, 0.011], [xN - L * 0.1, 0.008]]) {
    gear.add(card(rect(x - 0.0025, r, x + 0.0025, fy + 0.003), { color: C.belly, depth: 0.003, curveSegments: 1 }));
    const wh = card(ellipse(x, r, r, r), { color: C.ink, depth: 0.004, curveSegments: 10 }); wh.position.z = 0.002; gear.add(wh);
  }
  g.add(gear);
  // the red beacon on the crown, a white strobe on the fin tip (glow sprites)
  const beacon = glowSprite('#ff3b2e', 0.05); beacon.position.set(-L * 0.08, fy + fh + 0.004, 0.006);
  const beaconDot = card(ellipse(-L * 0.08, fy + fh + 0.002, 0.004, 0.003), { color: '#C8322A', depth: 0.002, curveSegments: 6 }); beaconDot.position.z = 0.003;
  g.add(beacon, beaconDot);
  // navigation lights: red on the wingtip (the near wing, seen side-on), white on the tail cone
  const nav = glowSprite('#ff4a3a', 0.035); nav.position.set(L * 0.05, fy + fh * 0.36, 0.008);
  const strobe = glowSprite('#ffffff', 0.04); strobe.position.set(xT + 0.004, fy + fh * 0.66, 0.006);
  g.add(nav, strobe);
  yield;
  mergeStatic(g, (o) => o === beacon || o === nav || o === strobe);
  yield;
  return { group: g, mat, beacon, nav, strobe, noseX: xN, tailX: xT, height: H };
}

// a baggage tug pulling two carts, side view, facing +x; flipped by the caller to drive the other way
function makeTug(pal) {
  const C = { tug: pal.tug || '#E8E2D2', cab: pal.tugCab || '#3A3F48', cart: pal.cart || '#F1EEE6', cartRail: pal.cartRail || '#8E959E', bag: pal.bag || ['#2F4A6E', '#A44732', '#3E5A45', '#C9A15E'], ink: pal.planeInk || '#2B2E35' };
  const g = new THREE.Group(), r = rng(12);
  const wheel = (x, rr = 0.007) => { const m = card(ellipse(x, rr, rr, rr), { color: C.ink, depth: 0.004, curveSegments: 8 }); m.position.z = 0.003; g.add(m); };
  // the tug: a low body, an open cab with a roof
  g.add(card(polyShape([[0, 0.006], [0.06, 0.006], [0.062, 0.026], [0.03, 0.028], [0.0, 0.028]]), { color: C.tug, depth: 0.004, curveSegments: 1 }));
  g.add(card(rect(0.004, 0.028, 0.03, 0.052), { color: C.cab, depth: 0.004, curveSegments: 1 }));
  g.add(card(rect(0.0, 0.05, 0.034, 0.055), { color: C.tug, depth: 0.004, curveSegments: 1 }));
  wheel(0.012); wheel(0.05);
  // two carts on a drawbar, each with a few bags
  for (let i = 0; i < 2; i++) {
    const x0 = -0.075 - i * 0.075;
    g.add(card(rect(x0 + 0.06, 0.012, x0 + 0.08, 0.014), { color: C.cartRail, depth: 0.003, curveSegments: 1 }));
    g.add(card(rect(x0, 0.01, x0 + 0.062, 0.016), { color: C.cart, depth: 0.004, curveSegments: 1 }));
    g.add(card(rect(x0, 0.016, x0 + 0.003, 0.042), { color: C.cartRail, depth: 0.003, curveSegments: 1 }), card(rect(x0 + 0.059, 0.016, x0 + 0.062, 0.042), { color: C.cartRail, depth: 0.003, curveSegments: 1 }));
    for (let b = 0; b < 3; b++) { const bx = x0 + 0.006 + b * 0.018, bh = 0.012 + r() * 0.01; const m = card(roundRect(bx, 0.016, bx + 0.016, 0.016 + bh, 0.003), { color: C.bag[(i * 3 + b) % C.bag.length], depth: 0.004, curveSegments: 3 }); m.position.z = 0.001; g.add(m); }
    wheel(x0 + 0.012, 0.006); wheel(x0 + 0.05, 0.006);
  }
  mergeStatic(g);
  return g;
}

// (a generator: it yields between its sections, so the engine builds the gate in steps)
export function* gatePlane(ctx, s) {
  const pal = ctx.palette, { theta, gamma } = vAngles(s, ctx.book), p = plan(s);
  const frames = layerFrames(s.x0, theta, gamma);
  const planeSide = p.ps < 0 ? 'left' : 'right', otherSide = p.ps < 0 ? 'right' : 'left', os = -p.ps;
  const halves = { left: new THREE.Group(), right: new THREE.Group() };
  const C = { apron: pal.apron || '#B9B8B2', line: pal.apronLine || '#E3C24A', bridge: pal.jetBridge || '#E6E4DE', bridgeDark: pal.jetBridgeDark || '#9DA2AA', glass: pal.glass || '#4A5160', sign: pal.signYellow || '#F2CE2E', ink: pal.planeInk || '#2B2E35', mast: pal.lampPost || '#8E959E' };
  const [rl, rr] = p.ps < 0 ? [p.planeReach, p.otherReach] : [p.otherReach, p.planeReach];

  yield;
  // the apron edge: a low concrete strip on both halves with a yellow lead-in line, the plane's slit in it
  const edgeBox = [-rl, 0, rr, 0.024];
  const edgeTex = printTexture(edgeBox, (g) => {
    g.fillStyle = C.apron; g.fillRect(edgeBox[0], 0, edgeBox[2] - edgeBox[0], 0.024);
    g.fillStyle = C.line; g.fillRect(edgeBox[0], 0.016, edgeBox[2] - edgeBox[0], 0.0028);
    g.fillStyle = 'rgba(0,0,0,0.08)'; for (let x = Math.ceil(edgeBox[0] / 0.09) * 0.09; x < edgeBox[2]; x += 0.09) g.fillRect(x, 0, 0.0015, 0.024);
  }, 1600, 2048);
  const edgeMat = paperMaterial('#fff', { map: edgeTex, noCache: true });
  halves.left.add(card(rect(-rl, 0, 0, 0.024), { material: edgeMat, edgeColor: C.apron, depth: 0.004, uvBox: edgeBox, curveSegments: 1 }));
  halves.right.add(card(rect(0, 0, rr, 0.024), { material: edgeMat, edgeColor: C.apron, depth: 0.004, uvBox: edgeBox, curveSegments: 1 }));
  const gear0 = p.nose + p.len * 0.28, slitA = p.ps * (gear0 - 0.02), slitB = p.ps * (gear0 + p.travel + 0.02); // the main gear's run (see makePlane: nose tip 0.28 len ahead of the gear)
  const cut = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(slitB - slitA) + 0.03, 0.0032), new THREE.MeshBasicMaterial({ color: '#2a2418', transparent: true, opacity: 0.4, depthWrite: false }));
  cut.position.set((slitA + slitB) / 2, 0.008, 0.0026); cut.renderOrder = 2; halves[planeSide].add(cut);

  yield;
  // the jet bridge: a corrugated tunnel from the crease (its cab at the plane's door) out to the rotunda, on two legs
  const bx0 = os * 0.0, bx1 = os * p.bridgeEnd, y0 = p.bridgeY, y1 = p.bridgeY + p.bridgeH;
  const bBox = [Math.min(bx0, bx1) - 0.04, 0, Math.max(bx0, bx1) + 0.04, y1 + 0.02];
  const bridgePrint = (lit) => (g) => {
    if (lit) { g.fillStyle = '#000'; g.fillRect(bBox[0], 0, bBox[2] - bBox[0], bBox[3]); }
    else {
      g.fillStyle = C.bridge; g.fillRect(bBox[0], 0, bBox[2] - bBox[0], bBox[3]);
      g.strokeStyle = 'rgba(60,64,72,0.16)'; g.lineWidth = 0.0012; // corrugation
      for (let x = bBox[0]; x < bBox[2]; x += 0.008) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); }
      g.fillStyle = C.bridgeDark; g.fillRect(bBox[0], y0, bBox[2] - bBox[0], 0.004); g.fillRect(bBox[0], y1 - 0.004, bBox[2] - bBox[0], 0.004);
    }
    // a band of windows along the tunnel
    g.fillStyle = lit ? '#ffe2a8' : C.glass;
    const a = Math.min(bx0, bx1) + 0.05, b = Math.max(bx0, bx1) - 0.02;
    for (let x = a; x < b; x += 0.034) g.fillRect(x, y0 + p.bridgeH * 0.42, 0.022, p.bridgeH * 0.3);
  };
  const bTex = printTexture(bBox, bridgePrint(false), 1600, 2048), bEm = printTexture(bBox, bridgePrint(true), 600, 1024);
  const bMat = paperMaterial('#fff', { map: bTex, emissiveMap: bEm, emissive: '#ffd59a', noCache: true });
  yield;
  // it telescopes: the cab's inner tunnel (with the drive leg and the gate sign) slides into the outer one when the tab
  // pulls, opening a gap at the plane's door; the outer tunnel and the rotunda stay put
  const xs = p.bridgeEnd * 0.5, X = (pts) => polyShape(pts.map(([x, y]) => [os * x, y]));
  const bridge = new THREE.Group(); bridge.position.z = 0.012; // stands a step in front of the apron edge, on its legs
  const cab = new THREE.Group(); bridge.add(cab);
  cab.add(card(X([[0.004, y0 - 0.006], [0.05, y0 - 0.006], [0.05, y0 + 0.003], [xs + 0.03, y0 + 0.003], [xs + 0.03, y1 - 0.003], [0.05, y1 - 0.003], [0.05, y1 + 0.008], [0.004, y1 + 0.008]]), { material: bMat, edgeColor: C.bridge, depth: 0.005, uvBox: bBox, curveSegments: 1 }));
  const outer = card(X([[xs, y0], [p.bridgeEnd, y0], [p.bridgeEnd, y1], [xs, y1]]), { material: bMat, edgeColor: C.bridge, depth: 0.005, uvBox: bBox, curveSegments: 1 });
  outer.position.z = 0.004; bridge.add(outer);
  const collar = card(X([[xs - 0.003, y0 - 0.002], [xs + 0.005, y0 - 0.002], [xs + 0.005, y1 + 0.002], [xs - 0.003, y1 + 0.002]]), { color: C.bridgeDark, depth: 0.003, curveSegments: 1 });
  collar.position.z = 0.008; bridge.add(collar);
  yield;
  // the rotunda at the terminal end and the drive leg with its wheels
  const ra = Math.min(bx1 - os * 0.006, bx1 + os * 0.03), rb = Math.max(bx1 - os * 0.006, bx1 + os * 0.03);
  bridge.add(card(rect(ra, 0.024, rb, y1 + 0.012), { color: C.bridgeDark, depth: 0.006, curveSegments: 1 }));
  const legX = os * (p.bridgeEnd * 0.42);
  cab.add(card(rect(legX - 0.004, 0.012, legX + 0.004, y0), { color: C.bridgeDark, depth: 0.004, curveSegments: 1 }));
  cab.add(card(rect(legX - 0.016, 0.006, legX + 0.016, 0.016), { color: C.bridgeDark, depth: 0.004, curveSegments: 1 }));
  for (const dx of [-0.01, 0.01]) { const w = card(ellipse(legX + dx, 0.006, 0.006, 0.006), { color: C.ink, depth: 0.004, curveSegments: 8 }); w.position.z = 0.003; cab.add(w); }
  yield;
  // the gate sign above the cab: black letters on yellow, the one piece of lettering in the book (the photo's E2)
  const sg = p.sign, sx = os * Math.abs(sg.x), sBox = [sx - sg.w / 2, sg.y - sg.h / 2, sx + sg.w / 2, sg.y + sg.h / 2];
  const sTex = printTexture(sBox, (g) => {
    g.fillStyle = C.sign; g.fillRect(sBox[0], sBox[1], sg.w, sg.h);
    g.strokeStyle = C.ink; g.lineWidth = 0.0016; g.strokeRect(sBox[0] + 0.002, sBox[1] + 0.002, sg.w - 0.004, sg.h - 0.004);
    const label = s.gate || 'E2';
    g.save(); g.translate(sx, sg.y); g.scale(1, -1);
    g.fillStyle = C.ink; g.font = `bold ${sg.h * 0.62}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(label, 0, sg.h * 0.03);
    g.restore();
  }, 6000, 512);
  const signM = card(rect(sBox[0], sBox[1], sBox[2], sBox[3]), { material: paperMaterial('#fff', { map: sTex, noCache: true }), edgeColor: C.sign, depth: 0.004, uvBox: sBox, curveSegments: 1 });
  signM.position.z = 0.004;
  const post = card(rect(sx - 0.003, y1, sx + 0.003, sBox[1] + 0.004), { color: C.ink, depth: 0.003, curveSegments: 1 });
  cab.add(signM, post);
  halves[otherSide].add(noAO(bridge));
  const lamps = [];
  yield;
  // the light mast: a tall pole, a lamp head; it lights the apron at night
  if (p.mast) {
    const mx = os * p.mast.x, mast = new THREE.Group();
    mast.add(card(polyShape([[mx - 0.005, 0.02], [mx + 0.005, 0.02], [mx + 0.003, p.mast.h - 0.012], [mx - 0.003, p.mast.h - 0.012]]), { color: C.mast, depth: 0.004, curveSegments: 1 }));
    mast.add(card(rect(mx - 0.024, p.mast.h - 0.014, mx + 0.024, p.mast.h), { color: C.mast, depth: 0.005, curveSegments: 1 }));
    const glow = glowSprite(pal.lamp || '#FFD08A', 0.2); glow.position.set(mx, p.mast.h - 0.016, 0.01); mast.add(glow); lamps.push(glow);
    mast.position.z = -0.004;
    halves[otherSide].add(mast);
  }

  yield;
  // the plane on its slit: a group on the plane's half that slides back along its slit
  const plane = yield* makePlane(pal, p.len);
  const carrier = new THREE.Group(); carrier.position.z = 0.02; // a spacer behind the bridge's cab
  const flip = new THREE.Group(); flip.scale.x = -p.ps; // nose toward the crease
  flip.add(plane.group); carrier.add(flip);
  yield;
  // the pushback tug, low under the nose with the nose gear in its cradle; it rides with the plane
  const pushC = pal.pushback || '#E2B93B', pt = new THREE.Group(), xN = plane.noseX, xt = xN - p.len * 0.1;
  pt.add(card(polyShape([[xt - 0.05, 0.007], [xN + 0.012, 0.007], [xN + 0.014, 0.02], [xt - 0.048, 0.022]]), { color: pushC, depth: 0.004, curveSegments: 1 }));
  pt.add(card(rect(xN - 0.014, 0.02, xN + 0.01, 0.031), { color: C.ink, depth: 0.004, curveSegments: 1 }));
  for (const x of [xt - 0.036, xN - 0.004]) { const w = card(ellipse(x, 0.007, 0.007, 0.007), { color: C.ink, depth: 0.004, curveSegments: 8 }); w.position.z = 0.003; pt.add(w); }
  pt.position.z = 0.012; flip.add(pt);
  halves[planeSide].add(noAO(carrier));
  const atRest = p.ps * (p.nose + plane.noseX); // the gear's x at the gate (the nose tip lands at x = ps * nose)
  const planeTargets = []; carrier.traverse((m) => { if (m.isMesh) planeTargets.push(m); });

  yield;
  // the tug and its carts shuttle under the bridge: out, flip, back
  let tug = null, tugG = null;
  if (p.tug) {
    tug = new THREE.Group(); tugG = makeTug(pal); tug.add(tugG); tug.position.z = 0.03; tug.scale.set(p.tug.k, p.tug.k, 1);
    halves[otherSide].add(noAO(tug));
  }

  yield;
  // cones off the plane's wingtip and nose, a row of red barriers in front of the carts (low, in front of the layer)
  const coneC = pal.cone || '#E8742C';
  for (const v of s.cones || [0.1, 0.36, 0.62]) {
    const cx = p.ps * v, cone = new THREE.Group();
    cone.add(card(polyShape([[cx - 0.011, 0.002], [cx + 0.011, 0.002], [cx + 0.003, 0.03], [cx - 0.003, 0.03]]), { color: coneC, depth: 0.004, curveSegments: 1 }));
    const band = card(polyShape([[cx - 0.0068, 0.014], [cx + 0.0068, 0.014], [cx + 0.0055, 0.019], [cx - 0.0055, 0.019]]), { color: '#F4F1EA', depth: 0.002, curveSegments: 1 }); band.position.z = 0.0025; cone.add(band);
    cone.add(card(rect(cx - 0.014, 0, cx + 0.014, 0.003), { color: coneC, depth: 0.005, curveSegments: 1 }));
    cone.position.z = 0.05; halves[planeSide].add(cone);
  }
  if (s.barrier !== false) {
    const [ba, bb] = s.barrier || [0.06, 0.6], bA = Math.min(os * ba, os * bb), bB = Math.max(os * ba, os * bb), bBox = [bA, 0, bB, 0.022];
    const bt = printTexture(bBox, (g) => {
      g.fillStyle = pal.barrier || '#D8452F'; g.fillRect(bA, 0, bB - bA, 0.022);
      g.fillStyle = 'rgba(255,255,255,0.85)'; for (let x = bA; x < bB; x += 0.03) { g.beginPath(); g.moveTo(x, 0.004); g.lineTo(x + 0.012, 0.004); g.lineTo(x + 0.02, 0.018); g.lineTo(x + 0.008, 0.018); g.closePath(); g.fill(); }
      g.fillStyle = 'rgba(0,0,0,0.18)'; for (let x = bA + 0.09; x < bB; x += 0.09) g.fillRect(x, 0, 0.002, 0.022);
    }, 2400, 2048);
    const bar = card(rect(bA, 0, bB, 0.022), { material: paperMaterial('#fff', { map: bt, noCache: true }), edgeColor: pal.barrier || '#D8452F', depth: 0.005, uvBox: bBox, curveSegments: 1 });
    bar.position.z = 0.055; halves[otherSide].add(bar);
  }
  const statics = (o) => o === carrier || o === tug || o === cab || lamps.some((l) => o === l);
  yield;
  mergeStatic(halves.left, statics);
  yield;
  mergeStatic(halves.right, statics);
  yield;
  const parts = [halfPart(halves.left, frames, 'left'), halfPart(halves.right, frames, 'right')];
  for (const [side, a, b] of [['left', -rl, 0], ['right', 0, rr]]) {
    const g = new THREE.Group(); const st = aoStrip(a, b, 0.045, s.footStrength ?? 0.22); st.position.z = -0.006; g.add(st);
    parts.push(halfPart(g, frames, side, { ao: true }));
  }
  yield;
  // the mast lamp's pool on the apron at night
  const poolMats = [];
  if (p.mast) {
    const page = otherSide === 'left' ? 'far' : 'near', sgn = page === 'near' ? 1 : -1, sv = p.mast.x * 0.8;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.5), new THREE.MeshBasicMaterial({ map: glowTexture(), color: new THREE.Color(pal.lamp || '#FFD08A'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 2;
    mesh.position.set(s.x0 + sv * Math.cos(theta) - 0.1, 0.0015, sgn * sv * Math.sin(theta));
    poolMats.push(mesh.material);
    parts.push({ obj: new THREE.Group().add(mesh), noFit: true, frame: (sp, m) => sp.pageFrame(page, m) });
  }

  yield;
  // the next gates: smaller airliners parked on a layer behind, lit cabins at night
  const tailMats = [], keep = [];
  let cabMat = null, towerBeacon = null, trainMat = null, trainG = null, trainLen = 0, termMat = null;
  if (p.tails) {
    const tf = layerFrames(p.tails.x0, theta, gamma), th = { left: new THREE.Group(), right: new THREE.Group() }, [tl, tr] = p.tails.reach, flips = [];
    th.left.add(card(rect(-tl, 0, 0, 0.012), { color: C.apron, depth: 0.004, curveSegments: 1 }));
    th.right.add(card(rect(0, 0, tr, 0.012), { color: C.apron, depth: 0.004, curveSegments: 1 }));
    for (const q of p.tails.planes) {
      const pl = yield* makePlane(pal, q.len ?? 0.34), f = new THREE.Group(); f.scale.x = q.dir ?? 1; f.add(pl.group);
      const at = new THREE.Group(); at.position.set(q.x, 0, 0.006); at.add(f); th[q.x < 0 ? 'left' : 'right'].add(at);
      tailMats.push(pl.mat); flips.push(f);
    }
    yield;
    // the control tower: a tapering shaft, a louvred flare, the cab's glass (lit at night), a cap and a beacon mast
    const tw = p.tails.tower;
    if (tw) {
      const X = tw.x, H = tw.h, g = new THREE.Group(), add = (sh, col, z = 0) => { const m = card(sh, { color: col, depth: 0.005, curveSegments: 1 }); m.position.z = z; g.add(m); return m; };
      add(polyShape([[X - 0.026, 0.012], [X + 0.026, 0.012], [X + 0.018, H * 0.74], [X - 0.018, H * 0.74]]), pal.tower || '#DCDDDE');
      add(polyShape([[X - 0.018, H * 0.74], [X + 0.018, H * 0.74], [X + 0.05, H * 0.855], [X - 0.05, H * 0.855]]), pal.towerFlare || '#C8CBCF');
      for (let i = 1; i <= 4; i++) { const y = H * (0.74 + (0.115 * i) / 5), w = 0.018 + ((0.05 - 0.018) * i) / 5; add(rect(X - w, y - 0.0015, X + w, y + 0.0015), '#8E949C', 0.003); }
      cabMat = paperMaterial(pal.towerGlass || '#465263', { noCache: true }); cabMat.emissive = new THREE.Color('#bfe0ff');
      const cab = card(rect(X - 0.047, H * 0.855, X + 0.047, H * 0.925), { material: cabMat, edgeColor: '#465263', depth: 0.005, curveSegments: 1 }); g.add(cab);
      add(polyShape([[X - 0.052, H * 0.925], [X + 0.052, H * 0.925], [X + 0.034, H * 0.965], [X - 0.034, H * 0.965]]), pal.tower || '#E2E3E4');
      add(rect(X - 0.0018, H * 0.965, X + 0.0018, H), '#6B7078');
      towerBeacon = glowSprite('#ff3b2e', 0.04); towerBeacon.position.set(X, H, 0.004); g.add(towerBeacon);
      g.position.z = -0.014; th[X < 0 ? 'left' : 'right'].add(g); keep.push(towerBeacon);
    }
    yield;
    // the people mover: a guideway beam across both halves on columns; a three-car train shuttles along one half
    const trn = p.tails.train;
    if (trn) {
      const beamC = pal.guideway || '#CDD0D4';
      // the guideway runs only on the train's half (the other half keeps the view of the hall and the tower)
      for (const [side, sg] of [['left', -1], ['right', 1]].filter(([, sg]) => sg === Math.sign(trn.a))) {
        const bm = new THREE.Group();
        bm.add(card(rect(sg < 0 ? -trn.beam : 0, trn.y - 0.012, sg < 0 ? 0 : trn.beam, trn.y), { color: beamC, depth: 0.006, curveSegments: 1 }));
        for (let v = 0.12; v < trn.beam; v += 0.22) bm.add(card(rect(sg * v - 0.006, 0.012, sg * v + 0.006, trn.y - 0.012), { color: beamC, depth: 0.005, curveSegments: 1 }));
        bm.position.z = -0.02; th[side].add(bm);
      }
      const cl = 0.074, ch = 0.034, cBox = [0, 0, cl, ch];
      const carPrint = (lit) => (g) => {
        g.fillStyle = lit ? '#000' : (pal.trainBody || '#F2F1EC'); g.fillRect(0, 0, cl, ch);
        if (!lit) { g.fillStyle = pal.planeTail || '#2D56A6'; g.fillRect(0, ch * 0.12, cl, ch * 0.1); }
        g.fillStyle = lit ? '#ffe2a8' : '#3B4250'; for (let x = 0.008; x < cl - 0.008; x += 0.016) g.fillRect(x, ch * 0.42, 0.011, ch * 0.34);
      };
      trainMat = paperMaterial('#fff', { map: printTexture(cBox, carPrint(false), 3000, 512), emissiveMap: printTexture(cBox, carPrint(true), 1500, 256), emissive: '#ffd59a', noCache: true });
      trainG = new THREE.Group();
      for (let i = 0; i < trn.cars; i++) { const c = card(roundRect(i * (cl + 0.005), 0, i * (cl + 0.005) + cl, ch, 0.008), { material: trainMat, edgeColor: '#F2F1EC', depth: 0.008, uvBox: cBox, curveSegments: 3 }); trainG.add(c); }
      trainLen = trn.cars * (cl + 0.005) - 0.005;
      trainG.position.set(trn.a, trn.y, -0.016); th[trn.a < 0 ? 'left' : 'right'].add(trainG); keep.push(trainG);
    }
    // a mirrored plane keeps its own group: merged, the mirror would be baked into the geometry and turn its faces inside out
    yield;
    mergeStatic(th.left, (o) => flips.includes(o) || keep.includes(o));
    yield;
    mergeStatic(th.right, (o) => flips.includes(o) || keep.includes(o));
    yield;
    parts.push(halfPart(th.left, tf, 'left'), halfPart(th.right, tf, 'right'));
    for (const [side, a, b] of [['left', -tl, 0], ['right', 0, tr]]) {
      const g = new THREE.Group(); const st = aoStrip(a, b, 0.035, 0.18); st.position.z = -0.006; g.add(st);
      parts.push(halfPart(g, tf, side, { ao: true }));
    }
  }

  yield;
  // the terminal: the wave-roofed hall (a glass front under a run of shallow arches, its truss fan glazed) and blocks
  if (p.terminal) {
    const T = p.terminal, ff = layerFrames(T.x0, theta, gamma), hh = { left: new THREE.Group(), right: new THREE.Group() };
    const [wa, wb] = [Math.min(...T.wave), Math.max(...T.wave)], top = T.roofH, gh = T.glassH;
    const arcY = (x) => { const t = (((x - wa) / (wb - wa)) * T.bays) % 1; return gh + 0.012 + (top - gh - 0.012) * Math.sin(Math.PI * t) ** 0.7; };
    const tBox = [-T.reach[0], 0, T.reach[1], Math.max(...T.height)];
    const draw = (lit) => (g) => {
      g.fillStyle = lit ? '#000' : (pal.terminalWall || '#D9D6CE'); g.fillRect(tBox[0], 0, tBox[2] - tBox[0], tBox[3]);
      // the hall: glazed truss fan under the roof, then the glass front with mullions
      g.save(); g.beginPath(); g.moveTo(wa, gh); for (let i = 0; i <= 90; i++) { const x = wa + ((wb - wa) * i) / 90; g.lineTo(x, arcY(x)); } g.lineTo(wb, gh); g.closePath(); g.clip();
      g.fillStyle = lit ? '#e8d2a0' : (pal.terminalGlass || '#8FA3B6'); g.fillRect(wa, gh, wb - wa, top);
      g.strokeStyle = lit ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.55)'; g.lineWidth = 0.0016;
      const bw = (wb - wa) / T.bays;
      for (let k = 0; k < T.bays; k++) for (let j = 0; j <= 10; j++) { const cx = wa + bw * (k + 0.5); g.beginPath(); g.moveTo(cx, gh); g.lineTo(wa + bw * k + (bw * j) / 10, top); g.stroke(); }
      g.restore();
      g.fillStyle = lit ? '#ffd9a0' : (pal.terminalGlass || '#8FA3B6'); g.fillRect(wa, 0.008, wb - wa, gh - 0.008);
      g.fillStyle = lit ? 'rgba(0,0,0,0.55)' : 'rgba(40,50,62,0.55)'; for (let x = wa; x < wb; x += 0.022) g.fillRect(x, 0.008, 0.0016, gh - 0.008);
      g.fillRect(wa, gh * 0.55, wb - wa, 0.0016);
      // blocks: pale walls, rows of windows
      for (const [bx, bw2, bh] of T.blocks) {
        const x0 = bx - bw2 / 2;
        if (!lit) { g.fillStyle = pal.terminalWall || '#D9D6CE'; g.fillRect(x0, 0, bw2, bh); g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(x0, bh - 0.004, bw2, 0.004); }
        g.fillStyle = lit ? '#ffd59a' : '#5C6878';
        for (let y = 0.014; y < bh - 0.012; y += 0.02) for (let x = x0 + 0.008; x < x0 + bw2 - 0.01; x += 0.016) g.fillRect(x, y, 0.009, 0.008);
      }
    };
    termMat = paperMaterial('#fff', { map: printTexture(tBox, draw(false), 1300, 2048), emissiveMap: printTexture(tBox, draw(true), 600, 1024), emissive: '#ffd59a', noCache: true });
    for (const [side, a, b] of [['left', -T.reach[0], 0], ['right', 0, T.reach[1]]]) {
      // the outline: the hall's arches where it stands, the blocks' tops, a low base everywhere else
      const xs = [a]; for (let i = 1; i < 160; i++) xs.push(a + ((b - a) * i) / 160); xs.push(b);
      const yAt = (x) => Math.max(0.03, x >= wa && x <= wb ? arcY(x) : 0, ...T.blocks.filter(([bx, bw2]) => x >= bx - bw2 / 2 && x <= bx + bw2 / 2).map((q) => q[2]));
      const pts = [[a, 0], ...xs.map((x) => [x, yAt(x)]), [b, 0]];
      hh[side].add(card(polyShape(pts), { material: termMat, edgeColor: pal.terminalWall || '#D9D6CE', depth: 0.005, uvBox: tBox, curveSegments: 1 }));
      // the roof's steel edge along the arches
      if (side === (wa < 0 ? 'left' : 'right')) {
        const e = []; for (let i = 0; i <= 90; i++) { const x = wa + ((wb - wa) * i) / 90; e.push([x, arcY(x) + 0.006]); }
        for (let i = 90; i >= 0; i--) { const x = wa + ((wb - wa) * i) / 90; e.push([x, arcY(x) - 0.006]); }
        const edge = card(polyShape(e), { color: pal.terminalRoof || '#5B7896', depth: 0.004, curveSegments: 1 }); edge.position.z = 0.004; hh[side].add(edge);
      }
    }
    yield;
    mergeStatic(hh.left);
    yield;
    mergeStatic(hh.right);
    yield;
    parts.push(halfPart(hh.left, ff, 'left'), halfPart(hh.right, ff, 'right'));
    for (const [side, a, b] of [['left', -T.reach[0], 0], ['right', 0, T.reach[1]]]) {
      const g = new THREE.Group(); const st = aoStrip(a, b, 0.035, 0.16); st.position.z = -0.006; g.add(st);
      parts.push(halfPart(g, ff, side, { ao: true }));
    }
  }

  yield;
  // apron paint on both pages: the lead-in line to the gate and its stop bar, a hatched safety box by the bridge,
  // the taxiway centre line behind, and the taxiway's blue edge lights in front (printed dots that glow at night)
  const W = ctx.book?.width ?? 1.5, D = ctx.book?.depth ?? 1.05, cs = Math.cos(theta), sn = Math.sin(theta);
  const at = (d, v) => [s.x0 + d + v * cs, v * sn]; // a point beside this layer's hinge line: d along the gutter, v along the hinge
  const edgeLights = [];
  const paint = s.paint === false ? null : { lead: -0.05, taxi: s.taxiOffset ?? 0.14, lights: s.lightsOffset ?? -0.11 };
  if (paint) {
    for (const page of ['far', 'near']) {
      const sg = page === 'near' ? 1 : -1, mine = (page === 'far') === (p.ps < 0); // the page the plane stands on
      const box = page === 'near' ? [-W / 2, -D, W / 2, 0] : [-W / 2, 0, W / 2, D], Y = (u) => (page === 'near' ? -u : u);
      const line = (g, pts, w, col, dash) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); pts.forEach(([x, u], i) => (i ? g.lineTo(x, Y(u)) : g.moveTo(x, Y(u)))); g.stroke(); g.setLineDash([]); };
      const tex = printTexture(box, (g) => {
        g.lineCap = 'butt';
        const yellow = C.line;
        line(g, [at(paint.taxi, 0), at(paint.taxi, 0.92)], 0.007, yellow, [0.05, 0.035]);
        if (mine) {
          line(g, [at(paint.lead, 0.02), at(paint.lead, 0.88)], 0.0065, yellow);
          const [sx0, su] = at(paint.lead - 0.045, p.nose + 0.05), [sx1] = at(paint.lead + 0.045, p.nose + 0.05);
          line(g, [[sx0, su], [sx1, su]], 0.01, yellow);
        } else {
          // the safety box under the bridge's cab: red outline, white hatching
          const q = [at(-0.105, 0.03), at(-0.02, 0.03), at(-0.02, 0.26), at(-0.105, 0.26)];
          g.save(); g.beginPath(); q.forEach(([x, u], i) => (i ? g.lineTo(x, Y(u)) : g.moveTo(x, Y(u)))); g.closePath(); g.clip();
          g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 0.004;
          for (let k = -0.6; k < 0.6; k += 0.03) { g.beginPath(); g.moveTo(-0.5 + k, Y(0)); g.lineTo(-0.2 + k, Y(0.35)); g.stroke(); }
          g.restore();
          line(g, [...q, q[0]], 0.005, pal.barrier || '#D8452F');
        }
        g.fillStyle = '#3F6FD8';
        for (let v = 0.08; v < 0.92; v += 0.12) { const [x, u] = at(paint.lights, v); g.beginPath(); g.ellipse(x, Y(u), 0.006, 0.006, 0, 0, 7); g.fill(); }
      }, 900, 2048);
      const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat); mesh.rotation.x = -Math.PI / 2; mesh.position.set(0, 0.0012, sg * D / 2); mesh.renderOrder = 1; mesh.receiveShadow = true; mesh.userData.noPick = true;
      const g = new THREE.Group(); g.add(mesh);
      for (let v = 0.08, i = 0; v < 0.92; v += 0.12, i++) {
        const [x, u] = at(paint.lights, v), l = glowSprite('#6F9BFF', 0.045); l.position.set(x, 0.006, sg * u); g.add(l); edgeLights.push({ l, ph: i * 1.7 + (page === 'near' ? 0.5 : 0) });
      }
      parts.push({ obj: g, noFit: true, frame: (sp, m) => sp.pageFrame(page, m) });
    }
  }

  yield;
  // the pull-tab: push back. It springs back slowly, so the plane rolls in to the gate again on its own
  const tab = makePullTab(ctx, { ...s.tab, page: s.tab?.page || (p.ps < 0 ? 'far' : 'near'), color: s.tab?.color || pal.planeTail || '#2E58A8', backTime: s.tab?.backTime ?? 1.6 });
  parts.push(tab.part);
  let night = 0, open = 1, blink = 0, blink2 = 0, twinkle = 0, tugT = 0, trainT = 0.3; // open: 1 with the spread flat, 0 shut
  const place = () => {
    const k = sstep(0, 1, tab.k);
    // the departure in order: the bridge's cab pulls in from the door, then the tug backs the plane straight along its
    // slit, tail first, away from the gate (the card stays in its layer: a slit has no room to turn)
    cab.position.x = os * (s.bridgeRetract ?? 0.09) * sstep(0, 0.35, k);
    carrier.position.x = atRest + p.ps * p.travel * sstep(0.3, 1, k);
    plane.beacon.material.opacity = (0.25 + 0.75 * night) * blink;
    if (tug) {
      // out and back along [a, b]; the card turns round at each end
      const q = (tugT % 1 + 1) % 1, f = q < 0.5 ? q * 2 : 2 - q * 2, x = p.tug.a + (p.tug.b - p.tug.a) * sstep(0, 1, f);
      tug.position.x = os * x; tugG.scale.x = (q < 0.5 ? 1 : -1) * os;
    }
    for (const l of lamps) l.material.opacity = 0.85 * night;
    for (const m of poolMats) m.opacity = 0.6 * night * open; // light on the page: it goes with the book closing, or it glows past the cover's edge
    plane.nav.material.opacity = 0.9 * night; plane.strobe.material.opacity = night * blink2;
    for (const e of edgeLights) e.l.material.opacity = night * (0.8 + 0.2 * Math.sin(twinkle + e.ph));
    if (towerBeacon) towerBeacon.material.opacity = (0.3 + 0.7 * night) * blink2;
    if (trainG) { // the train glides out, waits at the far end, glides back, waits
      const tr = p.tails.train, q = ((trainT % 1) + 1) % 1, f = sstep(0.05, 0.45, q) * (1 - sstep(0.55, 0.95, q));
      const lo = Math.min(tr.a, tr.b), hi = Math.max(tr.a, tr.b) - trainLen; trainG.position.x = lo + (hi - lo) * f;
    }
  };
  ctx.lamp((k) => { night = k; plane.mat.emissiveIntensity = 1.3 * k; bMat.emissiveIntensity = 1.2 * k; for (const m of tailMats) m.emissiveIntensity = 1.1 * k; if (cabMat) cabMat.emissiveIntensity = 0.9 * k; if (trainMat) trainMat.emissiveIntensity = 1.2 * k; if (termMat) termMat.emissiveIntensity = 1.1 * k; place(); });
  place();
  return {
    parts, targets: planeTargets,
    proxies: tab.proxies, drag: tab.drag, nudge: () => tab.nudge(),
    actions: { pushBack(k = 1) { tab.set(k); place(); } },
    tick(t, dt, loops) {
      const busy = tab.tick(dt);
      if (loops) {
        tugT = t / (s.tugPeriod ?? 16);
        const b = (t % 1.6) / 1.6; blink = sstep(0, 0.04, b) * (1 - sstep(0.1, 0.16, b));
        const b2 = ((t + 0.8) % 1.2) / 1.2; blink2 = sstep(0, 0.03, b2) * (1 - sstep(0.06, 0.1, b2));
        twinkle = t * 2.2; trainT = t / (p.tails?.train?.period ?? 18) + 0.3;
      } else { blink = 0; blink2 = 0; }
      place();
      return busy ? 'fast' : loops ? 'draw' : false;
    },
    dynamic(sp) { open = sp.upright ** 3; for (const m of poolMats) m.opacity = 0.6 * night * open; },
    mount: { layers: [{ x0: s.x0, frames }], frames, x0: s.x0, theta, gamma },
  };
}


// ---------------------------------------------------------------- travellers in the terminal: strangers, no faces
//   travelers      people standing at the glass with their backs to the reader (looking out at the planes) and
//                  people walking past pulling a carry-on, on a layer (the window's base). On their own: the walkers
//                  cross out and back, the watchers shift their weight. `pools` are warm lights on the terminal floor
//                  at night, so the inside reads lit against the dark apron.
const COATS = [['#3D4A5C', '#2A3442'], ['#8A5A44', '#6A4433'], ['#5E6B4E', '#46523A'], ['#C9B79A', '#A8977C'], ['#6B4F6E', '#523B55']];
const HAIR = ['#2A211B', '#4A3426', '#1E1A17', '#7A5A3A'];
function backFigure(c, hair, legs, r, hat, pack) { // unit height, facing away; a backpack or a tote now and then
  const g = new THREE.Group(), add = (sh, col, z) => { const m = card(sh, { color: col, depth: 0.004, bevel: 0.001, curveSegments: 8 }); m.position.z = z; g.add(m); return m; };
  add(capsule(-0.05, 0.42, -0.055, 0.04, 0.075), legs, -0.008); add(capsule(0.05, 0.42, 0.055, 0.04, 0.075), legs, -0.008);
  add(ellipse(-0.055, 0.03, 0.045, 0.025), '#1E1E22', -0.004); add(ellipse(0.055, 0.03, 0.045, 0.025), '#1E1E22', -0.004);
  const coat = new THREE.Shape(); coat.moveTo(-0.07, 0.8); coat.lineTo(0.07, 0.8); coat.quadraticCurveTo(0.12, 0.79, 0.125, 0.74); coat.lineTo(0.15, 0.4); coat.quadraticCurveTo(0, 0.38, -0.15, 0.4); coat.lineTo(-0.125, 0.74); coat.quadraticCurveTo(-0.12, 0.79, -0.07, 0.8);
  add(coat, c[0], 0);
  add(capsule(-0.13, 0.74, -0.15, 0.46, 0.05), c[1], 0.002); add(capsule(0.13, 0.74, 0.15, 0.46, 0.05), c[1], 0.002);
  add(polyShape([[-0.024, 0.77], [0.024, 0.77], [0.024, 0.84], [-0.024, 0.84]]), c[1], 0.001);
  add(ellipse(0, 0.9, 0.078, 0.085), hair, 0.003);
  if (hat) addHat(add, hat, 0, 0.004);
  if (pack ?? r() < 0.5) add(roundRect(-0.085, 0.5, 0.085, 0.74, 0.03), r() < 0.5 ? '#2E2E33' : '#7C6A52', 0.005); // a backpack
  return g;
}
// a hat: { kind: 'sun' (a wide brim) | 'cap', color }
function addHat(add, hat, x, z) {
  const col = hat.color || (hat.kind === 'cap' ? '#2E2E33' : '#EFEDE6');
  if (hat.kind === 'cap') { add(ellipse(x, 0.945, 0.08, 0.055), col, z); add(polyShape([[x - 0.08, 0.93], [x + 0.08, 0.93], [x + 0.08, 0.945], [x - 0.08, 0.945]]), col, z); return; }
  add(ellipse(x, 0.93, 0.15, 0.03), col, z); add(ellipse(x, 0.96, 0.075, 0.06), col, z + 0.0005);
}
function walkFigure(c, hair, legs, bagCol, hat) { // unit height, side view facing +x, pulling a carry-on behind; legs swing on brads
  const g = new THREE.Group(), add = (sh, col, z, parent = g) => { const m = card(sh, { color: col, depth: 0.004, bevel: 0.001, curveSegments: 8 }); m.position.z = z; parent.add(m); return m; };
  const hip = (z) => { const h = new THREE.Group(); h.position.set(0, 0.44, z); g.add(h); return h; };
  const legA = hip(-0.006), legB = hip(0.004);
  for (const [lg, col] of [[legA, legs], [legB, legs]]) { add(capsule(0, 0, 0.0, -0.4, 0.07), col, 0, lg); add(ellipse(0.03, -0.41, 0.05, 0.022), '#1E1E22', 0.001, lg); }
  const coat = new THREE.Shape(); coat.moveTo(-0.06, 0.8); coat.lineTo(0.06, 0.8); coat.quadraticCurveTo(0.1, 0.76, 0.1, 0.7); coat.lineTo(0.11, 0.4); coat.lineTo(-0.1, 0.4); coat.lineTo(-0.1, 0.72); coat.quadraticCurveTo(-0.09, 0.79, -0.06, 0.8);
  add(coat, c[0], 0.008);
  add(polyShape([[-0.02, 0.78], [0.025, 0.78], [0.025, 0.84], [-0.02, 0.84]]), '#D9B89A', 0.006);
  add(ellipse(0.005, 0.9, 0.07, 0.08), hair, 0.007); add(ellipse(0.05, 0.89, 0.03, 0.05), '#D9B89A', 0.0075);
  if (hat) addHat(add, hat, 0.005, 0.0078);
  if (!bagCol) { add(capsule(0.0, 0.74, 0.03, 0.48, 0.045), c[1], 0.012); return { g, legA, legB }; } // no bag: the arm hangs at her side
  // the arm reaches back to the bag's handle
  add(capsule(-0.02, 0.74, -0.17, 0.5, 0.045), c[1], 0.012);
  add(roundRect(-0.36, 0.03, -0.2, 0.36, 0.03), bagCol, -0.012); add(polyShape([[-0.205, 0.36], [-0.195, 0.36], [-0.17, 0.5], [-0.18, 0.5]]), '#3A3D44', -0.011);
  add(ellipse(-0.33, 0.025, 0.025, 0.025), '#22252A', -0.01); add(ellipse(-0.23, 0.025, 0.025, 0.025), '#22252A', -0.01);
  return { g, legA, legB };
}
export function* travelers(ctx, s) {
  const pal = ctx.palette, host = ctx.pieces[s.on], frames = host?.mount?.layers?.[s.layer ?? 0]?.frames || host?.mount?.frames;
  if (!frames) throw new Error(`travelers: '${s.on}' is not a V-fold layer`);
  const halves = { left: new THREE.Group(), right: new THREE.Group() }, r = rng(s.seed ?? 3);
  const walkers = [], watchers = [];
  for (const [i, q] of (s.people || []).entries()) {
    const h = q.h ?? 0.19, c = Array.isArray(q.coat) ? q.coat : COATS[(q.coat ?? i) % COATS.length], hair = HAIR[(q.hair ?? i) % HAIR.length], legs = q.legs || '#2C3038';
    if (q.walk) {
      const w = walkFigure(c, hair, legs, q.bag === false ? null : q.bag || '#2F4A6E', q.hat), outer = new THREE.Group(), inner = new THREE.Group();
      inner.add(w.g); inner.scale.set(h, h, 1); outer.add(inner); outer.position.z = q.z ?? 0.02;
      const side = q.walk[0] < 0 ? 'left' : 'right'; halves[side].add(noAO(outer));
      walkers.push({ outer, inner, w, a: q.walk[0], b: q.walk[1], period: q.period ?? 22, ph: q.at ?? r() });
    } else {
      const f = backFigure(c, hair, legs, r, q.hat, q.pack); mergeStatic(f); const g = new THREE.Group(); g.add(f); g.scale.set(h, h, 1); g.position.set(q.x, 0, q.z ?? 0.03);
      halves[q.x < 0 ? 'left' : 'right'].add(noAO(g)); watchers.push({ g, x: q.x, ph: r() * 6 });
    }
    yield;
  }
  const parts = [halfPart(halves.left, frames, 'left'), halfPart(halves.right, frames, 'right')];
  // warm pools on the terminal floor at night: [page, x, u, w, d]
  const poolMats = [];
  for (const [page, x, u, w, d] of s.pools || []) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: glowTexture(), color: new THREE.Color(pal.interiorLight || '#FFCF8A'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 2; mesh.position.set(x, 0.0016, (page === 'near' ? 1 : -1) * u);
    poolMats.push(mesh.material);
    parts.push({ obj: new THREE.Group().add(mesh), noFit: true, frame: (sp, m) => sp.pageFrame(page, m) });
  }
  const place = (t) => {
    for (const k of walkers) {
      const q = ((t / k.period + k.ph) % 1 + 1) % 1, f = q < 0.5 ? q * 2 : 2 - q * 2, dir = q < 0.5 ? 1 : -1;
      k.outer.position.x = k.a + (k.b - k.a) * f; k.inner.scale.x = Math.abs(k.inner.scale.x) * dir * Math.sign(k.b - k.a);
      const sw = Math.sin(t * 5.2 + k.ph * 6) * 0.42; k.w.legA.rotation.z = sw; k.w.legB.rotation.z = -sw;
      k.inner.position.y = 0.0015 * Math.abs(Math.cos(t * 5.2 + k.ph * 6));
    }
    for (const k of watchers) k.g.rotation.z = 0.012 * Math.sin(t * 0.6 + k.ph);
  };
  place(0);
  // light on the page: it follows the lamps, and goes as the book closes (or it glows past the cover's edge)
  let lampK = 0, open = 1;
  const lightPools = () => { for (const m of poolMats) m.opacity = (s.poolStrength ?? 0.55) * lampK * open; };
  ctx.lamp((k) => { lampK = k; lightPools(); });
  return {
    parts, targets: [],
    dynamic(sp) { open = sp.upright ** 3; lightPools(); },
    tick(t, dt, loops) { if (!loops) return false; place(t); return 'draw'; },
  };
}

export const declares4 = { gatePlane: gateDeclare, travelers: (s) => ({ on: s.on }) };
