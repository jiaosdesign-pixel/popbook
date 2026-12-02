// Kit, part 5: a mailbox at the kerb and the mail truck that brings it something.
//   mailbox   one V-fold layer at the street: a low kerb strip across both halves, a round-topped mailbox on a wooden
//             post on one half, a mail truck in a slit along the other. Pull the tab at the reader's edge (or tap the
//             mailbox door): the door drops open and a folded card rises out and opens. Tap the flag: it snaps up or
//             down. Tap the truck: it hops. On its own: the truck drives up to the mailbox, stops, the flag goes up
//             (something came), and it turns and drives off; later the flag comes down. Night: headlight and tail
//             light. The truck is a generic white mail truck with red and blue stripes and an envelope sign: no
//             real carrier's mark.
import * as THREE from 'three';
import { card, polyShape, printTexture, paperMaterial, aoStrip, glowSprite, roundRect } from '../engine/paper.js';
import { sstep, pageLight, popDepth } from '../engine/motion.js';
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
// a round-topped mailbox front: straight sides, a half circle on top
function archShape(cx, y0, w, h) {
  const r = w / 2, s = new THREE.Shape();
  s.moveTo(cx - r, y0); s.lineTo(cx + r, y0); s.lineTo(cx + r, y0 + h - r);
  s.absarc(cx, y0 + h - r, r, 0, Math.PI, false); s.lineTo(cx - r, y0);
  return s;
}

// the front-view plan, shared by declare and build
function plan(s) {
  const [a, b] = s.slot || [-0.86, -0.05];
  const lo = Math.min(a, b), hi = Math.max(a, b), sc = s.truck?.scale ?? 1;
  const box = { x: s.box?.x ?? 0.1, post: s.box?.post ?? 0.13, w: s.box?.w ?? 0.08, h: s.box?.h ?? 0.092, d: s.box?.depth ?? 0.05, k: s.box?.scale ?? 1 };
  const truckL = 0.22 * sc, truckH = 0.13 * sc;
  const flagTop = box.post + box.h * 0.4 + 0.07;
  const cardTop = box.post + 0.075 + 0.07; // the card risen out of the open door
  const top = (Math.max(box.post + box.h, flagTop, cardTop) + 0.01) * box.k;
  const mSide = box.x < 0 ? -1 : 1, tSide = lo < 0 ? -1 : 1;
  const mReach = Math.abs(box.x) + (box.w / 2 + 0.08) * box.k, tReach = Math.max(Math.abs(lo), Math.abs(hi)) + 0.02;
  const reach = [Math.max(0.12, mSide < 0 ? mReach : 0, tSide < 0 ? tReach : 0), Math.max(0.12, mSide > 0 ? mReach : 0, tSide > 0 ? tReach : 0)];
  const height = [Math.max(0.022, mSide < 0 ? top : 0, tSide < 0 ? truckH + 0.03 : 0), Math.max(0.022, mSide > 0 ? top : 0, tSide > 0 ? truckH + 0.03 : 0)];
  return { lo, hi, sc, box, truckL, truckH, reach, height, strip: s.strip ?? 0.02 };
}
function mailboxDeclare(s, book) {
  const { theta, gamma } = vAngles(s, book), p = plan(s), sn = Math.sin(theta);
  const out = { vlayers: [{ name: 'mailbox', x0: s.x0, theta, gamma, reach: p.reach, height: p.height }], slots: [] };
  out.slots.push({ page: p.lo < 0 ? 'far' : 'near', u0: Math.min(Math.abs(p.lo), Math.abs(p.hi)) * sn, u1: Math.max(Math.abs(p.lo), Math.abs(p.hi)) * sn, x0: -0.75, x1: 0.75 });
  const t = s.tab || {};
  out.slots.push({ page: t.page || 'near', u0: (t.u ?? 0.5) - 0.03, u1: (t.u ?? 0.5) + 0.03, x0: -0.87, x1: -0.55 });
  return out;
}

// ---------------------------------------------------------------- the truck: a side view facing +x, origin at its foot, middle
function makeTruck(pal, sc) {
  const C = { body: pal.truck || '#F3F1EA', red: pal.truckRed || '#B8403A', blue: pal.truckBlue || '#2F4E86', glass: pal.truckGlass || '#33404C', tire: pal.tire || '#26231F', hub: pal.hub || '#B9B4AA', bumper: pal.bumper || '#2E2B27', driver: pal.driver || '#5C4A3E' };
  const L = 0.22, H = 0.13, r = 0.021, wy = r + 0.002, cab = 0.06; // cab length at the front
  const x0 = -L / 2, x1 = L / 2;
  // body outline: the tall cargo box behind, the cab with a sloped windscreen and a short hood in front
  const out = [[x0, 0.02], [x1 - 0.004, 0.02], [x1, 0.03], [x1, 0.062], [x1 - 0.012, 0.07], [x1 - cab + 0.02, 0.078], [x1 - cab + 0.004, H - 0.008], [x1 - cab - 0.006, H], [x0 + 0.004, H], [x0, H - 0.004]];
  const box = [x0 - 0.002, 0, x1 + 0.002, H + 0.002];
  const print = (lit) => (g) => {
    if (lit) { g.fillStyle = '#000'; g.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]); return; }
    g.fillStyle = C.body; g.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
    // panel seams and a roof line
    g.strokeStyle = 'rgba(60,55,50,0.18)'; g.lineWidth = 0.0012;
    g.beginPath(); g.moveTo(x1 - cab - 0.006, 0.024); g.lineTo(x1 - cab - 0.006, H - 0.004); g.stroke();
    g.beginPath(); g.moveTo(x0 + 0.004, H - 0.008); g.lineTo(x1 - cab - 0.006, H - 0.008); g.stroke();
    // the stripes: red over blue, the length of the truck
    g.fillStyle = C.red; g.fillRect(x0, 0.056, L - 0.002, 0.007);
    g.fillStyle = C.blue; g.fillRect(x0, 0.047, L - 0.002, 0.006);
    // the cab window with the driver's head and shoulders
    g.fillStyle = C.glass; g.beginPath(); g.moveTo(x1 - cab + 0.001, 0.078); g.lineTo(x1 - cab + 0.017, 0.078); g.lineTo(x1 - cab + 0.003, H - 0.014); g.lineTo(x1 - cab - 0.026, H - 0.014); g.lineTo(x1 - cab - 0.026, 0.078); g.closePath(); g.fill();
    g.fillStyle = C.driver; g.beginPath(); g.ellipse(x1 - cab - 0.01, 0.1, 0.008, 0.0095, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(x1 - cab - 0.012, 0.081, 0.015, 0.008, 0, Math.PI, 0); g.fill();
    g.fillStyle = 'rgba(230,236,245,0.2)'; g.beginPath(); g.moveTo(x1 - cab + 0.006, 0.08); g.lineTo(x1 - cab + 0.012, 0.08); g.lineTo(x1 - cab - 0.004, H - 0.016); g.lineTo(x1 - cab - 0.01, H - 0.016); g.fill();
    // the sliding door's handle
    g.fillStyle = 'rgba(60,55,50,0.45)'; g.fillRect(x1 - cab - 0.024, 0.068, 0.008, 0.003);
    // a plain mail sign: a blue tile with a white envelope (no carrier's mark)
    const sx = x0 + 0.03, sy = 0.074, sw = 0.064, sh = 0.04;
    g.fillStyle = C.blue; g.beginPath(); g.roundRect(sx, sy, sw, sh, 0.004); g.fill();
    g.fillStyle = C.body; g.fillRect(sx + 0.014, sy + 0.009, sw - 0.028, sh - 0.018);
    g.strokeStyle = C.blue; g.lineWidth = 0.0028; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(sx + 0.014, sy + sh - 0.009); g.lineTo(sx + sw / 2, sy + sh / 2 - 0.001); g.lineTo(sx + sw - 0.014, sy + sh - 0.009); g.stroke();
    // lamps: headlight at the nose, tail light at the back
    g.fillStyle = '#F6E7BE'; g.fillRect(x1 - 0.006, 0.05, 0.006, 0.01);
    g.fillStyle = C.red; g.fillRect(x0, 0.03, 0.005, 0.014);
    // wheel arches
    g.fillStyle = 'rgba(40,36,32,0.55)';
    for (const wx of [x0 + 0.045, x1 - 0.04]) { g.beginPath(); g.arc(wx, wy, r + 0.005, 0, Math.PI); g.fill(); }
  };
  const tex = printTexture(box, print(false), 2400, 1024);
  const mat = paperMaterial('#fff', { map: tex });
  const root = new THREE.Group();
  const body = card(polyShape(out), { material: mat, edgeColor: C.body, depth: 0.004, uvBox: box, curveSegments: 1 }); root.add(body);
  // bumpers stand proud of the body
  for (const [a, b] of [[x0 - 0.004, x0 + 0.012], [x1 - 0.012, x1 + 0.005]]) { const bm = card(rect(a, 0.018, b, 0.03), { color: C.bumper, depth: 0.004, curveSegments: 1 }); bm.position.z = 0.002; root.add(bm); }
  // mirror on a stalk by the windscreen
  const mirror = card(roundRect(x1 - cab + 0.012, 0.086, x1 - cab + 0.022, 0.1, 0.003), { color: C.bumper, depth: 0.003, curveSegments: 3 }); mirror.position.z = 0.003; root.add(mirror);
  mergeStatic(root);
  const wheels = [];
  for (const wx of [x0 + 0.045, x1 - 0.04]) {
    const wg = new THREE.Group(); wg.position.set(wx, wy, 0.003);
    wg.add(card(ellipse(0, 0, r, r), { color: C.tire, depth: 0.004, curveSegments: 16 }));
    const hub = card(ellipse(0, 0, r * 0.52, r * 0.52), { color: C.hub, depth: 0.003, curveSegments: 12 }); hub.position.z = 0.002; wg.add(hub);
    for (let i = 0; i < 4; i++) { const n = card(ellipse(Math.cos(i * Math.PI / 2) * r * 0.3, Math.sin(i * Math.PI / 2) * r * 0.3, 0.0022, 0.0022), { color: C.tire, depth: 0.002, curveSegments: 6 }); n.position.z = 0.0035; wg.add(n); }
    root.add(wg); wheels.push(wg);
  }
  // lights: a headlight glow ahead of the nose, a small red glow at the back (night only)
  const head = glowSprite('#FFE2A8', 0.1); head.position.set(x1 + 0.006, 0.055, 0.012); root.add(head);
  const beam = glowSprite('#FFE9BE', 0.16); beam.position.set(x1 + 0.08, 0.04, 0.01); beam.scale.set(0.26, 0.08, 1); root.add(beam);
  const tail = glowSprite('#FF5A40', 0.06); tail.position.set(x0 - 0.004, 0.037, 0.012); root.add(tail);
  // amber marker lamps at the roof corners and a warm light in the cab (the driver reads the next address)
  const markers = [];
  for (const mx of [x0 + 0.006, x1 - cab - 0.01]) {
    const lamp = card(ellipse(mx, H + 0.003, 0.004, 0.003), { color: '#E9A23B', depth: 0.003, curveSegments: 8 }); lamp.position.z = 0.002; root.add(lamp);
    const gl = glowSprite('#FFB54A', 0.035); gl.position.set(mx, H + 0.003, 0.01); root.add(gl); markers.push(gl);
  }
  const cabGlow = glowSprite('#FFD79A', 0.06); cabGlow.position.set(x1 - cab - 0.006, 0.098, 0.006); root.add(cabGlow);
  root.scale.setScalar(sc);
  return { root, wheels, r: r * sc, lights: { head, beam, tail, markers, cabGlow } };
}

export function mailbox(ctx, s) {
  const pal = ctx.palette, { theta, gamma } = vAngles(s, ctx.book), p = plan(s);
  const frames = layerFrames(s.x0, theta, gamma);
  const { lo, hi, sc, box: B, truckL } = p;
  const [L, R] = p.reach;
  const halves = { left: new THREE.Group(), right: new THREE.Group() };
  const kerb = pal.kerb || '#D3CBBB';
  // the kerb strip across both halves (a V-fold needs paper on both pages)
  halves.left.add(card(rect(-L, 0, 0, p.strip), { color: kerb, depth: 0.004, curveSegments: 1 }));
  halves.right.add(card(rect(0, 0, R, p.strip), { color: kerb, depth: 0.004, curveSegments: 1 }));
  const mSide = B.x < 0 ? 'left' : 'right', tSide = lo < 0 ? 'left' : 'right';

  // ---- the mailbox on its post
  const M = { metal: pal.mailbox || '#BCC3C9', inside: pal.mailboxInside || '#2C2E33', flag: pal.flag || '#C8392F', wood: pal.wood || '#9A7550', woodDark: pal.woodDark || '#6E5238' };
  const mb = new THREE.Group(), by = B.post, bx = 0, d = B.d; // built at the post's foot, then placed and scaled
  mb.add(card(rect(bx - 0.008, 0, bx + 0.008, by), { color: M.wood, edgeColor: M.woodDark, depth: 0.012, curveSegments: 1 }));
  const plank = card(rect(bx - B.w / 2 - 0.006, by - 0.01, bx + B.w / 2 + 0.006, by), { color: M.woodDark, depth: d * 0.9, curveSegments: 1 }); mb.add(plank);
  // the body: one deep round-topped card, its ridges printed on the front cap
  const bbox = [bx - B.w / 2, by, bx + B.w / 2, by + B.h];
  const metalPrint = printTexture(bbox, (g) => {
    g.fillStyle = M.metal; g.fillRect(bbox[0], bbox[1], bbox[2] - bbox[0], bbox[3] - bbox[1]);
    g.strokeStyle = 'rgba(40,46,52,0.16)'; g.lineWidth = 0.0012;
    for (let y = by + 0.008; y < by + B.h; y += 0.0065) { g.beginPath(); g.moveTo(bbox[0], y); g.lineTo(bbox[2], y); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(bx - B.w / 2 + 0.006, by, 0.008, B.h);
  }, 1800, 512);
  const body = card(archShape(bx, by, B.w, B.h), { material: paperMaterial('#fff', { map: metalPrint }), edgeColor: M.metal, edgeMix: 0.25, depth: d, uvBox: bbox, curveSegments: 16 });
  mb.add(body);
  // the dark opening behind the door
  const inside = card(archShape(bx, by + 0.004, B.w - 0.01, B.h - 0.008), { color: M.inside, depth: 0.001, curveSegments: 16, castShadow: false }); inside.position.z = d / 2 + 0.0006; mb.add(inside);
  // the folded card that rises out of it: a red cover with a gold ribbon cross, opening on its spine to "For you"
  const cw = 0.046, chh = 0.056, cardG = new THREE.Group(); cardG.position.set(bx - cw / 2, by + 0.01, d / 2 + 0.0016);
  const coverPrint = printTexture([0, 0, cw, chh], (g) => {
    g.fillStyle = pal.cardFace || '#B8403A'; g.fillRect(0, 0, cw, chh);
    g.fillStyle = pal.ribbon || '#E9CF8A'; g.fillRect(cw / 2 - 0.003, 0, 0.006, chh); g.fillRect(0, chh * 0.55 - 0.003, cw, 0.006);
    g.beginPath(); g.ellipse(cw / 2 - 0.006, chh * 0.55 + 0.006, 0.007, 0.004, 0.6, 0, 7); g.ellipse(cw / 2 + 0.006, chh * 0.55 + 0.006, 0.007, 0.004, -0.6, 0, 7); g.fill();
  }, 3000, 512);
  const insidePrint = printTexture([0, 0, cw, chh], (g) => {
    g.fillStyle = pal.cardInside || '#FBF6EC'; g.fillRect(0, 0, cw, chh);
    g.save(); g.scale(1, -1); g.fillStyle = pal.cardInk || '#8E2F2A'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `italic 600 0.0125px Georgia, 'Times New Roman', serif`; g.fillText(s.cardText || 'For you', cw / 2, -chh * 0.5);
    g.restore();
    g.fillStyle = pal.ribbon || '#E9CF8A'; g.fillRect(cw * 0.3, chh * 0.24, cw * 0.4, 0.0016);
  }, 3000, 512);
  const back = card(rect(0, 0, cw, chh), { material: paperMaterial('#fff', { map: insidePrint }), edgeColor: '#FBF6EC', depth: 0.0012, uvBox: [0, 0, cw, chh], curveSegments: 1, castShadow: false });
  const cover = new THREE.Group(); cover.position.z = 0.0013; // hinged on the card's left edge (the spine)
  cover.add(card(rect(0, 0, cw, chh), { material: paperMaterial('#fff', { map: coverPrint }), edgeColor: pal.cardFace || '#B8403A', depth: 0.0012, uvBox: [0, 0, cw, chh], curveSegments: 1, castShadow: false }));
  cardG.add(back, cover); mb.add(cardG);
  // the door: the front of the box, hinged at its foot, dropping toward the reader
  const door = new THREE.Group(); door.position.set(0, by + 0.002, d / 2 + 0.0035);
  const dshape = archShape(bx, -0.002, B.w + 0.002, B.h + 0.002);
  const dbox = [bx - B.w / 2 - 0.001, -0.002, bx + B.w / 2 + 0.001, B.h];
  const doorTex = printTexture(dbox, (g) => {
    g.fillStyle = M.metal; g.fillRect(dbox[0], dbox[1], dbox[2] - dbox[0], dbox[3] - dbox[1]);
    g.strokeStyle = 'rgba(30,34,38,0.28)'; g.lineWidth = 0.0022; g.beginPath();
    const r0 = (B.w - 0.012) / 2; g.moveTo(bx - r0, 0.004); g.lineTo(bx - r0, B.h - 0.006 - r0); g.arc(bx, B.h - 0.006 - r0, r0, Math.PI, 0, true); g.lineTo(bx + r0, 0.004); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(bx - B.w / 2 + 0.008, 0, 0.007, B.h - 0.02);
    g.fillStyle = 'rgba(40,44,48,0.55)'; g.beginPath(); g.roundRect(bx - 0.009, B.h - 0.03, 0.018, 0.008, 0.003); g.fill(); // the latch tab
  }, 1800, 512);
  const doorCard = card(dshape, { material: paperMaterial('#fff', { map: doorTex }), edgeColor: M.metal, edgeMix: 0.25, depth: 0.003, uvBox: dbox, curveSegments: 16 });
  door.add(doorCard); mb.add(door);
  // the flag on an arm, riveted to the box's side: down lies level, up stands tall
  const flag = new THREE.Group(); flag.position.set(bx + B.w / 2 + 0.003, by + B.h * 0.4, 0.004);
  flag.add(card(rect(-0.0028, 0, 0.0028, 0.062), { color: M.flag, depth: 0.003, curveSegments: 1 }));
  const plate = card(rect(0.0, 0.036, 0.026, 0.062), { color: M.flag, depth: 0.003, curveSegments: 1 }); flag.add(plate);
  const rivet = card(ellipse(0, 0, 0.004, 0.004), { color: '#8A9096', depth: 0.002, curveSegments: 8 }); rivet.position.z = 0.002; flag.add(rivet);
  mb.add(flag);
  // a red bow tied on the post (it is the holidays)
  if (s.bow !== false) {
    const bow = new THREE.Group(); bow.position.set(bx, by - 0.026, 0.008);
    const bc = pal.bow || '#B8403A';
    bow.add(card(ellipse(-0.011, 0.002, 0.012, 0.007, 0.35), { color: bc, depth: 0.003, curveSegments: 10 }), card(ellipse(0.011, 0.002, 0.012, 0.007, -0.35), { color: bc, depth: 0.003, curveSegments: 10 }));
    bow.add(card(polyShape([[-0.003, 0], [-0.012, -0.024], [-0.004, -0.02], [0.0, -0.004]]), { color: bc, depth: 0.002, curveSegments: 1 }), card(polyShape([[0.003, 0], [0.012, -0.024], [0.004, -0.02], [0.0, -0.004]]), { color: bc, depth: 0.002, curveSegments: 1 }));
    const knot = card(ellipse(0, 0.002, 0.005, 0.005), { color: pal.bowKnot || '#8E2F2A', depth: 0.004, curveSegments: 8 }); knot.position.z = 0.002; bow.add(knot);
    mergeStatic(bow); mb.add(bow);
  }
  // option lantern (off): a carriage lantern on a short arm off the box's side (away from the flag), and option bulbs
  // (0): a string of warm mini bulbs round the box's rim; both light at night
  const lanternGlows = []; let lanternMat = null;
  if (s.lantern || s.bulbs) lanternMat = new THREE.MeshStandardMaterial({ color: pal.lampGlass || '#F6E7BE', emissive: new THREE.Color(pal.bulbGlow || pal.lamp || '#FFD08A'), emissiveIntensity: 0, roughness: 0.5 });
  const glowCol = pal.bulbGlow || pal.lamp || '#FFD08A';
  if (s.lantern) {
    const side = -1, edge = bx + side * B.w / 2, lx = edge + side * 0.014, ly = by + 0.006, lg = new THREE.Group(); lg.position.set(lx, ly, 0.008);
    const ink = pal.lampPost || '#2E2B27';
    lg.add(card(rect(Math.min(0, edge - lx), 0.026, Math.max(0, edge - lx), 0.029), { color: ink, depth: 0.003, curveSegments: 1 })); // the arm
    lg.add(card(rect(-0.0075, -0.002, 0.0075, 0.001), { color: ink, depth: 0.008, curveSegments: 1 }));
    lg.add(card(polyShape([[-0.009, 0.019], [0.009, 0.019], [0, 0.027]]), { color: ink, depth: 0.008, curveSegments: 1 }));
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.018, 0.007), lanternMat); glass.position.y = 0.01; lg.add(glass);
    for (const sx of [-1, 1]) lg.add(card(rect(sx * 0.0062 - 0.0009, 0, sx * 0.0062 + 0.0009, 0.02), { color: ink, depth: 0.009, curveSegments: 1 }));
    const gl = glowSprite(glowCol, 0.1); gl.position.set(0, 0.01, 0.008); lg.add(gl); lanternGlows.push(gl);
    mb.add(lg);
  }
  if (s.bulbs) { // up one side, over the round top, down the other, just outside the rim
    const rr = B.w / 2 + 0.005, side = B.h - B.w / 2 - 0.006, L = 2 * side + Math.PI * rr, geo = new THREE.SphereGeometry(0.0038, 8, 6);
    for (let i = 0; i < s.bulbs; i++) {
      const d0 = ((i + 0.5) / s.bulbs) * L; let x, y;
      if (d0 < side) { x = bx - rr; y = by + 0.006 + d0; }
      else if (d0 < side + Math.PI * rr) { const a = Math.PI - (d0 - side) / rr; x = bx + Math.cos(a) * rr; y = by + B.h - B.w / 2 + Math.sin(a) * rr; }
      else { x = bx + rr; y = by + B.h - B.w / 2 - (d0 - side - Math.PI * rr); }
      const b = new THREE.Mesh(geo, lanternMat); b.position.set(x, y, d / 2 - 0.004); b.castShadow = false; mb.add(b);
      const gl = glowSprite(glowCol, 0.03); gl.position.set(x, y, d / 2 + 0.002); mb.add(gl); lanternGlows.push(gl);
    }
  }
  // hit boxes: the box and door, and the flag (both fingertip-sized)
  const boxProxy = new THREE.Mesh(new THREE.BoxGeometry(B.w + 0.02, B.h + 0.02, d + 0.02), new THREE.MeshBasicMaterial({ visible: false })); boxProxy.userData.hitProxy = true;
  const bph = new THREE.Group(); bph.position.set(bx - 0.006, by + B.h / 2, 0); bph.add(boxProxy); mb.add(bph);
  const flagProxy = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.03), new THREE.MeshBasicMaterial({ visible: false })); flagProxy.userData.hitProxy = true;
  const fph = new THREE.Group(); fph.position.set(0.012, 0.04, 0); fph.add(flagProxy); flag.add(fph);
  mb.position.set(B.x, 0, 0.012 + d / 2 * B.k); mb.scale.setScalar(B.k);
  halves[mSide].add(noAO(mb));
  // contact shade at the post's foot
  const postAO = aoStrip(B.x - 0.04 * B.k, B.x + 0.04 * B.k, 0.05, 0.3); postAO.position.z = 0.012 + d / 2 * B.k; halves[mSide].add(postAO);

  // ---- the truck in a slit along the other half
  const tk = makeTruck(pal, sc);
  const flip = new THREE.Group(); flip.add(tk.root);
  // the truck runs on a spacer in front of the kerb strip, so it sits out on the street
  const off = s.truck?.standoff ?? 0.05;
  const slide = new THREE.Group(); slide.add(flip); slide.position.set(0, 0.004, off);
  const truckProxy = new THREE.Mesh(new THREE.BoxGeometry(truckL, p.truckH, 0.03), new THREE.MeshBasicMaterial({ visible: false })); truckProxy.userData.hitProxy = true;
  const tph = new THREE.Group(); tph.position.y = p.truckH / 2; tph.add(truckProxy); slide.add(tph);
  const blob = aoStrip(-truckL / 2, truckL / 2, 0.03, 0.35); slide.add(blob);
  const cut = new THREE.Mesh(new THREE.PlaneGeometry(hi - lo + 0.02, 0.0032), new THREE.MeshBasicMaterial({ color: '#2a2418', transparent: true, opacity: 0.16, depthWrite: false }));
  cut.position.set((lo + hi) / 2, 0.012, 0.0026); cut.renderOrder = 2;
  halves[tSide].add(cut, noAO(slide));

  mergeStatic(halves.left, (o) => o === mb || o === slide || o === cut || o === postAO);
  mergeStatic(halves.right, (o) => o === mb || o === slide || o === cut || o === postAO);
  const parts = [halfPart(halves.left, frames, 'left'), halfPart(halves.right, frames, 'right')];
  for (const [side, a, b] of [['left', -L, 0], ['right', 0, R]]) {
    const g = new THREE.Group(); const st = aoStrip(a, b, 0.04, s.footStrength ?? 0.2); st.position.z = -0.006; g.add(st);
    parts.push(halfPart(g, frames, side, { ao: true }));
  }

  // ---- the pull-tab: open the door, the card rises and opens
  // it springs back as soon as it is let go; the moment (the door, the card) plays on its own from there, so the tab is
  // never stuck out and every pull starts it again from the beginning
  const tab = makePullTab(ctx, { ...s.tab, page: s.tab?.page || 'near', color: s.tab?.color || M.flag, backTime: s.tab?.backTime ?? 0.35 });
  parts.push(tab.part);

  // ---- the delivery loop: drive up, stop, flag up, turn, drive off; the flag comes down before the next run
  const P = s.truck?.period ?? 18, far = (tSide === 'left' ? lo : hi) + (tSide === 'left' ? 1 : -1) * (truckL / 2 + 0.01);
  const stop = (tSide === 'left' ? hi - truckL / 2 - 0.01 : lo + truckL / 2 + 0.01);
  const toward = tSide === 'left' ? 1 : -1; // the direction from far to stop
  const st = { x: stop, dir: toward, dist: 0, flag: 1, flagWant: 1, flagV: 0, hop: 9, lamps: 0, lastPhase: -1, tapFlagUntil: -1 };
  const ease = (u) => u * u * (3 - 2 * u);
  const truckAt = (u) => { // u 0..1 through one delivery
    if (u < 0.3) return { x: far + (stop - far) * ease(u / 0.3), dir: toward };
    if (u < 0.48) return { x: stop, dir: toward };
    if (u < 0.5) return { x: stop, dir: -toward };
    if (u < 0.8) return { x: stop + (far - stop) * ease((u - 0.5) / 0.3), dir: -toward };
    return { x: far, dir: -toward };
  };
  const placeTruck = () => { slide.position.x = st.x; flip.rotation.y = st.dir === 1 ? 0 : Math.PI; flip.position.z = st.dir === 1 ? 0 : 0.004; };
  placeTruck();
  let tNow = 0;
  // the moment: idle (follows the tab's hint wiggle), drag (follows the hand), rise, hold (s.hold seconds), fall
  const mo = { mode: 'idle', k: 0, peak: 0, holdUntil: 0, was: false };
  const play = () => { mo.mode = mo.mode === 'hold' ? 'hold' : 'rise'; mo.holdUntil = tNow + (s.hold ?? 3.5); };
  const place = () => {
    const open = sstep(0, 1, mo.k);
    door.rotation.x = open * 1.5;
    const rise = sstep(0.15, 0.85, mo.k), unfold = sstep(0.55, 1, mo.k);
    cardG.position.y = by + 0.01 + 0.075 * rise;
    cardG.rotation.x = -0.12 * rise;
    cover.rotation.y = -2.5 * unfold;
    flag.rotation.z = -Math.PI / 2 * (1 - st.flag);
    lights();
  };
  // night lights, times how far the book is open (pageLight): out under a shut or closing cover
  let lid = 1;
  const lights = () => {
    const Lt = tk.lights, k = st.lamps * lid;
    Lt.head.material.opacity = k; Lt.beam.material.opacity = 0.5 * k; Lt.tail.material.opacity = 0.9 * k; Lt.cabGlow.material.opacity = 0.55 * k;
    for (const m of Lt.markers) m.material.opacity = 0.85 * k;
    for (const gl of lanternGlows) gl.material.opacity = 0.9 * k;
    if (lanternMat) { lanternMat.emissiveIntensity = 2.2 * k; lanternMat.visible = lid > 0.005; }
  };
  ctx.lamp((k) => { st.lamps = k; place(); });
  place();
  const flagTargets = [], boxTargets = [boxProxy], truckTargets = [truckProxy];
  flag.traverse((m) => { if (m.isMesh) flagTargets.push(m); });
  for (const o of [body, door, inside, cardG]) o.traverse((m) => { if (m.isMesh) boxTargets.push(m); });
  tk.root.traverse((m) => { if (m.isMesh) truckTargets.push(m); });
  const toggleFlag = () => { st.flagWant = st.flagWant > 0.5 ? 0 : 1; st.tapFlagUntil = tNow + 6; };
  const openDoor = () => play(); // a tap plays the same moment as a pull
  const honk = () => { if (st.hop > 0.7) st.hop = 0; };
  return {
    parts, targets: [...flagTargets, ...boxTargets, ...truckTargets],
    dynamic(sp) { const l = pageLight(sp); if (l !== lid) { lid = l; lights(); } },
    proxies: [{ mesh: bph, size: 0.1 }, { mesh: fph, size: 0.06 }, { mesh: tph, size: 0.14 }, ...tab.proxies],
    drag: tab.drag, nudge: () => tab.nudge(),
    pokes: [
      { targets: boxTargets, run: openDoor, hover(on) { mb.position.z = 0.012 + d / 2 * B.k + (on ? 0.003 : 0); } },
      { targets: flagTargets, run: toggleFlag, hover() {} },
      { targets: truckTargets, run: honk, hover(on) { slide.position.z = off + (on ? 0.003 : 0); } },
    ],
    actions: { open(k = 1) { if (k >= 1) openDoor(); else { mo.mode = 'idle'; mo.k = k; } place(); }, flag: toggleFlag, honk, state(o) { if (o) Object.assign(o, { mode: mo.mode, k: mo.k, tab: tab.k }); } }, // state: for test scripts
    tick(t, dt, loops) {
      tNow = t; dt = Math.min(dt, 0.05);
      const tabBusy = tab.tick(dt);
      if (tab.pulling) { // a new pull starts the moment again: the card follows the hand from shut
        if (!mo.was) { mo.mode = 'drag'; mo.peak = 0; }
        mo.peak = Math.max(mo.peak, tab.k);
        mo.k += (tab.k - mo.k) * Math.min(1, dt * 10);
      } else if (mo.was) { // let go: a real pull plays the rest of the moment; a nudge of a pull just settles back
        mo.mode = mo.peak > 0.25 ? 'rise' : 'fall'; mo.holdUntil = t + (s.hold ?? 3.5);
      } else if (mo.mode === 'rise') { mo.k = Math.min(1, mo.k + dt / 0.9); if (mo.k >= 1) { mo.mode = 'hold'; mo.holdUntil = t + (s.hold ?? 3.5); } }
      else if (mo.mode === 'hold') { if (t > mo.holdUntil) mo.mode = 'fall'; }
      else if (mo.mode === 'fall') { mo.k = Math.max(0, mo.k - dt / 1.2); if (mo.k <= 0) mo.mode = 'idle'; }
      else mo.k = tab.k; // idle: the engine's hint wiggle peeks the door
      mo.was = tab.pulling;
      const busy = tabBusy || mo.mode !== 'idle';
      const x0 = st.x;
      if (loops) {
        const u = ((t / P) % 1 + 1) % 1, a = truckAt(u);
        st.x = a.x; st.dir = a.dir;
        // the flag follows the delivery unless the reader just set it by hand
        if (t > st.tapFlagUntil) st.flagWant = u >= 0.38 && u < 0.9 ? 1 : 0;
      }
      st.dist += (st.x - x0) * (st.dir === 1 ? 1 : -1);
      for (const w of tk.wheels) w.rotation.z = -st.dist / tk.r;
      // the flag snaps with a little overshoot (a paper arm on a rivet)
      const acc = 90 * (st.flagWant - st.flag) - 11 * st.flagV;
      st.flagV += acc * Math.min(dt, 0.04); st.flag += st.flagV * Math.min(dt, 0.04);
      st.flag = Math.max(-0.12, Math.min(1.12, st.flag));
      if (st.hop < 0.7) { // the hop: up, a squash on landing
        st.hop = Math.min(0.7, st.hop + dt); const q = st.hop / 0.7, up = q < 0.6 ? Math.sin(Math.PI * q / 0.6) : 0;
        tk.root.position.y = 0.02 * up; tk.root.rotation.z = 0.06 * up * (st.dir === 1 ? 1 : 1);
        if (st.hop >= 0.7) { tk.root.position.y = 0; tk.root.rotation.z = 0; }
      }
      placeTruck(); place();
      return busy || st.hop < 0.7 || Math.abs(st.flagWant - st.flag) > 1e-3 || loops ? 'fast' : false;
    },
    mount: { layers: [{ x0: s.x0, frames }], frames, x0: s.x0, theta, gamma },
  };
}

export const declares5 = { mailbox: mailboxDeclare };
