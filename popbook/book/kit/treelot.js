// Kit, part 6: the tree lot and the little red car that takes a tree home.
//   tree-lot   two V-fold layers. Behind: the lot, cut firs leaning on a wooden rack (two of them netted), a garland of
//              big coloured bulbs swinging between three poles, and the figure in red plaid and a Santa hat. In front:
//              the street layer: a kerb strip, a hanging lot sign and a few small firs in buckets on one half, and on
//              the other a small round red car in a slit with a fir strapped to its roof, the trunk out the back.
//              Pull the tab at the reader's edge: the car drives from the lot toward home and the tree sways and
//              bounces on the roof (it stays where you leave it; push the tab back to reverse). Tap the car: it honks
//              (a hop, a headlight blink, the tree wobbles and drops a few needles). Tap the sign: it swings. Tap the
//              firs: they wobble one after another. On its own: the tree bobs on the roof, exhaust puffs, the
//              garland bulbs swing, the figure waves. Night: headlights and tail light, the garland glows, fairy
//              lights on the roof tree, a warm pool on the lot.
//   ground:treelot-side   the street at the reader's edge (a kerb that leans with the street layer's foot), sawdust and
//              needles on the lot side, lawn on the home side.
import * as THREE from 'three';
import { card, polyShape, printTexture, paperMaterial, aoStrip, glowSprite, glowTexture } from '../engine/paper.js';
import { sstep, popDepth, pageLight, runSteps } from '../engine/motion.js';
import { vAngles } from './panorama.js';
import { mergeStatic, ellipse, capsule, rng, makeFrontFigure, grassStrokes } from './filoli.js';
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
const hitBox = (w, h, d = 0.03) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); m.userData.hitProxy = true; return m; };

// ---------------------------------------------------------------- the front-view plan, shared by declare and build
function plan(s) {
  const lot = s.lot || {};
  const lotX0 = lot.x0 ?? (s.x0 + 0.44);
  const span = lot.span || [-0.86, -0.07]; // the poles at the ends (left half)
  const poleH = lot.poleH ?? 0.26;
  const [a, b] = s.slot || [0.06, 0.86];
  const lo = Math.min(a, b), hi = Math.max(a, b), sc = s.car?.scale ?? 1;
  const carL = 0.36 * sc, carH = 0.2 * sc; // with the trunk out the back and the tree on the roof
  const sign = { x: s.sign?.x ?? -0.3, h: s.sign?.h ?? 0.13 };
  const litTree = s.litTree === false ? null : { x: s.litTree?.x ?? 0.86, h: s.litTree?.h ?? 0.21 };
  const lotReach = [Math.abs(Math.min(span[0], span[1])) + 0.03, litTree ? litTree.x + litTree.h * 0.4 + 0.02 : 0.03];
  const lotHeight = [poleH + 0.02, litTree ? litTree.h + 0.03 : 0.012];
  const y = s.yard || {};
  const yard = y === false ? null : {
    x0: y.x0 ?? (s.x0 + 0.22),
    shed: { x: y.shed?.x ?? -0.84, w: y.shed?.w ?? 0.16, h: y.shed?.h ?? 0.1, peak: y.shed?.peak ?? 0.155 },
    netted: y.netted || [{ x: -0.71, h: 0.13 }, { x: -0.665, h: 0.115 }, { x: -0.62, h: 0.135 }, { x: -0.575, h: 0.12 }, { x: -0.53, h: 0.125 }],
    board: { x: y.board?.x ?? -0.465 },
    lamp: { x: y.lamp?.x ?? -0.05, h: y.lamp?.h ?? 0.25 },
    fence: y.fence || [[0.14, 0.6], [0.78, 0.97]], fenceH: y.fenceH ?? 0.055,
    mailbox: { x: y.mailbox?.x ?? 0.63 },
  };
  if (yard) {
    yard.reach = [Math.abs(yard.shed.x) + yard.shed.w / 2 + 0.03, Math.max(...yard.fence.flat()) + 0.01];
    yard.height = [Math.max(yard.shed.peak + 0.02, yard.lamp.h + 0.03), Math.max(yard.fenceH + 0.012, 0.11)];
  }
  const roadReach = [Math.max(0.12, Math.abs(sign.x) + 0.08, 0.74), hi + 0.02];
  const roadHeight = [Math.max(0.022, sign.h + 0.02), carH + 0.035];
  return { lotX0, span, poleH, lo, hi, sc, carL, carH, sign, litTree, yard, lotReach, lotHeight, roadReach, roadHeight, strip: s.strip ?? 0.02 };
}
function treeLotDeclare(s, book) {
  const { theta, gamma } = vAngles(s, book), p = plan(s), sn = Math.sin(theta);
  const out = {
    vlayers: [
      { name: 'tree lot', x0: p.lotX0, theta, gamma, reach: p.lotReach, height: p.lotHeight },
      { name: 'street', x0: s.x0, theta, gamma, reach: p.roadReach, height: p.roadHeight },
      ...(p.yard ? [{ name: 'lot yard', x0: p.yard.x0, theta, gamma, reach: p.yard.reach, height: p.yard.height }] : []),
    ],
    slots: [{ page: 'near', u0: p.lo * sn, u1: p.hi * sn, x0: -0.75, x1: 0.75 }],
  };
  const t = s.tab || {};
  out.slots.push({ page: t.page || 'near', u0: (t.u ?? 0.5) - 0.03, u1: (t.u ?? 0.5) + 0.03, x0: -0.87, x1: -0.55 });
  return out;
}

// ---------------------------------------------------------------- a cut fir, standing (die-cut tiers, printed needles)
function firOutline(h, w, r, y0 = 0.016) {
  const tiers = Math.max(4, Math.round((h - y0) / 0.028)), L = [], R = [];
  for (let j = 0; j < tiers; j++) {
    const t0 = j / tiers, t1 = (j + 0.82) / tiers;
    const ya = y0 + (h - y0) * t0, yb = y0 + (h - y0) * t1;
    const wa = w * (1 - t0) ** 0.92 + 0.004, wb = w * (1 - t1) ** 0.92 * 0.62;
    const ja = (r() - 0.5) * 0.004;
    L.push([-wa - ja, ya - 0.004], [-wb, yb]); R.push([wa + ja, ya - 0.004], [wb, yb]);
  }
  return [[-0.006, y0], ...L, [0, h], ...R.reverse(), [0.006, y0]];
}
function makeFir(o, C) {
  const r = rng(o.seed ?? 1), h = o.h, w = o.w ?? h * 0.34;
  const pts = firOutline(h, w, r, 0.016);
  const box = [-w - 0.01, 0, w + 0.01, h + 0.004];
  const col = o.color || C.fir;
  const tex = printTexture(box, (g) => {
    g.fillStyle = col; g.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
    // tier shadows under each branch row, light needle strokes on top
    const tiers = Math.max(4, Math.round((h - 0.016) / 0.028));
    for (let j = 0; j < tiers; j++) {
      const y = 0.016 + (h - 0.016) * j / tiers, ww = w * (1 - j / tiers) ** 0.92;
      g.fillStyle = 'rgba(10,30,18,0.28)'; g.beginPath(); g.ellipse(0, y + 0.004, ww * 0.9, 0.006, 0, 0, 7); g.fill();
    }
    g.lineCap = 'round';
    for (let i = 0; i < h * 900; i++) {
      const y = 0.02 + r() * (h - 0.03), ww = w * (1 - (y - 0.016) / (h - 0.016)) ** 0.92, x = (r() * 2 - 1) * ww * 0.9;
      g.strokeStyle = r() < 0.55 ? C.firLight : C.firDark; g.globalAlpha = 0.5 + r() * 0.3; g.lineWidth = 0.0016;
      const d = x < 0 ? -1 : 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + d * 0.006, y - 0.004); g.stroke();
    }
    g.globalAlpha = 1;
    if (o.net) { // a netted tree: white netting in a diamond mesh
      g.strokeStyle = 'rgba(246,242,232,0.85)'; g.lineWidth = 0.0018;
      for (let k = -20; k < 20; k++) { g.beginPath(); g.moveTo(k * 0.014 - h, 0); g.lineTo(k * 0.014 + h, 2 * h); g.stroke(); g.beginPath(); g.moveTo(k * 0.014 + h, 0); g.lineTo(k * 0.014 - h, 2 * h); g.stroke(); }
    }
  }, 1400, 512);
  const grp = new THREE.Group();
  grp.add(card(polyShape(pts), { material: paperMaterial('#fff', { map: tex }), edgeColor: col, depth: 0.004, uvBox: box, curveSegments: 1 }));
  const trunk = card(rect(-0.005, 0, 0.005, 0.02), { color: C.trunk, depth: 0.003, curveSegments: 1 }); trunk.position.z = -0.002; grp.add(trunk);
  return grp;
}
// a small fir in a bucket (sold off a table at the front)
function makeBucketFir(o, C) {
  const g = new THREE.Group();
  const fir = makeFir({ h: o.h, w: o.h * 0.38, seed: o.seed, color: o.color }, C); fir.position.y = 0.012; g.add(fir);
  const bk = card(polyShape([[-0.016, 0], [0.016, 0], [0.019, 0.026], [-0.019, 0.026]]), { color: o.bucket || C.bucket, depth: 0.004, curveSegments: 1 }); bk.position.z = 0.004; g.add(bk);
  const rim = card(rect(-0.021, 0.022, 0.021, 0.028), { color: C.bucketRim, depth: 0.004, curveSegments: 1 }); rim.position.z = 0.0045; g.add(rim);
  return g;
}

// ---------------------------------------------------------------- the car: a side view facing +x, origin at its foot, middle
function carBodyShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.146, 0.044);
  s.lineTo(0.142, 0.044);
  s.quadraticCurveTo(0.16, 0.048, 0.158, 0.066);
  s.quadraticCurveTo(0.152, 0.09, 0.1, 0.093);
  s.lineTo(0.066, 0.096);
  s.quadraticCurveTo(0.046, 0.136, -0.004, 0.139);
  s.quadraticCurveTo(-0.072, 0.141, -0.104, 0.114);
  s.quadraticCurveTo(-0.148, 0.086, -0.155, 0.062);
  s.quadraticCurveTo(-0.157, 0.047, -0.146, 0.044);
  return s;
}
function makeCar(pal, sc) {
  const C = { body: pal.car || '#C23B30', dark: pal.carDark || '#8E2A24', light: pal.carLight || '#E0675A', glass: pal.carGlass || '#C9D0DC', tire: pal.tire || '#26231F', hub: pal.carHub || '#E7D5BA', trim: pal.carTrim || '#EDE6D8', driver: pal.driver || '#3A302B', lamp: '#F6E7BE', coat: pal.figure?.coat || '#B8352E', skin: pal.figure?.skin || '#E2C3A7', hair: pal.figure?.hair || '#1E1A17', hat: pal.figure?.hat || '#C8392F', fur: pal.figure?.hatFur || '#F6F2EA' };
  const F = { fir: pal.fir || '#2F5A3F', firDark: pal.firDark || '#1F3F2C', firLight: pal.firLight || '#5C8A58', strap: pal.strap || '#C8392F', trunk: pal.trunk || '#7A5A3E', bulb: pal.fairy || '#F6D27A' };
  const r = 0.03, wy = r + 0.002, wheelX = [-0.088, 0.09];
  const box = [-0.16, 0.04, 0.162, 0.142];
  const fwin = [[0.012, 0.093], [0.058, 0.093], [0.04, 0.128], [0.012, 0.131]];
  const rwin = [[-0.088, 0.096], [-0.002, 0.093], [-0.002, 0.131], [-0.05, 0.13], [-0.078, 0.116]];
  const poly = (g, pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); };
  const tex = printTexture(box, (g) => {
    g.fillStyle = C.body; g.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
    // a soft round shading: lighter on the shoulder, darker at the sill
    const gr = g.createLinearGradient(0, 0.044, 0, 0.14); gr.addColorStop(0, 'rgba(60,10,8,0.28)'); gr.addColorStop(0.35, 'rgba(60,10,8,0)'); gr.addColorStop(0.7, 'rgba(255,220,200,0.12)'); gr.addColorStop(1, 'rgba(255,220,200,0)');
    g.fillStyle = gr; g.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
    // windows with a highlight streak
    for (const w of [fwin, rwin]) { g.fillStyle = C.glass; poly(g, w); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.35)'; poly(g, [[0.02, 0.095], [0.028, 0.095], [0.02, 0.127], [0.014, 0.127]]); g.fill();
    poly(g, [[-0.07, 0.098], [-0.062, 0.098], [-0.075, 0.115], [-0.081, 0.11]]); g.fill();
    // the driver: head and shoulder in the front window
    // the driver in a plaid coat and a Santa hat (the figure from the lot, driving the tree home)
    g.fillStyle = C.coat; g.beginPath(); g.ellipse(0.028, 0.094, 0.017, 0.009, 0, 0, Math.PI); g.fill();
    g.fillStyle = 'rgba(40,20,18,0.45)'; g.fillRect(0.016, 0.094, 0.003, 0.008); g.fillRect(0.03, 0.094, 0.003, 0.008); g.fillRect(0.012, 0.098, 0.034, 0.002);
    g.fillStyle = C.skin; g.beginPath(); g.ellipse(0.031, 0.109, 0.0075, 0.0085, 0, 0, 7); g.fill();
    g.fillStyle = C.hair; g.beginPath(); g.ellipse(0.0265, 0.109, 0.0048, 0.0085, 0, 0, 7); g.fill();
    g.fillStyle = C.hat; g.beginPath(); g.moveTo(0.0225, 0.1155); g.lineTo(0.0395, 0.1155); g.quadraticCurveTo(0.036, 0.127, 0.026, 0.1285); g.quadraticCurveTo(0.018, 0.129, 0.0155, 0.1235); g.quadraticCurveTo(0.02, 0.1225, 0.0225, 0.1155); g.fill();
    g.fillStyle = C.fur; g.beginPath(); g.roundRect(0.0215, 0.113, 0.019, 0.0042, 0.002); g.fill();
    g.beginPath(); g.arc(0.0152, 0.1228, 0.0026, 0, 7); g.fill();
    // door seam, handle, the window pillar
    g.strokeStyle = 'rgba(40,6,4,0.45)'; g.lineWidth = 0.0016;
    g.beginPath(); g.moveTo(0.064, 0.05); g.lineTo(0.066, 0.094); g.stroke();
    g.beginPath(); g.moveTo(0.004, 0.05); g.quadraticCurveTo(0.0, 0.09, 0.004, 0.132); g.stroke();
    g.fillStyle = C.trim; g.fillRect(0.042, 0.084, 0.012, 0.003);
    // shine lines on the shoulder
    g.strokeStyle = 'rgba(255,240,230,0.55)'; g.lineWidth = 0.0018; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-0.12, 0.09); g.quadraticCurveTo(-0.1, 0.105, -0.09, 0.112); g.stroke();
    g.beginPath(); g.moveTo(0.09, 0.088); g.lineTo(0.12, 0.085); g.stroke();
    // the straps run down through the windows
    g.strokeStyle = F.strap; g.lineWidth = 0.004; g.lineCap = 'butt';
    for (const x of [-0.05, 0.006]) { g.beginPath(); g.moveTo(x - 0.002, 0.142); g.lineTo(x + 0.002, 0.1); g.stroke(); }
    // wheel arches
    g.fillStyle = 'rgba(30,8,6,0.75)';
    for (const wx of wheelX) { g.beginPath(); g.arc(wx, wy, r + 0.006, 0, Math.PI); g.fill(); }
    // the sill
    g.fillStyle = 'rgba(40,8,6,0.35)'; g.fillRect(box[0], 0.044, box[2] - box[0], 0.006);
  }, 2600, 1024);
  const root = new THREE.Group(), chassis = new THREE.Group(); root.add(chassis);
  const body = card(carBodyShape(), { material: paperMaterial('#fff', { map: tex }), edgeColor: C.body, depth: 0.005, uvBox: box, curveSegments: 10 }); chassis.add(body);
  // round fenders stand proud of the body, the beetle's look
  for (const wx of wheelX) {
    const fs = new THREE.Shape(); fs.absarc(wx, wy + 0.004, r + 0.016, 0.12, Math.PI - 0.12, false); fs.absarc(wx, wy + 0.004, r + 0.007, Math.PI - 0.18, 0.18, true);
    const fender = card(fs, { color: C.body, edgeColor: C.dark, depth: 0.004, curveSegments: 16 }); fender.position.z = 0.003; chassis.add(fender);
  }
  // bumpers, headlight, tail light
  for (const [a, b] of [[-0.162, -0.13], [0.128, 0.166]]) { const bm = card(rect(a, 0.042, b, 0.05), { color: C.trim, depth: 0.004, curveSegments: 1 }); bm.position.z = 0.004; chassis.add(bm); }
  const headL = card(ellipse(0.142, 0.072, 0.01, 0.012), { color: C.lamp, depth: 0.004, curveSegments: 14 }); headL.position.z = 0.0045; chassis.add(headL);
  const ring = card(ellipse(0.142, 0.072, 0.0128, 0.0148), { color: C.trim, depth: 0.003, curveSegments: 14 }); ring.position.z = 0.0035; chassis.add(ring);
  const tailL = card(ellipse(-0.148, 0.068, 0.004, 0.009), { color: '#E04A38', depth: 0.003, curveSegments: 8 }); tailL.position.z = 0.0035; chassis.add(tailL);
  const pipe = card(rect(-0.17, 0.04, -0.148, 0.046), { color: '#6B6660', depth: 0.003, curveSegments: 1 }); pipe.position.z = -0.002; chassis.add(pipe);
  mergeStatic(chassis);
  const wheels = [];
  for (const wx of wheelX) {
    const wg = new THREE.Group(); wg.position.set(wx, wy, 0.004);
    wg.add(card(ellipse(0, 0, r, r), { color: C.tire, depth: 0.004, curveSegments: 18 }));
    const hub = card(ellipse(0, 0, r * 0.56, r * 0.56), { color: C.hub, depth: 0.003, curveSegments: 14 }); hub.position.z = 0.002; wg.add(hub);
    const cap = card(ellipse(0, 0, r * 0.18, r * 0.18), { color: C.trim, depth: 0.002, curveSegments: 8 }); cap.position.z = 0.0034; wg.add(cap);
    for (let i = 0; i < 4; i++) { const n = card(ellipse(Math.cos(i * Math.PI / 2) * r * 0.36, Math.sin(i * Math.PI / 2) * r * 0.36, 0.0024, 0.0024), { color: C.dark, depth: 0.002, curveSegments: 6 }); n.position.z = 0.0034; wg.add(n); }
    root.add(wg); wheels.push(wg);
  }

  // ---- the fir on the roof: lying along the car, the tip over the windscreen, the trunk out the back
  const PX = -0.02, PY = 0.124;
  const pivot = new THREE.Group(); pivot.position.set(PX, PY, 0.0035);
  const tip = 0.15, base = -0.17, cy = 0.03; // in pivot space
  const roofY = (xw) => (xw > -0.004 ? 0.139 - 8.8 * (xw + 0.004) ** 2 : 0.139 - 2.5 * (xw + 0.004) ** 2);
  const halfW = (x) => 0.036 * Math.max(0, 1 - (x - base) / (tip - base)) ** 0.75 + 0.004;
  const under = (x, w) => Math.min(cy - w * 0.3, Math.max(roofY(x + PX) - PY - 0.004, cy - w * 0.95));
  const tr = rng(17), top = [], bot = [], tiers = 9;
  for (let j = 0; j < tiers; j++) {
    const t0 = j / tiers, t1 = (j + 0.8) / tiers;
    const xa = base + (tip - base) * t0, xb = base + (tip - base) * t1;
    const wa = halfW(xa) + 0.003, wb = halfW(xb) * 0.7;
    top.push([xa - 0.004, cy + wa + (tr() - 0.5) * 0.004], [xb, cy + wb]);
    const ua = under(xa, wa), ub = under(xb, wa);
    bot.push([xa - 0.004, ua - 0.004], [xb, ub + 0.003]);
  }
  const firPts = [[base, cy - 0.012], ...bot, [tip + 0.01, cy + 0.002], ...top.reverse(), [base, cy + 0.012]];
  const tbox = [base - 0.006, -0.03, tip + 0.014, cy + 0.048];
  const lights = [];
  for (let i = 0; i < 16; i++) { const x = base + 0.02 + (tip - base - 0.05) * (i + tr() * 0.6) / 16, w = halfW(x); lights.push([x, cy + (tr() * 1.6 - 0.6) * w * 0.6]); }
  const firPrint = (lit) => (g) => {
    if (lit) { g.fillStyle = '#000'; g.fillRect(tbox[0], tbox[1], tbox[2] - tbox[0], tbox[3] - tbox[1]); }
    else {
      g.fillStyle = F.fir; g.fillRect(tbox[0], tbox[1], tbox[2] - tbox[0], tbox[3] - tbox[1]);
      g.lineCap = 'round';
      for (let i = 0; i < 420; i++) {
        const x = base + tr() * (tip - base), w = halfW(x), y = cy + (tr() * 2 - 1) * w;
        g.strokeStyle = tr() < 0.55 ? F.firLight : F.firDark; g.globalAlpha = 0.55; g.lineWidth = 0.0018;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.007, y + (y > cy ? 0.004 : -0.004)); g.stroke();
      }
      g.globalAlpha = 1;
      const sh = g.createLinearGradient(0, tbox[1], 0, cy); sh.addColorStop(0, 'rgba(10,30,18,0.4)'); sh.addColorStop(1, 'rgba(10,30,18,0)'); g.fillStyle = sh; g.fillRect(tbox[0], tbox[1], tbox[2] - tbox[0], cy - tbox[1]);
    }
    for (const [x, y] of lights) { g.fillStyle = lit ? '#fff0c8' : F.bulb; g.beginPath(); g.arc(x, y, lit ? 0.0034 : 0.0026, 0, 7); g.fill(); }
  };
  const firTex = printTexture(tbox, firPrint(false), 2600, 1024), firEm = printTexture(tbox, firPrint(true), 1300, 512);
  const firMat = paperMaterial('#fff', { map: firTex, emissiveMap: firEm, emissive: '#ffd890' });
  const fir = card(polyShape(firPts), { material: firMat, edgeColor: F.fir, depth: 0.006, uvBox: tbox, curveSegments: 1 }); pivot.add(fir);
  const trunk = card(rect(base - 0.032, cy - 0.006, base + 0.01, cy + 0.007), { color: F.trunk, depth: 0.005, curveSegments: 1 }); trunk.position.z = -0.001; pivot.add(trunk);
  const cut = card(ellipse(base - 0.032, cy + 0.0005, 0.0035, 0.0068), { color: '#D9B98A', depth: 0.002, curveSegments: 8 }); cut.position.z = 0.002; pivot.add(cut);
  // red straps round the tree
  for (const x of [-0.03, 0.026]) {
    const w0 = halfW(x), y0 = Math.min(under(x, w0), roofY(x + PX) - PY) - 0.002;
    const st = card(polyShape([[x - 0.0035, y0], [x + 0.0035, y0], [x + 0.0055, cy + w0 * 0.72], [x - 0.0015, cy + w0 * 0.72]]), { color: F.strap, depth: 0.003, curveSegments: 1 });
    st.position.z = 0.0045; pivot.add(st);
  }
  mergeStatic(pivot, (o) => o === fir);
  const fairy = [];
  for (const [i, [x, y]] of lights.entries()) { if (i % 2) continue; const gs = glowSprite('#FFD890', 0.022); gs.position.set(x, y, 0.006); pivot.add(gs); fairy.push(gs); }
  chassis.add(pivot);

  // night lights: headlight and beam ahead, tail light behind
  const head = glowSprite('#FFE2A8', 0.07); head.position.set(0.15, 0.072, 0.012); root.add(head);
  const beam = glowSprite('#FFE9BE', 0.16); beam.position.set(0.22, 0.055, 0.01); beam.scale.set(0.22, 0.07, 1); root.add(beam);
  const tail = glowSprite('#FF5A40', 0.045); tail.position.set(-0.152, 0.068, 0.012); root.add(tail);
  // exhaust puffs (translucent vellum), rising and thinning behind the car
  const puffs = [];
  for (let i = 0; i < 3; i++) {
    const m = paperMaterial('#ECE8E0', { translucent: true, opacity: 0 });
    const pf = card(ellipse(0, 0, 0.011, 0.008), { material: m, edgeMaterial: m, depth: 0.002, curveSegments: 12, castShadow: false });
    root.add(pf); puffs.push({ mesh: pf, mat: m, ph: i / 3 });
  }
  // needles that drop when it honks
  const needleMat = paperMaterial(F.firDark, { translucent: true, opacity: 0 });
  const needles = [];
  for (let i = 0; i < 9; i++) {
    const n = card(rect(-0.005, -0.0009, 0.005, 0.0009), { material: needleMat, edgeMaterial: needleMat, depth: 0.0015, curveSegments: 1, castShadow: false });
    n.visible = false; root.add(n); needles.push({ mesh: n, x: -0.12 + 0.24 * (i + tr()) / 9, spin: (tr() - 0.5) * 9, drift: (tr() - 0.5) * 0.03, delay: tr() * 0.25 });
  }
  noAO(root);
  root.scale.setScalar(sc);
  return { root, chassis, PY, wheels, r: r * sc, pivot, firMat, fairy, puffs, needles, needleMat, body, lights: { head, beam, tail } };
}

// ---------------------------------------------------------------- the figure: red plaid shirt-jacket and a Santa hat
function plaidOverlay(pal, fig) {
  const c = pal.figure, red = c.coat, dark = c.plaidDark || '#2B1D1B';
  const box = [-0.2, 0.3, 0.26, 0.86];
  const tex = printTexture(box, (g) => {
    g.fillStyle = red; g.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
    g.fillStyle = dark; g.globalAlpha = 0.55;
    for (let x = box[0]; x < box[2]; x += 0.06) g.fillRect(x, box[1], 0.026, box[3] - box[1]);
    for (let y = box[1]; y < box[3]; y += 0.06) g.fillRect(box[0], y, box[2] - box[0], 0.026);
    g.globalAlpha = 0.25; g.fillStyle = '#000';
    for (let x = box[0]; x < box[2]; x += 0.06) for (let y = box[1]; y < box[3]; y += 0.06) g.fillRect(x, y, 0.026, 0.026);
    g.globalAlpha = 1;
  }, 1200, 512);
  const mat = paperMaterial('#fff', { map: tex });
  // swap the coat-coloured cards (coat, arms, forearm) to the printed plaid; uv from world-ish coords via uvBox
  fig.group.traverse((m) => {
    if (!m.isMesh) return;
    const mats = [].concat(m.material);
    if (mats[0]?.color && '#' + mats[0].color.getHexString().toUpperCase() === red.toUpperCase()) {
      const geo = m.geometry, pos = geo.attributes.position, uv = geo.attributes.uv;
      // re-map the cap uvs into the plaid box, in the figure's own (unscaled) units
      const v = new THREE.Vector3(), mtx = new THREE.Matrix4();
      m.updateMatrix(); mtx.copy(m.matrix);
      if (m.parent && m.parent !== fig.group) { m.parent.updateMatrix(); mtx.premultiply(m.parent.matrix); }
      for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(mtx); uv.setXY(i, (v.x - box[0]) / (box[2] - box[0]), (v.y - box[1]) / (box[3] - box[1])); }
      uv.needsUpdate = true;
      m.material = [mat, mats[1] || mat];
    }
  });
}
function santaHat(pal, fig) {
  const hat = pal.figure.hat || '#C8392F', fur = pal.figure.hatFur || '#F6F2EA';
  const g = new THREE.Group();
  const cone = new THREE.Shape(); cone.moveTo(-0.088, 0.935); cone.quadraticCurveTo(-0.06, 1.06, 0.02, 1.09); cone.quadraticCurveTo(0.1, 1.1, 0.15, 1.02); cone.quadraticCurveTo(0.09, 1.0, 0.088, 0.935); cone.closePath();
  const a = card(cone, { color: hat, depth: 0.004, bevel: 0.001, curveSegments: 12 }); a.position.z = 0.012; g.add(a);
  const band = card(capsule(-0.092, 0.94, 0.092, 0.94, 0.05), { color: fur, depth: 0.004, bevel: 0.001, curveSegments: 10 }); band.position.z = 0.0135; g.add(band);
  const pom = new THREE.Group(); pom.position.set(0.152, 1.015, 0.0135);
  pom.add(card(ellipse(0, 0, 0.026, 0.026), { color: fur, depth: 0.004, bevel: 0.001, curveSegments: 12 }));
  g.add(pom); fig.group.add(g);
  return pom;
}

// ---------------------------------------------------------------- small lights: little bulbs on a run, each with a glow at night
function miniLights(pts, cols, o = {}) {
  const g = new THREE.Group(), mats = new Map(), sprites = [];
  pts.forEach(([x, y], i) => {
    const col = cols[i % cols.length];
    if (!mats.has(col)) { const m = paperMaterial(col, { noCache: true }); m.emissive = new THREE.Color(col).lerp(new THREE.Color('#fff4dc'), 0.4); mats.set(col, m); }
    const b = card(ellipse(x, y, o.r ?? 0.0032, (o.r ?? 0.0032) * 1.2), { material: mats.get(col), edgeColor: col, depth: 0.003, curveSegments: 6, castShadow: false }); b.position.z = o.z ?? 0; g.add(b);
    const gs = glowSprite(col, o.glow ?? 0.03); gs.position.set(x, y, (o.z ?? 0) + 0.004); g.add(gs); sprites.push(gs);
  });
  return { group: g, mats: [...mats.values()], sprites };
}
// a sagging run of points between two ends
function strand(xa, ya, xb, yb, n, sag = 0) { const pts = []; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; pts.push([xa + (xb - xa) * t, ya + (yb - ya) * t - sag * 4 * t * (1 - t)]); } return pts; }

function makeShed(pal, C, o) {
  const cx = o.x, hw = o.w / 2, H = o.h, P = o.peak, g = new THREE.Group();
  const wall = pal.shed || '#A8453A', trim = pal.shedTrim || '#F3ECDD';
  const win = [cx - hw + 0.018, 0.04, cx - hw + 0.062, 0.078], door = [cx + 0.01, 0, cx + hw - 0.016, 0.082];
  const box = [cx - hw, 0, cx + hw, P];
  const draw = (lit) => (q) => {
    if (lit) { q.fillStyle = '#000'; q.fillRect(box[0], 0, box[2] - box[0], P); }
    else {
      q.fillStyle = wall; q.fillRect(box[0], 0, box[2] - box[0], P);
      q.strokeStyle = 'rgba(40,10,8,0.28)'; q.lineWidth = 0.0015; for (let x = box[0] + 0.012; x < box[2]; x += 0.012) { q.beginPath(); q.moveTo(x, 0); q.lineTo(x, P); q.stroke(); }
      q.fillStyle = trim; q.fillRect(box[0], 0, 0.006, H); q.fillRect(box[2] - 0.006, 0, 0.006, H); q.fillRect(box[0], H - 0.006, box[2] - box[0], 0.006);
      q.fillRect(win[0] - 0.004, win[1] - 0.004, win[2] - win[0] + 0.008, win[3] - win[1] + 0.008);
      q.fillStyle = pal.door || '#8A5634'; q.fillRect(door[0], door[1], door[2] - door[0], door[3] - door[1]);
      q.strokeStyle = trim; q.lineWidth = 0.002; q.strokeRect(door[0] + 0.004, 0.008, door[2] - door[0] - 0.008, 0.066);
      q.beginPath(); q.moveTo(door[0] + 0.004, 0.008); q.lineTo(door[2] - 0.004, 0.074); q.stroke();
      q.strokeStyle = pal.wreath || '#3E6A4D'; q.lineWidth = 0.004; q.beginPath(); q.arc((door[0] + door[2]) / 2, 0.064, 0.007, 0, 7); q.stroke();
      q.fillStyle = pal.wreathBerry || '#C8392F'; q.beginPath(); q.arc((door[0] + door[2]) / 2, 0.057, 0.0025, 0, 7); q.fill();
      // a little round vent in the gable
      q.fillStyle = trim; q.beginPath(); q.arc(cx, H + (P - H) * 0.4, 0.008, 0, 7); q.fill();
    }
    // the window: dark glass by day with a warm hint, lit at night
    q.fillStyle = lit ? '#ffcf8a' : (pal.glass || '#2E3B48'); q.fillRect(win[0], win[1], win[2] - win[0], win[3] - win[1]);
    if (!lit) { q.fillStyle = 'rgba(255,214,150,0.25)'; q.fillRect(win[0], win[1], win[2] - win[0], (win[3] - win[1]) * 0.5); }
    q.fillStyle = lit ? '#000' : trim; q.fillRect((win[0] + win[2]) / 2 - 0.001, win[1], 0.002, win[3] - win[1]); q.fillRect(win[0], (win[1] + win[3]) / 2 - 0.001, win[2] - win[0], 0.002);
  };
  const mat = paperMaterial('#fff', { map: printTexture(box, draw(false), 2400, 1024), emissiveMap: printTexture(box, draw(true), 900, 512), emissive: '#ffc98a' });
  g.add(card(polyShape([[cx - hw, 0], [cx + hw, 0], [cx + hw, H], [cx, P], [cx - hw, H]]), { material: mat, edgeColor: wall, depth: 0.005, uvBox: box, curveSegments: 1 }));
  const roof = card(polyShape([[cx - hw - 0.016, H - 0.013], [cx, P - 0.001], [cx + hw + 0.016, H - 0.013], [cx + hw + 0.016, H - 0.002], [cx, P + 0.011], [cx - hw - 0.016, H - 0.002]]), { color: pal.shedRoof || '#4E5A60', depth: 0.005, curveSegments: 1 });
  roof.position.z = 0.004; g.add(roof);
  // lights along the eaves and a lantern by the door
  const eave = [...strand(cx - hw - 0.012, H - 0.016, cx, P - 0.004, 7), ...strand(cx, P - 0.004, cx + hw + 0.012, H - 0.016, 7)];
  const ml = miniLights(eave, pal.garland || ['#E2503E', '#F2C14E', '#4E8F5A', '#5C86C8', '#F4EBD8'], { z: 0.008, glow: 0.032 }); g.add(ml.group);
  const lx = door[2] + 0.009;
  const lant = card(roundRectShape(lx - 0.005, 0.072, lx + 0.005, 0.088, 0.002), { color: pal.lampGlass || '#F6E7BE', depth: 0.004, curveSegments: 3 }); lant.position.z = 0.005; g.add(lant);
  const lglow = glowSprite('#FFD9A0', 0.09); lglow.position.set(lx, 0.08, 0.012); g.add(lglow);
  return { group: g, mat, lights: ml, glows: [lglow] };
}
function roundRectShape(x0, y0, x1, y1, r) { const sh = new THREE.Shape(); sh.moveTo(x0 + r, y0); sh.lineTo(x1 - r, y0); sh.quadraticCurveTo(x1, y0, x1, y0 + r); sh.lineTo(x1, y1 - r); sh.quadraticCurveTo(x1, y1, x1 - r, y1); sh.lineTo(x0 + r, y1); sh.quadraticCurveTo(x0, y1, x0, y1 - r); sh.lineTo(x0, y0 + r); sh.quadraticCurveTo(x0, y0, x0 + r, y0); return sh; }

function makePriceBoard(pal, C, x) {
  const g = new THREE.Group(), bw = 0.058, bh = 0.05, y0 = 0.018;
  for (const dx of [-0.022, 0.022]) { const leg = card(polyShape([[x + dx - 0.003, 0], [x + dx + 0.003, 0], [x + dx * 0.6 + 0.002, y0 + bh + 0.006], [x + dx * 0.6 - 0.004, y0 + bh + 0.006]]), { color: C.wood, edgeColor: C.woodDark, depth: 0.004, curveSegments: 1 }); g.add(leg); }
  const box = [x - bw / 2, y0, x + bw / 2, y0 + bh];
  const tex = printTexture(box, (q) => {
    q.fillStyle = C.wood; q.fillRect(box[0], box[1], bw, bh);
    q.fillStyle = pal.chalkboard || '#2F3B35'; q.fillRect(box[0] + 0.004, box[1] + 0.004, bw - 0.008, bh - 0.008);
    q.save(); q.scale(1, -1); q.fillStyle = '#F4EFE2'; q.textAlign = 'center'; q.textBaseline = 'middle';
    q.font = `italic 600 0.0085px Georgia, serif`;
    const lines = ['$45', '$60', '$85'];
    lines.forEach((t, i) => q.fillText(t, x + 0.006, -(y0 + bh - 0.012 - i * 0.0125)));
    q.restore();
    q.fillStyle = C.fir; for (let i = 0; i < 3; i++) { const yy = y0 + bh - 0.016 - i * 0.0125, xx = x - 0.016, sz = 0.003 + i * 0.0012; q.beginPath(); q.moveTo(xx - sz, yy); q.lineTo(xx, yy + sz * 2.2); q.lineTo(xx + sz, yy); q.fill(); }
  }, 3000, 512);
  const b = card(rect(box[0], box[1], box[2], box[3]), { material: paperMaterial('#fff', { map: tex }), edgeColor: C.wood, depth: 0.004, uvBox: box, curveSegments: 1 }); b.position.z = 0.004; g.add(b);
  return g;
}
function makePicketFence(pal, a, b, h) {
  const col = pal.fence || '#F4F1E8', pts = [], pw = 0.011, gap = 0.006;
  for (let x = a; x + pw <= b + 1e-6; x += pw + gap) pts.push(x);
  const g = new THREE.Group();
  const shapes = pts.map((x) => polyShape([[x, 0], [x + pw, 0], [x + pw, h - 0.006], [x + pw / 2, h], [x, h - 0.006]]));
  for (const sh of shapes) g.add(card(sh, { color: col, edgeColor: col, depth: 0.003, curveSegments: 1 }));
  for (const y of [0.014, h - 0.018]) { const rail = card(rect(a - 0.002, y, b + 0.002, y + 0.007), { color: col, depth: 0.003, curveSegments: 1 }); rail.position.z = -0.003; g.add(rail); }
  mergeStatic(g);
  return g;
}
function makeMiniMailbox(pal, C, x) {
  const g = new THREE.Group();
  g.add(card(rect(x - 0.004, 0, x + 0.004, 0.065), { color: C.wood, edgeColor: C.woodDark, depth: 0.006, curveSegments: 1 }));
  const sh = new THREE.Shape(); sh.moveTo(x - 0.022, 0.062); sh.lineTo(x + 0.022, 0.062); sh.lineTo(x + 0.022, 0.08); sh.absarc(x, 0.08, 0.022, 0, Math.PI, false); sh.closePath();
  const box = card(sh, { color: pal.mailbox || '#BCC3C9', depth: 0.02, curveSegments: 12 }); box.position.z = 0.004; g.add(box);
  const flag = card(polyShape([[x + 0.022, 0.07], [x + 0.025, 0.07], [x + 0.025, 0.098], [x + 0.038, 0.098], [x + 0.038, 0.088], [x + 0.025, 0.088], [x + 0.022, 0.088]]), { color: pal.flag || '#C8392F', depth: 0.003, curveSegments: 1 }); flag.position.z = 0.012; g.add(flag);
  const bow = card(ellipse(x, 0.05, 0.008, 0.005), { color: pal.flag || '#C8392F', depth: 0.003, curveSegments: 8 }); bow.position.z = 0.005; g.add(bow);
  mergeStatic(g);
  return g;
}

// ---------------------------------------------------------------- the piece
export function treeLot(ctx, s) {
  const pal = ctx.palette, { theta, gamma } = vAngles(s, ctx.book), p = plan(s);
  const lotFrames = layerFrames(p.lotX0, theta, gamma), roadFrames = layerFrames(s.x0, theta, gamma);
  const C = { fir: pal.fir || '#2F5A3F', firDark: pal.firDark || '#1F3F2C', firLight: pal.firLight || '#5C8A58', firAlt: pal.firAlt || '#3B6B48', trunk: pal.trunk || '#7A5A3E', wood: pal.wood || '#A37D56', woodDark: pal.woodDark || '#735A40', bucket: pal.bucket || '#B8403A', bucketRim: pal.bucketRim || '#E9CF8A', kerb: pal.kerb || '#D3CBBB', lawn: pal.lawnTie || pal.grassDark || '#6E8460' };
  const lotH = { left: new THREE.Group(), right: new THREE.Group() }, roadH = { left: new THREE.Group(), right: new THREE.Group() };
  const parts = [], targets = [], pokes = [], proxies = [];
  const r = rng(s.seed ?? 5);

  // ======== the lot layer (left half): poles, a rack, the firs leaning on it, the figure, the garland
  const [sx0, sx1] = [Math.min(...p.span), Math.max(...p.span)];
  const poles = s.lot?.poles || [sx0, (sx0 + sx1) / 2, sx1];
  for (const x of poles) {
    const pole = card(polyShape([[x - 0.0065, 0], [x + 0.0065, 0], [x + 0.0055, p.poleH], [x - 0.0055, p.poleH]]), { color: C.wood, edgeColor: C.woodDark, depth: 0.006, curveSegments: 1 });
    pole.position.z = 0.004; lotH.left.add(pole);
  }
  // the rack: two rails on short legs, in front of the trees leaning on it
  const rackA = sx0 + 0.02, rackB = sx1 - 0.03;
  for (const y of [0.07, 0.125]) { const rail = card(rect(rackA, y - 0.007, rackB, y + 0.007), { color: C.wood, edgeColor: C.woodDark, depth: 0.004, curveSegments: 1 }); rail.position.z = 0.016; lotH.left.add(rail); }
  for (let x = rackA + 0.01; x <= rackB; x += (rackB - rackA - 0.02) / 4) { const leg = card(rect(x - 0.005, 0, x + 0.005, 0.135), { color: C.woodDark, depth: 0.004, curveSegments: 1 }); leg.position.z = 0.014; lotH.left.add(leg); }
  // the firs: a row of cut trees of different sizes, two netted, each leaning a little
  const firSpecs = s.lot?.firs || [
    { x: -0.82, h: 0.17, lean: 0.06 }, { x: -0.75, h: 0.2, lean: -0.03, color: 'firAlt' }, { x: -0.67, h: 0.185, lean: 0.05 }, { x: -0.6, h: 0.15, net: true, lean: 0.0 },
    { x: -0.53, h: 0.215, lean: -0.05 }, { x: -0.45, h: 0.18, lean: 0.04, color: 'firAlt' }, { x: -0.38, h: 0.2, lean: -0.02 }, { x: -0.31, h: 0.16, net: true, lean: 0.06 },
    { x: -0.24, h: 0.19, lean: -0.04, color: 'firAlt' }, { x: -0.13, h: 0.175, lean: 0.03 },
  ];
  const firs = [];
  firSpecs.forEach((f, i) => {
    const fg = makeFir({ h: f.h, seed: 30 + i, net: f.net, color: f.color ? (pal[f.color] || C[f.color] || f.color) : undefined, w: f.net ? f.h * 0.2 : undefined }, C);
    const sway = new THREE.Group(); sway.position.set(f.x, 0, 0.004 + (i % 2) * 0.003); sway.rotation.z = f.lean ?? 0; sway.add(fg);
    mergeStatic(fg); lotH.left.add(sway); firs.push({ g: sway, base: f.lean ?? 0, v: 0, a: 0, kick: -1, i });
  });
  // the figure, a step in front of the rack, by the gate
  const figX = s.figure?.x ?? -0.17, figH = s.figure?.height ?? 0.17;
  const fig = runSteps(makeFrontFigure(pal, figH)); // the portfolio's figure builds in steps (a generator); run it through
  plaidOverlay(pal, fig);
  const pom = santaHat(pal, fig);
  mergeStatic(fig.group, (o) => o === fig.fore || o === pom);
  fig.group.position.set(figX, 0, 0.034);
  lotH.left.add(fig.group);
  const figBlob = aoStrip(figX - 0.04, figX + 0.04, 0.03, 0.35); figBlob.position.z = 0.034; lotH.left.add(figBlob);
  // the garland: big coloured bulbs hanging on short drops from a wire that sags pole to pole; they swing
  const bulbCols = pal.garland || ['#E2503E', '#F2C14E', '#4E8F5A', '#5C86C8', '#F4EBD8'];
  const wireMat = new THREE.MeshStandardMaterial({ color: pal.wire || '#3B342E', roughness: 0.7 });
  const garland = [], glowMats = [];
  const sag = s.lot?.sag ?? 0.035, gTop = p.poleH - 0.012;
  for (let k = 0; k + 1 < poles.length; k++) {
    const xa = poles[k], xb = poles[k + 1], n = Math.max(4, Math.round((xb - xa) / 0.05));
    const yAt = (x) => { const t = (x - xa) / (xb - xa); return gTop - sag * 4 * t * (1 - t); };
    const pts = []; for (let i = 0; i <= 24; i++) { const x = xa + (xb - xa) * i / 24; pts.push(new THREE.Vector3(x, yAt(x), 0.012)); }
    const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0013, 4, false), wireMat); wire.castShadow = false; lotH.left.add(wire);
    for (let i = 1; i < n; i++) {
      const x = xa + (xb - xa) * i / n, col = bulbCols[(k * 7 + i) % bulbCols.length];
      const b = new THREE.Group(); b.position.set(x, yAt(x), 0.013);
      const mat = paperMaterial(col, { noCache: true }); mat.emissive = new THREE.Color(col).lerp(new THREE.Color('#fff4dc'), 0.35); glowMats.push(mat);
      const sock = card(rect(-0.003, -0.009, 0.003, 0), { color: '#2E3A2E', depth: 0.004, curveSegments: 1 }); b.add(sock);
      const bulb = new THREE.Shape(); bulb.moveTo(-0.0045, -0.008); bulb.quadraticCurveTo(-0.009, -0.016, -0.006, -0.022); bulb.quadraticCurveTo(0, -0.03, 0.006, -0.022); bulb.quadraticCurveTo(0.009, -0.016, 0.0045, -0.008); bulb.closePath();
      const bm = card(bulb, { material: mat, edgeColor: col, depth: 0.005, curveSegments: 6, castShadow: false }); bm.position.z = 0.0005; b.add(bm);
      const gs = glowSprite(col, 0.052); gs.position.set(0, -0.019, 0.006); b.add(gs);
      lotH.left.add(b); garland.push({ g: b, gs, ph: r() * 6.28, sp: 1.3 + r() * 0.6, amp: 0.1 + r() * 0.08 });
    }
  }
  // a run of small warm lights along the rack's top rail
  const minis = [];
  const rackLights = miniLights(strand(rackA + 0.006, 0.133, rackB - 0.006, 0.133, 26, 0.004), pal.rackLights || ['#FFE3A8', '#FFD08A'], { z: 0.02, glow: 0.03, r: 0.0028 });
  lotH.left.add(rackLights.group); minis.push(rackLights);
  // the lot layer's right half: a lit tree in the neighbour's yard (or a low tie: a V-fold needs paper on both pages)
  const litGlows = [];
  if (p.litTree) {
    const T = p.litTree, lt = makeFir({ h: T.h, w: T.h * 0.36, seed: 91, color: C.firAlt }, C); lt.position.x = T.x; mergeStatic(lt); lotH.right.add(lt);
    const tr2 = rng(93), pts = [];
    for (let i = 0; i < 22; i++) { const y = 0.03 + (T.h - 0.05) * (i + tr2() * 0.7) / 22, w = T.h * 0.36 * (1 - (y - 0.016) / (T.h - 0.016)) * 0.8; pts.push([T.x + (tr2() * 2 - 1) * w, y]); }
    const ml = miniLights(pts, pal.garland || ['#E2503E', '#F2C14E', '#5C86C8', '#F4EBD8'], { z: 0.004, glow: 0.034, r: 0.0034 }); lotH.right.add(ml.group); minis.push(ml);
    const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 0.006 : 0.014; (i ? star.lineTo.bind(star) : star.moveTo.bind(star))(T.x + Math.cos(a) * rr, T.h + 0.004 + Math.sin(a) * rr); }
    const starMat = paperMaterial(pal.fairy || '#F6D27A', { noCache: true }); starMat.emissive = new THREE.Color('#FFE6A0');
    const sm = card(star, { material: starMat, depth: 0.004, curveSegments: 1 }); sm.position.z = 0.003; lotH.right.add(sm);
    const sg = glowSprite('#FFE6A0', 0.07); sg.position.set(T.x, T.h + 0.004, 0.008); lotH.right.add(sg); litGlows.push(sg);
    minis.push({ mats: [starMat], sprites: [] });
  } else {
    const tieR = card(polyShape([[0, 0], [0.002, 0], [0.002, 0.004], [0, 0.006]]), { color: C.lawn, depth: 0.002, curveSegments: 1 }); tieR.castShadow = false; lotH.right.add(tieR);
  }
  // a warm pool on the lot ground at night (light, not paper)
  const poolMat = new THREE.MeshBasicMaterial({ map: glowTexture(), color: new THREE.Color(pal.lamp || '#FFD08A'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.85), poolMat); pool.rotation.x = -Math.PI / 2; pool.renderOrder = 2;
  const midX = (sx0 + sx1) / 2;
  pool.position.set((s.x0 + p.lotX0) / 2 + Math.abs(midX) * Math.cos(theta), 0.0015, -Math.abs(midX) * Math.sin(theta));
  parts.push({ obj: new THREE.Group().add(pool), noFit: true, frame: (sp, m) => sp.pageFrame('far', m) });

  // ======== the street layer: kerb strip across both halves; the sign and bucket firs on the left; the car on the right
  const [RL, RR] = p.roadReach;
  roadH.left.add(card(rect(-RL, 0, 0, p.strip), { color: C.kerb, depth: 0.004, curveSegments: 1 }));
  roadH.right.add(card(rect(0, 0, RR, p.strip), { color: C.kerb, depth: 0.004, curveSegments: 1 }));
  // small firs in buckets at the lot's front
  for (const [i, b] of (s.buckets || [{ x: -0.7, h: 0.075 }, { x: -0.64, h: 0.09 }, { x: -0.58, h: 0.07 }, { x: -0.16, h: 0.08 }, { x: -0.1, h: 0.065 }]).entries()) {
    const bf = makeBucketFir({ h: b.h, seed: 60 + i, bucket: i % 2 ? (pal.bucketAlt || '#E9CF8A') : C.bucket, color: i % 2 ? C.firAlt : undefined }, { ...C, bucketRim: i % 2 ? C.bucket : C.bucketRim });
    bf.position.set(b.x, p.strip - 0.004, 0.012); roadH.left.add(bf);
  }
  // the lot sign: a board hanging from an arm on a post; it swings when tapped
  const SX = p.sign.x, SH = p.sign.h, armL = 0.07;
  roadH.left.add(card(rect(SX - 0.006, 0, SX + 0.006, SH), { color: C.wood, edgeColor: C.woodDark, depth: 0.008, curveSegments: 1 }));
  const arm = card(rect(SX - 0.004, SH - 0.012, SX + armL + 0.006, SH - 0.004), { color: C.woodDark, depth: 0.005, curveSegments: 1 }); arm.position.z = 0.002; roadH.left.add(arm);
  const signPivot = new THREE.Group(); signPivot.position.set(SX + armL / 2 + 0.006, SH - 0.012, 0.006);
  const bw = 0.088, bh = 0.05, by0 = -0.016 - bh;
  const sbox = [-bw / 2, by0, bw / 2, by0 + bh];
  const signTex = printTexture(sbox, (g) => {
    g.fillStyle = pal.signBoard || '#F3ECDD'; g.fillRect(sbox[0], sbox[1], bw, bh);
    g.strokeStyle = pal.signInk || '#B8403A'; g.lineWidth = 0.0022; g.strokeRect(sbox[0] + 0.004, sbox[1] + 0.004, bw - 0.008, bh - 0.008);
    // a little fir mark, then the one word
    g.fillStyle = C.fir; g.beginPath(); g.moveTo(-0.03, by0 + 0.012); g.lineTo(-0.018, by0 + 0.04); g.lineTo(-0.006, by0 + 0.012); g.closePath(); g.fill();
    g.save(); g.scale(1, -1); g.fillStyle = pal.signInk || '#B8403A'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 0.0135px Georgia, 'Times New Roman', serif`; g.fillText(s.sign?.text || 'TREES', 0.014, -(by0 + bh / 2));
    g.restore();
  }, 2400, 512);
  const board = card(rect(sbox[0], sbox[1], sbox[2], sbox[3]), { material: paperMaterial('#fff', { map: signTex }), edgeColor: '#F3ECDD', depth: 0.004, uvBox: sbox, curveSegments: 1 });
  board.position.z = 0.002; signPivot.add(board);
  for (const x of [-bw / 2 + 0.01, bw / 2 - 0.01]) { const ch = card(rect(x - 0.0008, -0.017, x + 0.0008, 0), { color: '#4A443E', depth: 0.0015, curveSegments: 1 }); signPivot.add(ch); }
  const signProxy = hitBox(bw + 0.02, bh + 0.03); const sph = new THREE.Group(); sph.position.set(0, by0 + bh / 2, 0); sph.add(signProxy); signPivot.add(sph);
  roadH.left.add(signPivot);
  const signAO = aoStrip(SX - 0.03, SX + 0.03, 0.03, 0.3); signAO.position.z = 0.01; roadH.left.add(signAO);

  // ---- the car in a slit along the right half, on a spacer out on the street
  const car = makeCar(pal, p.sc);
  const off = s.car?.standoff ?? 0.11;
  const slide = new THREE.Group(); slide.add(car.root); slide.position.set(0, 0.004, off);
  const carProxy = hitBox(p.carL * 0.92, p.carH, 0.04); const cph = new THREE.Group(); cph.position.y = p.carH / 2; cph.add(carProxy); slide.add(cph);
  const blob = aoStrip(-0.15 * p.sc, 0.15 * p.sc, 0.035, 0.38); slide.add(blob);
  const slit = new THREE.Mesh(new THREE.PlaneGeometry(p.hi - p.lo + 0.02, 0.0032), new THREE.MeshBasicMaterial({ color: '#2a2418', transparent: true, opacity: 0.16, depthWrite: false }));
  slit.position.set((p.lo + p.hi) / 2, 0.012, 0.0026); slit.renderOrder = 2;
  roadH.right.add(slit, slide);

  // ======== the yard layer between the lot and the street: the shed, netted firs for sale, a price board, a lot lamp;
  //          on the home side a picket fence with lights, broken for the driveway, and a mailbox by it
  const yardH = { left: new THREE.Group(), right: new THREE.Group() };
  const yardFrames = p.yard ? layerFrames(p.yard.x0, theta, gamma) : null;
  let shed = null, lampGlow = null, lampMat = null;
  if (p.yard) {
    const Y = p.yard;
    shed = makeShed(pal, C, Y.shed); yardH.left.add(shed.group); minis.push(shed.lights);
    Y.netted.forEach((n, i) => { const f = makeFir({ h: n.h, w: n.h * 0.2, seed: 70 + i, net: true, color: i % 2 ? C.firAlt : C.fir }, C); f.position.set(n.x, 0, 0.004 + (i % 2) * 0.003); f.rotation.z = (i % 2 ? -1 : 1) * 0.06; yardH.left.add(f); });
    const pb = makePriceBoard(pal, C, Y.board.x); pb.position.z = 0.01; yardH.left.add(pb);
    // the lot lamp: a post with a lantern head over the lot's gate
    const LX = Y.lamp.x, LH = Y.lamp.h;
    yardH.left.add(card(polyShape([[LX - 0.005, 0], [LX + 0.005, 0], [LX + 0.004, LH], [LX - 0.004, LH]]), { color: pal.lampPost || '#2E2B27', depth: 0.006, curveSegments: 1 }));
    // the arm reaches back over the lot (toward -x)
    yardH.left.add(card(polyShape([[LX - 0.03, LH - 0.006], [LX + 0.004, LH - 0.006], [LX + 0.004, LH], [LX - 0.03, LH]]), { color: pal.lampPost || '#2E2B27', depth: 0.005, curveSegments: 1 }));
    lampMat = paperMaterial(pal.lampGlass || '#F6E7BE', { noCache: true }); lampMat.emissive = new THREE.Color('#FFD9A0');
    const head = card(polyShape([[LX - 0.034, LH - 0.03], [LX - 0.018, LH - 0.03], [LX - 0.014, LH - 0.008], [LX - 0.038, LH - 0.008]]), { material: lampMat, edgeColor: '#2E2B27', depth: 0.008, curveSegments: 1 }); head.position.z = 0.002; yardH.left.add(head);
    lampGlow = glowSprite('#FFD9A0', 0.12); lampGlow.position.set(LX - 0.026, LH - 0.02, 0.012); yardH.left.add(lampGlow);
    // the home side: a picket fence with a run of lights along its top, and a mailbox by the driveway
    for (const [a, b] of Y.fence) {
      yardH.right.add(makePicketFence(pal, a, b, Y.fenceH));
      const ml = miniLights(strand(a + 0.004, Y.fenceH - 0.004, b - 0.004, Y.fenceH - 0.004, Math.max(3, Math.round((b - a) / 0.024)), 0.006), pal.garland || ['#E2503E', '#F2C14E', '#4E8F5A', '#5C86C8', '#F4EBD8'], { z: 0.004, glow: 0.03 });
      yardH.right.add(ml.group); minis.push(ml);
    }
    const mb = makeMiniMailbox(pal, C, Y.mailbox.x); mb.position.z = 0.006; yardH.right.add(mb);
    for (const h of [yardH.left, yardH.right]) mergeStatic(h);
    parts.push(halfPart(yardH.left, yardFrames, 'left'), halfPart(yardH.right, yardFrames, 'right'));
    for (const [side, a, b] of [['left', -Y.reach[0], 0], ['right', 0, Y.reach[1]]]) {
      const g = new THREE.Group(); const st = aoStrip(a, b, 0.04, 0.18); st.position.z = -0.006; g.add(st);
      parts.push(halfPart(g, yardFrames, side, { ao: true }));
    }
    // a pool under the lot lamp
    const lp = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.34), poolMat); lp.rotation.x = -Math.PI / 2; lp.renderOrder = 2;
    lp.position.set(Y.x0 + Math.abs(LX - 0.026) * Math.cos(theta) - 0.05, 0.0016, -Math.abs(LX - 0.026) * Math.sin(theta) - 0.04);
    parts.push({ obj: new THREE.Group().add(lp), noFit: true, frame: (sp, m) => sp.pageFrame('far', m) });
  }

  // merge what never moves; keep the movers whole
  const movers = new Set([...firs.map((f) => f.g), fig.group, figBlob, ...garland.map((b) => b.g), signPivot, slide, slit, signAO]);
  for (const h of [lotH.left, lotH.right, roadH.left, roadH.right]) mergeStatic(h, (o) => movers.has(o));
  parts.push(halfPart(lotH.left, lotFrames, 'left'), halfPart(lotH.right, lotFrames, 'right'), halfPart(roadH.left, roadFrames, 'left'), halfPart(roadH.right, roadFrames, 'right'));
  for (const [frames, reach] of [[lotFrames, p.lotReach], [roadFrames, p.roadReach]]) for (const [side, a, b] of [['left', -reach[0], 0], ['right', 0, reach[1]]]) {
    const g = new THREE.Group(); const st = aoStrip(a, b, 0.045, s.footStrength ?? 0.2); st.position.z = -0.006; g.add(st);
    parts.push(halfPart(g, frames, side, { ao: true }));
  }

  // ---- the pull-tab: drive the car home. The tab springs back; the car waits at home a few seconds, then drives back to
  //      the lot by itself, so every pull plays again
  const tab = makePullTab(ctx, { ...s.tab, page: s.tab?.page || 'near', backTime: s.tab?.backTime ?? 0.6, color: s.tab?.color || pal.car || '#C23B30' });
  parts.push(tab.part);

  // ---- state
  const startX = p.lo + 0.17 * p.sc, endX = p.hi - 0.19 * p.sc, run = endX - startX;
  const st = { x: startX, v: 0, dist: 0, ang: 0, angV: 0, bounce: 0, hop: 9, honk: 9, lamps: 0, open: 1, sign: 0, signV: 0, wave: 0, auto: 0, holdUntil: -1 };
  const HOLD_HOME = s.car?.hold ?? 3.5, HOLD_PART = 1.2, BACK = s.car?.backSpeed ?? 0.3;
  const apply = () => { slide.position.x = st.x; };
  apply();
  const light = () => {
    // st.open (pageLight): every light here is out before the cover comes down
    const L = st.lamps * st.open, flash = st.open * (st.honk < 0.6 ? Math.sin(Math.PI * st.honk / 0.6) * (st.honk < 0.3 || st.honk > 0.36 ? 1 : 0.2) : 0);
    car.lights.head.material.opacity = Math.min(1, 0.9 * L + 0.8 * flash); car.lights.beam.material.opacity = 0.3 * L + 0.18 * flash; car.lights.tail.material.opacity = 0.8 * L;
    car.firMat.emissiveIntensity = 1.4 * L;
    for (const [i, g] of car.fairy.entries()) g.material.opacity = L * (0.55 + 0.3 * Math.sin(st.tw * 2.1 + i * 1.9));
    for (const m of glowMats) m.emissiveIntensity = 0.9 * L;
    for (const [i, b] of garland.entries()) b.gs.material.opacity = L * (0.75 + 0.2 * Math.sin(st.tw * 1.4 + i * 2.3));
    poolMat.opacity = 0.45 * L;
    let i = 0;
    for (const ml of minis) { for (const m of ml.mats) m.emissiveIntensity = 1.1 * L; for (const sp of ml.sprites) { sp.material.opacity = L * (0.6 + 0.3 * Math.sin(st.tw * 1.9 + i * 2.1)); i++; } }
    for (const g of litGlows) g.material.opacity = 0.9 * L;
    if (shed) { shed.mat.emissiveIntensity = 1.5 * L; for (const g of shed.glows) g.material.opacity = 0.9 * L; }
    if (lampMat) { lampMat.emissiveIntensity = 1.3 * L; lampGlow.material.opacity = 0.95 * L; }
  };
  st.tw = 0;
  ctx.lamp((k) => { st.lamps = k; light(); });
  light();

  // targets
  const carTargets = [carProxy]; car.root.traverse((m) => { if (m.isMesh) carTargets.push(m); });
  const signTargets = [signProxy]; signPivot.traverse((m) => { if (m.isMesh && m !== signProxy) signTargets.push(m); });
  const firTargets = []; for (const f of firs) f.g.traverse((m) => { if (m.isMesh) firTargets.push(m); });
  const firProxy = hitBox(sx1 - sx0, 0.2, 0.03); const fph = new THREE.Group(); fph.position.set((sx0 + sx1) / 2, 0.1, 0.006); fph.add(firProxy); lotH.left.add(fph); firTargets.push(firProxy);
  const figTargets = []; fig.group.traverse((m) => { if (m.isMesh) figTargets.push(m); });

  const honk = () => {
    if (st.hop < 0.7) return;
    st.hop = 0; st.honk = 0; st.angV += 1.6;
    for (const n of car.needles) { n.t = -n.delay; n.mesh.visible = true; }
  };
  const swing = () => { st.signV += 4.5; };
  const rustle = () => { for (const f of firs) { f.kick = -f.i * 0.07; } };
  const wave = () => { st.wave = 0.001; };

  let tNow = 0;
  const needlesOn = () => car.needles.some((n) => n.mesh.visible);
  return {
    parts, targets: [...carTargets, ...signTargets, ...firTargets, ...figTargets],
    proxies: [{ mesh: cph, size: 0.16 }, { mesh: sph, size: 0.08 }, { mesh: fph, size: 0.1 }, ...tab.proxies],
    drag: tab.drag, nudge: () => tab.nudge(),
    dynamic(sp) { const o = pageLight(sp); if (o !== st.open) { st.open = o; light(); } },
    pokes: [
      { targets: carTargets, run: honk, hover(on) { slide.position.z = off + (on ? 0.003 : 0); } },
      { targets: signTargets, run: swing, hover(on) { signPivot.position.z = 0.006 + (on ? 0.003 : 0); } },
      { targets: firTargets, run: rustle, hover() {} },
      { targets: figTargets, run: wave, hover(on) { fig.group.position.z = 0.034 + (on ? 0.003 : 0); } },
    ],
    actions: { honk, swing, rustle, wave, drive(k = 1) { st.auto = Math.max(st.auto, k); st.holdUntil = tNow + (k > 0.9 ? HOLD_HOME : HOLD_PART); tab.set(k); } },
    tick(t, dt, loops) {
      tNow = t; st.tw = t;
      const h = Math.min(dt, 0.05);
      const busyTab = tab.tick(h);
      // the car follows the tab out; after the tab springs back it holds, then drives back to the lot on its own
      const k = tab.k;
      if (tab.pulling) { st.auto = Math.max(st.auto, k); st.holdUntil = t + (st.auto > 0.9 ? HOLD_HOME : HOLD_PART); }
      else if (st.auto > 0 && t > st.holdUntil) st.auto = Math.max(0, st.auto - h * BACK);
      const pos = Math.max(st.auto, tab.pulling ? k : 0.4 * k);
      const want = startX + pos * run, x0 = st.x;
      st.x += (want - st.x) * Math.min(1, h * 9);
      const v = h > 0 ? (st.x - x0) / h : 0, acc = h > 0 ? (v - st.v) / h : 0; st.v = v;
      st.dist += st.x - x0;
      for (const w of car.wheels) w.rotation.z = -st.dist / car.r;
      // the tree on the roof: a damped spring pushed by the car's starts and stops, plus a gentle bob on its own
      const speed = Math.min(1, Math.abs(v) / 0.4);
      const idle = loops ? 0.018 * Math.sin(t * 1.7) + 0.008 * Math.sin(t * 4.3 + 1) : 0;
      st.angV += (-140 * (st.ang - idle) - 7 * st.angV - Math.max(-6, Math.min(6, acc)) * 2.2) * h;
      st.ang += st.angV * h; st.ang = Math.max(-0.16, Math.min(0.16, st.ang));
      car.pivot.rotation.z = st.ang;
      const bump = speed * 0.004 * Math.abs(Math.sin(st.dist * 55)) + (loops ? 0.0012 * Math.abs(Math.sin(t * 9)) : 0);
      car.pivot.position.y = car.PY + bump;
      car.chassis.position.y = speed * 0.0016 * Math.abs(Math.sin(st.dist * 40 + 1)) + (loops ? 0.0006 * Math.sin(t * 23) : 0);
      // the honk hop
      if (st.hop < 0.7) {
        st.hop = Math.min(0.7, st.hop + dt); const q = st.hop / 0.7, up = q < 0.6 ? Math.sin(Math.PI * q / 0.6) : 0;
        car.root.position.y = 0.018 * up; car.root.rotation.z = 0.05 * up;
        if (st.hop >= 0.7) { car.root.position.y = 0; car.root.rotation.z = 0; }
      }
      if (st.honk < 0.6) st.honk = Math.min(0.6, st.honk + dt);
      // needles fall from the tree to the street and fade
      if (needlesOn()) {
        let any = false;
        for (const n of car.needles) {
          if (!n.mesh.visible) continue;
          n.t += dt; const q = Math.max(0, n.t);
          const y = Math.max(0.006, 0.13 - 0.5 * 0.9 * q * q - 0.05 * q);
          n.mesh.position.set(n.x + n.drift * q + Math.sin(q * 7 + n.spin) * 0.004, y, 0.006); n.mesh.rotation.z = n.spin * q;
          if (n.t > 1.8) n.mesh.visible = false; else any = true;
        }
        car.needleMat.opacity = any ? 0.95 : 0;
      }
      // exhaust puffs
      for (const pf of car.puffs) {
        if (!loops) { pf.mat.opacity = 0; continue; }
        const q = ((t * 0.55 + pf.ph) % 1);
        pf.mesh.position.set(-0.175 - q * 0.05, 0.046 + q * 0.03 + 0.004 * Math.sin(q * 9), 0.0);
        pf.mesh.scale.setScalar(0.5 + q * 1.2); pf.mat.opacity = 0.55 * Math.sin(Math.PI * q) * (1 - 0.3 * q);
      }
      // the garland bulbs swing on their drops; the firs settle after a rustle
      for (const b of garland) b.g.rotation.z = loops ? b.amp * Math.sin(t * b.sp + b.ph) : 0;
      for (const f of firs) {
        if (f.kick > -9) { f.kick += dt; if (f.kick >= 0) { f.v += 2.2; f.kick = -10; } }
        f.v += (-90 * f.a - 5 * f.v) * h; f.a += f.v * h;
        f.g.rotation.z = f.base + f.a + (loops ? 0.006 * Math.sin(t * 0.9 + f.i) : 0);
      }
      // the sign: a pendulum on its two hooks
      st.signV += (-60 * st.sign - 2.2 * st.signV) * h; st.sign += st.signV * h; st.sign = Math.max(-0.5, Math.min(0.5, st.sign));
      signPivot.rotation.z = st.sign + (loops ? 0.03 * Math.sin(t * 1.1) : 0);
      // the figure waves now and then (or when tapped); the pom-pom bobs
      const cyc = t % (s.figure?.every ?? 7);
      let env = loops ? sstep(0, 0.5, cyc) * (1 - sstep(2.6, 3.2, cyc)) : 0;
      if (st.wave > 0) { st.wave += dt; env = Math.max(env, sstep(0, 0.3, st.wave) * (1 - sstep(2.2, 2.8, st.wave))); if (st.wave > 2.8) st.wave = 0; }
      fig.fore.rotation.z = -0.08 + env * 0.32 * Math.sin((st.wave > 0 ? st.wave : cyc) * 6.5);
      pom.rotation.z = loops ? 0.15 * Math.sin(t * 2.4) : 0;
      apply(); light();
      return busyTab || loops || st.auto > 0 || Math.abs(st.x - startX) > 1e-4 || st.hop < 0.7 || needlesOn() || Math.abs(st.signV) > 1e-3 ? 'fast' : (st.lamps > 0.02 ? 'draw' : false);
    },
    mount: { layers: [{ x0: p.lotX0, frames: lotFrames }, ...(p.yard ? [{ x0: p.yard.x0, frames: yardFrames }] : []), { x0: s.x0, frames: roadFrames }], frames: lotFrames, x0: p.lotX0, theta, gamma },
  };
}

// ---------------------------------------------------------------- ground: the street, sawdust on the lot side, lawn on the home side
function sidePrinter(draw) {
  return {
    print(page, book, ground, pal, mask = false) {
      const W = book.width, D = book.depth;
      const box = page === 'near' ? [-W / 2, -D, W / 2, 0] : [-W / 2, 0, W / 2, D];
      return printTexture(box, (g) => {
        if (page === 'near') g.scale(1, -1);
        if (mask) { g.fillStyle = '#000'; g.fillRect(-W / 2, 0, W, D); return; }
        draw(g, { W, D, pal, ground, page });
      }, mask ? 250 : 1000, 2048);
    },
  };
}
export const treeLotSidePrint = sidePrinter((g, { W, D, pal, ground, page }) => {
  const r = rng(page === 'near' ? 41 : 42), kerb = ground.kerb ?? -0.4, slope = 1 / Math.tan((ground.theta ?? 105) * Math.PI / 180);
  const back = ground.back ?? 0.06; // where the lot's sawdust gives way to grass behind the rack
  const lawn = pal.walk || '#9AAB7C';
  g.fillStyle = lawn; g.fillRect(-W / 2, 0, W, D);
  for (let i = 0; i < 50; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,250,235,0.16)' : 'rgba(60,80,40,0.08)'; g.beginPath(); g.ellipse(-W / 2 + r() * W, r() * D, 0.03 + r() * 0.06, 0.02 + r() * 0.04, r() * 3, 0, 7); g.fill(); }
  grassStrokes(g, r, -W / 2, W / 2, 0, D, 500, [pal.grassDark || '#6E8460', pal.grassLight || '#A7B48C'], 0.01, 0.25);
  const kx = (u) => kerb + slope * u;
  if (page === 'far') {
    // the lot: sawdust and dropped needles from the kerb back to just behind the rack, a soft edge into the grass
    const bx = (u) => back + slope * u;
    g.fillStyle = pal.sawdust || '#CDB58E';
    g.beginPath(); g.moveTo(kx(0), 0); g.lineTo(bx(0), 0);
    for (let u = 0; u <= D + 1e-6; u += 0.03) g.lineTo(bx(u) + 0.01 * Math.sin(u * 23), u);
    g.lineTo(kx(D), D); g.closePath(); g.fill();
    for (let i = 0; i < 700; i++) {
      const u = r() * D, x = kx(u) + r() * (bx(u) - kx(u));
      if (r() < 0.55) { g.strokeStyle = r() < 0.5 ? (pal.firDark || '#1F3F2C') : (pal.fir || '#2F5A3F'); g.globalAlpha = 0.45; g.lineWidth = 0.0016; const a = r() * 3.14; g.beginPath(); g.moveTo(x, u); g.lineTo(x + Math.cos(a) * 0.007, u + Math.sin(a) * 0.007); g.stroke(); }
      else { g.fillStyle = r() < 0.5 ? 'rgba(120,90,50,0.25)' : 'rgba(255,245,220,0.35)'; g.globalAlpha = 1; g.fillRect(x, u, 0.005, 0.003); }
    }
    g.globalAlpha = 1;
    // two faint tyre tracks out of the lot
    g.strokeStyle = 'rgba(90,70,45,0.18)'; g.lineWidth = 0.02;
    for (const du of [0.08, 0.2]) { g.beginPath(); g.moveTo(kx(du), du); g.quadraticCurveTo(kx(du) + 0.12, du + 0.02, kx(du) + 0.22, du + 0.1); g.stroke(); }
  } else if (ground.drive) {
    // a driveway on the home side, from the kerb up toward the house
    const [d0, d1] = ground.drive;
    g.fillStyle = pal.path || '#CDBDA2';
    g.beginPath(); g.moveTo(kx(d0), d0); g.lineTo(kx(d1), d1); g.lineTo(ground.driveTo ?? 0.18, d1 - 0.02); g.lineTo(ground.driveTo ?? 0.18, d0 + 0.02); g.closePath(); g.fill();
  }
  // the street at the reader's edge and its kerb, leaning with the street layer's foot
  g.fillStyle = pal.asphalt || '#55524C'; g.beginPath(); g.moveTo(-W / 2, 0); g.lineTo(kx(0), 0); g.lineTo(kx(D), D); g.lineTo(-W / 2, D); g.closePath(); g.fill();
  for (let i = 0; i < 300; i++) { const u = r() * D; g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)'; g.fillRect(-W / 2 + r() * (kx(u) + W / 2), u, 0.004, 0.004); }
  // a dashed centre line
  g.strokeStyle = pal.roadLine || 'rgba(240,226,180,0.55)'; g.lineWidth = 0.006; g.setLineDash([0.05, 0.04]);
  const cl = (u) => (-W / 2 + kx(u)) / 2 - 0.02;
  g.beginPath(); g.moveTo(cl(0), 0); g.lineTo(cl(D), D); g.stroke(); g.setLineDash([]);
  g.fillStyle = pal.kerb || '#CFC6B4'; g.beginPath(); g.moveTo(kx(0) - 0.012, 0); g.lineTo(kx(0) + 0.004, 0); g.lineTo(kx(D) + 0.004, D); g.lineTo(kx(D) - 0.012, D); g.closePath(); g.fill();
});

export const declares6 = { treeLot: treeLotDeclare };
