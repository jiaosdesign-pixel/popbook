// Kit, part 6: Christmas Eve at home, Santa stuck in the chimney.
//   santa-house  one V-fold layer: a snowy white house whose big front window is cut away into a shallow box, so the
//                reader sees the roof and the living room at once. On the roof: a brick chimney with Santa's legs
//                kicking out of it, string lights round the roof. In the room: the tree, a brick fireplace with a
//                fire and three stockings, a small table with cookies and milk. Pull the tab at the reader's edge
//                (or tap the legs): the legs sink into the chimney with a puff of snow, Santa drops into the
//                fireplace (soot, the fire ducks) and pops out onto the hearth with his sack; let go and he goes
//                back up. Tap the cookies: one goes (crumbs left); an empty plate refills. On its own: the legs
//                kick, snow falls, the fire flickers. Night: the room glows through the window, the roof lights
//                and the tree twinkle, the fire glows.
import * as THREE from 'three';
import { card, polyShape, printTexture, paperMaterial, aoStrip, glowSprite, glowTexture, roundRect } from '../engine/paper.js';
import { sstep, popDepth, pageLight } from '../engine/motion.js';
import { vAngles } from './panorama.js';
import { mergeStatic, ellipse, capsule, rng } from './filoli.js';
import { makePullTab, splitAtCrease } from './panorama2.js';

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
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
function archPath(x0, x1, y0, y1, P = THREE.Path) { // a round-headed opening
  const r = (x1 - x0) / 2, p = new P();
  p.moveTo(x0, y0); p.lineTo(x1, y0); p.lineTo(x1, y1 - r); p.absarc((x0 + x1) / 2, y1 - r, r, 0, Math.PI, false); p.lineTo(x0, y0);
  return p;
}
// a wavy-bottomed snow cap along a straight top edge from (xa, ya) to (xb, yb)
function snowCap(xa, ya, xb, yb, thick, seed, over = 0.006) {
  const r = rng(seed), n = Math.max(4, Math.round(Math.hypot(xb - xa, yb - ya) / 0.022)), pts = [];
  pts.push([xa - over * 0.5, ya + over]);
  pts.push([xb + over * 0.5, yb + over]);
  for (let i = n; i >= 0; i--) {
    const t = i / n, x = xa + (xb - xa) * t, y = ya + (yb - ya) * t;
    pts.push([x, y - thick * (0.45 + 0.75 * r())]);
  }
  return polyShape(pts);
}

// ---------------------------------------------------------------- the plan (front view), shared by declare and build
function plan(s) {
  const W = s.width ?? 0.5, WH = s.wallH ?? 0.29;
  const win = { x0: -(s.window ?? 0.35), x1: s.window ?? 0.35, y0: 0.04, y1: WH - 0.035 };
  const R = (win.y1 - win.y0) / 0.175; // the room's scale against the first cut (furniture and Santa grow with it)
  const roof = { eave: W + 0.03, y0: WH - 0.008, ridge: s.ridge ?? 0.44, half: s.ridgeHalf ?? 0.33 };
  const ch = { x: s.chimney ?? 0.22, w: 0.045, top: roof.ridge + 0.045 }, legK = s.legs ?? 1.2;
  const legTop = ch.top + 0.004 + 0.075 * legK;
  const height = s.height ?? Math.max(0.55, legTop + 0.01);
  const reach = s.reach ?? 0.6;
  return { R, legK, W, WH, win, roof, ch, D: s.depth ?? 0.065, reach: [reach, reach], height: [height, height] };
}
function santaDeclare(s, book) {
  const { theta, gamma } = vAngles(s, book), p = plan(s), t = s.tab || {};
  return {
    vlayers: [{ name: 'house', x0: s.x0, theta, gamma, reach: p.reach, height: p.height }],
    slots: [{ page: t.page || 'near', u0: (t.u ?? 0.5) - 0.03, u1: (t.u ?? 0.5) + 0.03, x0: -0.87, x1: -0.55 }],
  };
}

// ---------------------------------------------------------------- Santa, front view, feet at the origin, about H tall
function makeSanta(C, H) {
  const g = new THREE.Group(), k = H;
  const P = (pts) => polyShape(pts.map(([x, y]) => [x * k, y * k]));
  const E = (x, y, rx, ry, rot = 0) => ellipse(x * k, y * k, rx * k, ry * k, rot);
  const mat = (color) => (C.mat ? { material: C.mat(color), edgeColor: color } : { color });
  const add = (shape, color, z, depth = 0.002) => { const m = card(shape, { ...mat(color), depth, curveSegments: 14 }); m.position.z = z; g.add(m); return m; };
  // the sack over his shoulder, behind him, a present peeking out
  add(E(0.3, 0.58, 0.21, 0.25, -0.25), C.sack, -0.004, 0.003);
  add(rect(0.2 * k, 0.78 * k, 0.32 * k, 0.88 * k), C.gift, -0.0055, 0.002);
  add(rect(0.25 * k, 0.78 * k, 0.27 * k, 0.88 * k), C.gold, -0.0052, 0.0015);
  add(P([[0.17, 0.74], [0.3, 0.72], [0.26, 0.8], [0.19, 0.8]]), C.sackDark, -0.0035, 0.002);
  // boots and trousers
  add(E(-0.13, 0.055, 0.12, 0.06), C.boot, 0.0005);
  add(E(0.13, 0.055, 0.12, 0.06), C.boot, 0.0005);
  add(rect(-0.17 * k, 0.07 * k, 0.17 * k, 0.22 * k), C.redDark, 0);
  // the coat: red, a fur hem and placket, a black belt with a gold buckle
  add(P([[-0.3, 0.18], [0.3, 0.18], [0.23, 0.64], [-0.23, 0.64]]), C.red, 0.0012);
  add(P([[-0.31, 0.17], [0.31, 0.17], [0.3, 0.26], [-0.3, 0.26]]), C.fur, 0.0025);
  add(rect(-0.045 * k, 0.24 * k, 0.045 * k, 0.6 * k), C.fur, 0.0025);
  add(P([[-0.27, 0.37], [0.27, 0.37], [0.26, 0.45], [-0.26, 0.45]]), C.boot, 0.0033);
  add(rect(-0.06 * k, 0.36 * k, 0.06 * k, 0.46 * k), C.gold, 0.0042, 0.0016);
  add(rect(-0.03 * k, 0.385 * k, 0.03 * k, 0.435 * k), C.boot, 0.0048, 0.0012);
  // arms: his right (our left) waves, his left holds the sack's neck
  const armL = new THREE.Group(); armL.position.set(-0.2 * k, 0.58 * k, 0.003);
  armL.add(card(capsule(0, 0, -0.16 * k, 0.2 * k, 0.11 * k), { ...mat(C.red), depth: 0.002, curveSegments: 8 }));
  armL.add(at(card(ellipse(-0.15 * k, 0.185 * k, 0.065 * k, 0.04 * k, -0.9), { ...mat(C.fur), depth: 0.002, curveSegments: 10 }), 0, 0, 0.001));
  armL.add(at(card(ellipse(-0.2 * k, 0.25 * k, 0.06 * k, 0.065 * k), { ...mat(C.boot), depth: 0.002, curveSegments: 10 }), 0, 0, 0.0005));
  g.add(armL);
  add(capsule(0.2 * k, 0.58 * k, 0.24 * k, 0.76 * k, 0.11 * k), C.red, 0.0035);
  add(E(0.235, 0.74, 0.065, 0.04, 0.3), C.fur, 0.0045);
  add(E(0.24, 0.8, 0.06, 0.06), C.boot, 0.0042);
  // the head: face, cheeks, a big white beard and moustache, the hat with its pompom drooping to one side
  add(E(0, 0.75, 0.12, 0.115), C.skin, 0.004);
  add(P([[-0.17, 0.74], [-0.12, 0.6], [-0.06, 0.52], [0, 0.48], [0.06, 0.52], [0.12, 0.6], [0.17, 0.74], [0.09, 0.7], [0, 0.69], [-0.09, 0.7]]), C.fur, 0.0055);
  add(E(-0.055, 0.69, 0.065, 0.028, 0.25), C.fur, 0.0065);
  add(E(0.055, 0.69, 0.065, 0.028, -0.25), C.fur, 0.0065);
  add(E(0, 0.725, 0.032, 0.03), C.nose, 0.0072, 0.0012);
  add(E(-0.075, 0.735, 0.035, 0.025), C.cheek, 0.0052, 0.001);
  add(E(0.075, 0.735, 0.035, 0.025), C.cheek, 0.0052, 0.001);
  add(E(-0.045, 0.785, 0.016, 0.022), C.boot, 0.0052, 0.001);
  add(E(0.045, 0.785, 0.016, 0.022), C.boot, 0.0052, 0.001);
  add(P([[-0.13, 0.85], [0.13, 0.85], [0.14, 0.93], [0.3, 0.95], [0.32, 0.88], [0.36, 0.9], [0.27, 1.02], [0.05, 1.04], [-0.12, 0.96]]), C.red, 0.0045);
  add(roundRect(-0.165 * k, 0.81 * k, 0.165 * k, 0.88 * k, 0.03 * k), C.fur, 0.006);
  add(E(0.34, 0.86, 0.055, 0.055), C.fur, 0.0055);
  return { group: g, armL };
}

// Santa's legs sticking out of the chimney: the seat of his trousers in the mouth, two legs that kick
function makeLegs(C) {
  const g = new THREE.Group();
  g.add(card(ellipse(0, 0.002, 0.036, 0.024), { color: C.red, depth: 0.012, curveSegments: 16 }));
  const fur = card(ellipse(0, -0.003, 0.043, 0.011), { color: C.fur, depth: 0.016, curveSegments: 14 }); g.add(fur);
  const legs = [];
  for (const sg of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(sg * 0.014, 0.012, 0.002);
    leg.add(card(capsule(0, 0, 0, 0.044, 0.019), { color: C.red, depth: 0.006, curveSegments: 8 }));
    leg.add(at(card(ellipse(0, 0.046, 0.0125, 0.0065), { color: C.fur, depth: 0.007, curveSegments: 10 }), 0, 0, 0.0005));
    const toe = (x) => sg * x;
    const boot = polyShape([[toe(-0.0095), 0.049], [toe(0.0095), 0.049], [toe(0.0095), 0.06], [toe(0.019), 0.061], [toe(0.022), 0.066], [toe(0.02), 0.071], [toe(-0.0095), 0.071]]);
    leg.add(at(card(boot, { color: C.boot, depth: 0.007, curveSegments: 1 }), 0, 0, 0.0003));
    leg.add(at(card(rect(toe(-0.0095), 0.069, toe(0.021), 0.0735), { color: C.sole, depth: 0.0072, curveSegments: 1 }), 0, 0, 0));
    g.add(leg); legs.push(leg);
  }
  return { group: g, legs };
}


// ---------------------------------------------------------------- a reindeer, side view, hooves at the origin, facing d (1 = +x)
// o: { size (shoulder height), d, mat(color) -> material opts, body, belly, antler, hoof, nose, graze }
function makeReindeer(o) {
  const k = o.size, d = o.d ?? 1, X = (x) => x * k * d, Y = (y) => y * k;
  const M = (c) => o.mat(c);
  const g = new THREE.Group(), glow = [], headGlow = [];
  const add = (parent, shape, c, z, depth = 0.003) => { const m = card(shape, { ...M(c), depth, curveSegments: 10 }); m.position.z = z; parent.add(m); return m; };
  for (const [lx, z] of [[-0.3, -0.003], [0.16, -0.003], [-0.22, 0.001], [0.24, 0.001]]) {
    add(g, capsule(X(lx), Y(0.62), X(lx + 0.01), Y(0.04), 0.075 * k), lx > 0 ? o.body : o.belly, z);
    add(g, ellipse(X(lx + 0.012), Y(0.03), 0.045 * k, 0.03 * k), o.hoof, z + 0.001);
    glow.push([X(lx + 0.005), Y(0.3)]);
  }
  add(g, ellipse(0, Y(0.64), 0.37 * k, 0.17 * k), o.body, 0.002, 0.005);
  add(g, ellipse(X(-0.02), Y(0.56), 0.27 * k, 0.07 * k), o.belly, 0.0048, 0.001);
  add(g, ellipse(X(-0.37), Y(0.72), 0.06 * k, 0.04 * k, 0.5 * d), o.belly, 0.004, 0.002);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; glow.push([Math.cos(a) * 0.37 * k, Y(0.64) + Math.sin(a) * 0.17 * k]); }
  const head = new THREE.Group(); head.position.set(X(0.26), Y(0.72), 0.004); g.add(head);
  const hx = (x) => X(x) - X(0.26), hy = (y) => Y(y) - Y(0.72);
  add(head, capsule(hx(0.26), hy(0.72), hx(0.42), hy(0.98), 0.15 * k), o.body, 0);
  add(head, ellipse(hx(0.5), hy(1.01), 0.13 * k, 0.075 * k, -0.35 * d), o.body, 0.0015);
  add(head, ellipse(hx(0.37), hy(1.08), 0.05 * k, 0.022 * k, 0.6 * d), o.belly, 0.0025, 0.0015);
  const noseM = add(head, ellipse(hx(0.61), hy(0.97), 0.035 * k, 0.035 * k), o.nose || o.hoof, 0.003, 0.0015);
  const ant = [[0.42, 1.06, 0.36, 1.36], [0.38, 1.22, 0.24, 1.33], [0.37, 1.3, 0.47, 1.42], [0.47, 1.06, 0.5, 1.34], [0.49, 1.22, 0.6, 1.3]];
  for (const [a, b, c, e] of ant) { add(head, capsule(hx(a), hy(b), hx(c), hy(e), 0.035 * k), o.antler, -0.001, 0.002); headGlow.push([hx(c), hy(e)], [hx((a + c) / 2), hy((b + e) / 2)]); }
  headGlow.push([hx(0.34), hy(0.85)], [hx(0.5), hy(1.01)], [hx(0.6), hy(0.97)]);
  return { group: g, head, nose: noseM, glow, headGlow, graze: o.graze };
}

// ---------------------------------------------------------------- the piece
export function santaHouse(ctx, s) {
  const pal = ctx.palette, { theta, gamma } = vAngles(s, ctx.book), p = plan(s);
  const frames = layerFrames(s.x0, theta, gamma);
  const { W, WH, win, roof, ch, D, R } = p;
  const C = {
    wall: pal.brick || '#F1EEE6', trim: pal.trim || '#FBFAF5', roof: pal.roof || '#A9B0B5', snow: pal.snow || '#FBFCFD', snowShade: pal.snowShade || '#D9E1E8',
    brick: pal.chimney || '#94503A', brickLine: 'rgba(240,225,210,0.45)', door: pal.door || '#8A5634', shutter: pal.shutter || '#2F4560', glass: pal.glass || '#2E3B48',
    room: pal.roomWall || '#E9C99A', roomLine: pal.roomLine || '#D8A86E', floor: pal.floor || '#A8744A', rug: pal.rug || '#9E3A32',
    tree: pal.xmasTree || '#2F6A46', treeDark: pal.xmasTreeDark || '#1F4A33', gold: pal.ribbon || '#E2B84F', red: pal.santa || '#C23B32', redDark: pal.santaDark || '#9E2B25',
    fur: pal.fur || '#FBF7EE', boot: pal.boot || '#1E1A17', sole: '#4A4440', skin: pal.santaSkin || '#EEC6A6', cheek: pal.cheek || '#E79A8C', nose: '#E39C8A',
    sack: pal.sack || '#7A5233', sackDark: pal.sackDark || '#5C3C24', gift: pal.gift || '#3E6A8E', wood: pal.wood || '#A37D56', woodDark: pal.woodDark || '#735A40',
    mantel: pal.mantel || '#F4EEE2', curtain: pal.curtain || '#A3312B', cookie: pal.cookie || '#C88A4C', choc: '#5A3A22', plate: '#FBFAF5', plateRim: '#6F8FB8',
    stockings: [pal.stocking1 || '#C23B32', pal.stocking2 || '#3E6A4D', pal.stocking3 || '#E9E2D2'], wreath: pal.wreath || '#3E6A4D', berry: pal.wreathBerry || '#C8392F',
    bulbs: pal.bulbColors || ['#F2C14E', '#E0533F', '#4F8FD8', '#58B26A', '#E58FB0'],
  };
  const root = new THREE.Group();
  const snowMat = paperMaterial(C.snow, { noCache: true }), iceMat = paperMaterial('#EEF5FA', { noCache: true });
  const SNOW_DAY = new THREE.Color(C.snow), SNOW_NIGHT = new THREE.Color(pal.snowNight || '#8E9DB4'), ICE_DAY = new THREE.Color('#EEF5FA');
  const snow = (o = {}) => ({ material: snowMat, edgeColor: C.snow, ...o });
  const roomMats = []; // paper inside the room: it glows warm at night
  const roomCard = (shape, color, o = {}) => {
    const m = o.map ? paperMaterial('#fff', { map: o.map, noCache: true }) : paperMaterial(color, { noCache: true });
    m.emissive = new THREE.Color(o.map ? '#ffe2b8' : color); if (o.map) m.emissiveMap = o.map; roomMats.push(m);
    return card(shape, { material: m, edgeColor: color, depth: o.depth ?? 0.003, uvBox: o.uvBox, curveSegments: o.seg ?? 12, castShadow: o.cast ?? true });
  };

  // ---- the front wall: white clapboard, the big window cut out, a door with a wreath, a small window with shutters
  const wb = [-W, 0, W, WH];
  const dr = { x0: -W + 0.04, x1: -W + 0.11, h: 0.165 }, sw = { x0: W - 0.1, x1: W - 0.045, y0: 0.085, y1: 0.185 };
  const wallPrint = (lit) => (g) => {
    if (lit) {
      g.fillStyle = '#000'; g.fillRect(wb[0], wb[1], wb[2] - wb[0], wb[3] - wb[1]);
      g.fillStyle = '#ffd59a'; g.fillRect(sw.x0 + 0.004, sw.y0 + 0.004, sw.x1 - sw.x0 - 0.008, sw.y1 - sw.y0 - 0.008);
      g.beginPath(); g.arc((dr.x0 + dr.x1) / 2, dr.h - 0.012, 0.02, 0, Math.PI); g.fill();
      g.fillStyle = '#000'; g.fillRect((sw.x0 + sw.x1) / 2 - 0.002, sw.y0, 0.004, sw.y1 - sw.y0); g.fillRect(sw.x0, (sw.y0 + sw.y1) / 2 - 0.002, sw.x1 - sw.x0, 0.004);
      return;
    }
    g.fillStyle = C.wall; g.fillRect(wb[0], wb[1], wb[2] - wb[0], wb[3] - wb[1]);
    g.strokeStyle = 'rgba(80,90,100,0.13)'; g.lineWidth = 0.0011;
    for (let y = 0.012; y < WH; y += 0.0125) { g.beginPath(); g.moveTo(-W, y); g.lineTo(W, y); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(-W, WH - 0.012, 2 * W, 0.012);
    g.fillStyle = C.trim; g.fillRect(-W, 0, 0.012, WH); g.fillRect(W - 0.012, 0, 0.012, WH);
    // the door, its fanlight, a knob
    g.fillStyle = C.trim; g.fillRect(dr.x0 - 0.007, 0, dr.x1 - dr.x0 + 0.014, dr.h + 0.01);
    g.fillStyle = C.door; g.fillRect(dr.x0, 0, dr.x1 - dr.x0, dr.h - 0.03);
    g.strokeStyle = 'rgba(40,20,10,0.35)'; g.lineWidth = 0.0016;
    for (const [a, b, c, d] of [[0.012, 0.012, 0.03, 0.055], [0.04, 0.012, 0.058, 0.055], [0.012, 0.07, 0.03, 0.125], [0.04, 0.07, 0.058, 0.125]]) g.strokeRect(dr.x0 + a, b, c - a, d - b);
    g.fillStyle = C.glass; g.fillRect(dr.x0, dr.h - 0.03, dr.x1 - dr.x0, 0.03);
    g.fillStyle = '#E2B84F'; g.beginPath(); g.arc(dr.x1 - 0.011, 0.075, 0.003, 0, 7); g.fill();
    // the small window with shutters
    g.fillStyle = C.shutter; g.fillRect(sw.x0 - 0.02, sw.y0, 0.016, sw.y1 - sw.y0); g.fillRect(sw.x1 + 0.004, sw.y0, 0.016, sw.y1 - sw.y0);
    g.fillStyle = C.trim; g.fillRect(sw.x0 - 0.004, sw.y0 - 0.008, sw.x1 - sw.x0 + 0.008, sw.y1 - sw.y0 + 0.012);
    g.fillStyle = C.glass; g.fillRect(sw.x0 + 0.004, sw.y0 + 0.004, sw.x1 - sw.x0 - 0.008, sw.y1 - sw.y0 - 0.008);
    g.fillStyle = C.trim; g.fillRect((sw.x0 + sw.x1) / 2 - 0.002, sw.y0, 0.004, sw.y1 - sw.y0); g.fillRect(sw.x0, (sw.y0 + sw.y1) / 2 - 0.002, sw.x1 - sw.x0, 0.004);
    // the big window's trim, printed round the cut
    g.fillStyle = C.trim; g.fillRect(win.x0 - 0.014, win.y0 - 0.014, win.x1 - win.x0 + 0.028, win.y1 - win.y0 + 0.03);
  };
  const wallTex = printTexture(wb, wallPrint(false), 2400, 2048), wallEm = printTexture(wb, wallPrint(true), 600, 1024);
  const wallMat = paperMaterial('#fff', { map: wallTex, emissiveMap: wallEm, emissive: '#ffc98a' });
  const wallShape = new THREE.Shape(); wallShape.moveTo(-W, 0); wallShape.lineTo(W, 0); wallShape.lineTo(W, WH); wallShape.lineTo(-W, WH); wallShape.closePath();
  wallShape.holes.push((() => { const h = new THREE.Path(); h.moveTo(win.x0, win.y0); h.lineTo(win.x1, win.y0); h.lineTo(win.x1, win.y1); h.lineTo(win.x0, win.y1); h.closePath(); return h; })());
  root.add(card(wallShape, { material: wallMat, edgeColor: C.wall, depth: 0.005, uvBox: wb, curveSegments: 1 }));
  // window sill (proud) with snow on it, the middle bar on the crease, curtains tied back inside
  root.add(at(card(rect(win.x0 - 0.022, win.y0 - 0.016, win.x1 + 0.022, win.y0 - 0.002), { color: C.trim, depth: 0.012, curveSegments: 1 }), 0, 0, 0.004));
  root.add(at(card(snowCap(win.x0 - 0.024, win.y0 + 0.001, win.x1 + 0.024, win.y0 + 0.001, 0.008, 31, 0.002), { ...snow(), depth: 0.012, curveSegments: 1 }), 0, 0, 0.0055));
  root.add(at(card(rect(-0.005, win.y0, 0.005, win.y1), { color: C.trim, depth: 0.006, curveSegments: 1 }), 0, 0, 0.001));
  root.add(at(card(rect(win.x0, win.y1 - 0.02, win.x1, win.y1 - 0.012), { color: C.trim, depth: 0.004, curveSegments: 1 }), 0, 0, 0.001));
  for (const sg of [-1, 1]) {
    const xe = sg < 0 ? win.x0 : win.x1, xi = xe - sg * 0.04;
    const cur = polyShape([[xe, win.y1], [xi, win.y1], [xe - sg * 0.022, (win.y0 + win.y1) / 2 + 0.01], [xe - sg * 0.03, win.y0 + 0.002], [xe, win.y0 + 0.002]]);
    root.add(at(roomCard(cur, C.curtain, { depth: 0.002, cast: false }), 0, 0, -0.006));
    root.add(at(card(ellipse(xe - sg * 0.022, (win.y0 + win.y1) / 2 + 0.006, 0.006, 0.004), { color: C.gold, depth: 0.003, curveSegments: 8 }), 0, 0, -0.004));
  }
  // a garland over the window, its bulbs lit at night
  const garland = new THREE.Group(); const gl = [];
  {
    const r = rng(41), pts = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40, x = win.x0 - 0.01 + (win.x1 - win.x0 + 0.02) * t, swag = Math.abs(Math.sin(t * Math.PI * 4)); pts.push([x, win.y1 + 0.012 - 0.014 * swag]); }
    for (let i = 0; i < pts.length - 1; i++) {
      const [x, y] = pts[i]; garland.add(at(card(ellipse(x, y, 0.009 + r() * 0.003, 0.0065 + r() * 0.002, r() * 3), { color: r() < 0.5 ? C.wreath : C.treeDark, depth: 0.004, curveSegments: 6 }), 0, 0, 0.005 + r() * 0.002));
      if (i % 3 === 1) gl.push({ x, y: y - 0.006, z: 0.009, c: C.bulbs[(i / 3 | 0) % C.bulbs.length] });
    }
  }
  root.add(garland);
  // the door's wreath
  { const wx = (dr.x0 + dr.x1) / 2, wy = 0.098; const wr = new THREE.Group(); const r = rng(5);
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; wr.add(at(card(ellipse(wx + Math.cos(a) * 0.016, wy + Math.sin(a) * 0.016, 0.008, 0.006, a), { color: i % 2 ? C.wreath : C.treeDark, depth: 0.004, curveSegments: 6 }), 0, 0, 0.004 + r() * 0.001)); }
    wr.add(at(card(ellipse(wx - 0.005, wy - 0.016, 0.006, 0.004, 0.4), { color: C.berry, depth: 0.003, curveSegments: 8 }), 0, 0, 0.007), at(card(ellipse(wx + 0.005, wy - 0.016, 0.006, 0.004, -0.4), { color: C.berry, depth: 0.003, curveSegments: 8 }), 0, 0, 0.007));
    root.add(wr); }
  // snow banked along the foot of the house
  root.add(at(card(snowCap(-W - 0.03, 0.026, W + 0.03, 0.026, 0.022, 17, 0), { ...snow(), depth: 0.006, curveSegments: 1 }), 0, 0, 0.012));
  root.add(at(card(rect(-W - 0.04, 0, W + 0.04, 0.012), { color: C.snowShade, depth: 0.006, curveSegments: 1 }), 0, 0, 0.016));

  // ---- the roof: grey shingles under snow, a snow cap on the ridge, icicles at the eave
  const rb = [-roof.eave, roof.y0, roof.eave, roof.ridge + 0.004];
  const roofPts = [[-roof.eave, roof.y0], [roof.eave, roof.y0], [roof.half, roof.ridge], [-roof.half, roof.ridge]];
  const roofTex = printTexture(rb, (g) => {
    g.fillStyle = C.roof; g.fillRect(rb[0], rb[1], rb[2] - rb[0], rb[3] - rb[1]);
    g.strokeStyle = 'rgba(60,66,72,0.25)'; g.lineWidth = 0.0012;
    let row = 0;
    for (let y = roof.y0 + 0.012; y < roof.ridge; y += 0.0115, row++) {
      g.beginPath(); g.moveTo(rb[0], y); g.lineTo(rb[2], y); g.stroke();
      for (let x = rb[0] + (row % 2) * 0.011; x < rb[2]; x += 0.022) { g.beginPath(); g.moveTo(x, y - 0.0115); g.lineTo(x, y); g.stroke(); }
    }
    // the snow lying on the upper roof, a soft wavy lower edge
    const r = rng(23); g.fillStyle = C.snow; g.beginPath(); g.moveTo(rb[0], roof.ridge + 0.01);
    for (let x = rb[0]; x <= rb[2] + 0.02; x += 0.03) g.lineTo(x, roof.ridge - 0.075 - r() * 0.03);
    g.lineTo(rb[2], roof.ridge + 0.01); g.closePath(); g.fill();
    g.fillStyle = 'rgba(160,175,190,0.25)';
    for (let i = 0; i < 18; i++) { g.beginPath(); g.ellipse(rb[0] + r() * (rb[2] - rb[0]), roof.ridge - 0.02 - r() * 0.06, 0.03, 0.004, 0, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(rb[0] + r() * (rb[2] - rb[0]), roof.y0 + 0.01 + r() * 0.07, 0.012 + r() * 0.012, 0.0035, 0, 0, 7); g.fill(); }
  }, 2400, 2048);
  const roofMat = paperMaterial('#fff', { map: roofTex, noCache: true }), ROOF_NIGHT = new THREE.Color(pal.roofNight || '#93A3BB');
  root.add(at(card(polyShape(roofPts), { material: roofMat, edgeColor: C.roof, depth: 0.005, uvBox: rb, curveSegments: 1 }), 0, 0, 0.003));
  root.add(at(card(snowCap(-roof.half - 0.02, roof.ridge + 0.004, roof.half + 0.02, roof.ridge + 0.004, 0.016, 7, 0.006), { ...snow(), depth: 0.008, curveSegments: 1 }), 0, 0, 0.005));
  for (const sg of [-1, 1]) root.add(at(card(snowCap(sg * (roof.half + 0.01), roof.ridge + 0.004, sg * (roof.eave - 0.03), roof.y0 + 0.02, 0.012, 11 + sg, 0.004), { ...snow(), depth: 0.007, curveSegments: 1 }), 0, 0, 0.0055));
  { const r = rng(3), pts = [[-roof.eave + 0.01, roof.y0 + 0.002], [roof.eave - 0.01, roof.y0 + 0.002]];
    for (let x = roof.eave - 0.02; x > -roof.eave + 0.01; x -= 0.016) { const l = 0.006 + r() * (r() < 0.25 ? 0.022 : 0.008); pts.push([x + 0.004, roof.y0 - 0.002], [x, roof.y0 - 0.002 - l], [x - 0.004, roof.y0 - 0.002]); }
    root.add(at(card(polyShape(pts), { material: iceMat, edgeColor: '#EEF5FA', depth: 0.003, curveSegments: 1, castShadow: false }), 0, 0, 0.008)); }

  // ---- the chimney: a brick box standing through the roof, a cap with snow on its corners
  const cb = [ch.x - ch.w, roof.ridge - 0.11, ch.x + ch.w, ch.top];
  const brickTex = printTexture(cb, (g) => {
    g.fillStyle = C.brick; g.fillRect(cb[0], cb[1], cb[2] - cb[0], cb[3] - cb[1]);
    g.strokeStyle = C.brickLine; g.lineWidth = 0.0014; let row = 0;
    for (let y = cb[1]; y < cb[3]; y += 0.009, row++) { g.beginPath(); g.moveTo(cb[0], y); g.lineTo(cb[2], y); g.stroke(); for (let x = cb[0] + (row % 2) * 0.01; x < cb[2]; x += 0.02) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 0.009); g.stroke(); } }
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(cb[2] - 0.012, cb[1], 0.012, cb[3] - cb[1]);
  }, 2400, 1024);
  const chim = card(rect(cb[0], cb[1], cb[2], cb[3]), { material: paperMaterial('#fff', { map: brickTex }), edgeColor: C.brick, edgeMix: 0.2, depth: 0.026, uvBox: cb, curveSegments: 1 });
  chim.position.z = 0.015; root.add(chim);
  root.add(at(card(rect(ch.x - ch.w - 0.007, ch.top - 0.01, ch.x + ch.w + 0.007, ch.top + 0.004), { color: '#7E4330', depth: 0.032, curveSegments: 1 }), 0, 0, 0.015));
  for (const sg of [-1, 1]) root.add(at(card(ellipse(ch.x + sg * (ch.w - 0.003), ch.top + 0.004, 0.014, 0.006), { ...snow(), depth: 0.034, curveSegments: 10 }), 0, 0, 0.015));

  // ---- the room behind the window, a shallow box: back wall, floor, side walls (built per half below)
  const zb = -D;
  // the tree on the left, gifts under it
  const tree = new THREE.Group(), tx = s.tree ?? -0.235, tH = win.y1 - win.y0 - 0.022, tW = 0.115 * R;
  const tb = [tx - tW / 2, win.y0, tx + tW / 2, win.y0 + tH];
  const treeLights = [];
  {
    const tiers = 4, pts = [];
    for (let i = 0; i < tiers; i++) {
      const y0 = win.y0 + 0.02 + i * (tH - 0.03) / tiers * 0.95, y1 = y0 + (tH - 0.03) / tiers * 1.35, w = tW / 2 * (1 - i / tiers * 0.78);
      pts.push({ y0, y1, w });
    }
    const treeTex = printTexture(tb, (g) => {
      g.fillStyle = C.treeDark; g.fillRect(tb[0], tb[1], tb[2] - tb[0], tb[3] - tb[1]);
      for (const t of pts) {
        const grd = g.createLinearGradient(tx - t.w, 0, tx + t.w, 0); grd.addColorStop(0, C.tree); grd.addColorStop(1, C.treeDark);
        g.fillStyle = grd; g.beginPath(); g.moveTo(tx - t.w, t.y0); for (let k = 0; k <= 6; k++) g.lineTo(tx - t.w + (2 * t.w) * k / 6, t.y0 - 0.004 * (k % 2)); g.lineTo(tx, t.y1); g.closePath(); g.fill();
      }
      // a gold garland in swags
      g.strokeStyle = C.gold; g.lineWidth = 0.0018;
      for (const t of pts) { g.beginPath(); g.moveTo(tx - t.w * 0.85, t.y0 + 0.012); g.quadraticCurveTo(tx, t.y0 + 0.002, tx + t.w * 0.85, t.y0 + 0.02); g.stroke(); }
    }, 3000, 1024);
    const trunk = roomCard(rect(tx - 0.008 * R, win.y0, tx + 0.008 * R, win.y0 + 0.024 * R), C.woodDark, { depth: 0.004 }); tree.add(trunk);
    const tshape = new THREE.Shape(); tshape.moveTo(tx - pts[0].w, pts[0].y0);
    for (const t of pts) { tshape.lineTo(tx - t.w, t.y0); tshape.lineTo(tx - t.w * 0.35, t.y1 - (t.y1 - t.y0) * 0.35); }
    tshape.lineTo(tx, pts[pts.length - 1].y1);
    for (let i = pts.length - 1; i >= 0; i--) { const t = pts[i]; tshape.lineTo(tx + t.w * 0.35, t.y1 - (t.y1 - t.y0) * 0.35); tshape.lineTo(tx + t.w, t.y0); }
    tshape.closePath();
    tree.add(at(roomCard(tshape, C.tree, { map: treeTex, uvBox: tb, depth: 0.004, seg: 1 }), 0, 0, 0.003));
    // ornaments: a few coloured balls (lit bulbs at night) and the star
    const r = rng(9);
    for (const t of pts) for (let k = 0; k < 4; k++) {
      const yy = t.y0 + 0.006 * R + r() * (t.y1 - t.y0) * 0.5, wl = t.w * (1 - (yy - t.y0) / (t.y1 - t.y0)) * 0.8, xx = tx + (r() * 2 - 1) * wl;
      const col = C.bulbs[(treeLights.length) % C.bulbs.length];
      tree.add(at(card(ellipse(xx, yy, 0.0042 * R, 0.0042 * R), { color: col, depth: 0.003, curveSegments: 8 }), 0, 0, 0.0055));
      treeLights.push({ x: xx, y: yy, z: 0.008, c: col });
    }
    const top = pts[pts.length - 1].y1, star = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = (i % 2 ? 0.0055 : 0.013) * R; const px = tx + Math.cos(a) * rr, py = top + 0.004 + Math.sin(a) * rr; i ? star.lineTo(px, py) : star.moveTo(px, py); }
    tree.add(at(card(star, { color: C.gold, depth: 0.003, curveSegments: 1 }), 0, 0, 0.006));
    treeLights.push({ x: tx, y: top + 0.004, z: 0.009, c: '#FFE6A0', big: true });
    // presents
    for (const [gx, w, h, col] of [[tx - 0.04 * R, 0.03 * R, 0.022 * R, C.red], [tx + 0.03 * R, 0.026 * R, 0.028 * R, C.gift], [tx + 0.004 * R, 0.022 * R, 0.016 * R, C.gold]]) {
      const pg = new THREE.Group();
      pg.add(roomCard(rect(gx - w / 2, win.y0, gx + w / 2, win.y0 + h), col, { depth: 0.006 }));
      pg.add(at(card(rect(gx - 0.002, win.y0, gx + 0.002, win.y0 + h), { color: col === C.gold ? C.red : C.gold, depth: 0.0062, curveSegments: 1 }), 0, 0, 0.0004));
      pg.position.z = 0.012; tree.add(pg);
    }
  }
  tree.position.z = zb + 0.012; root.add(tree);

  // the fireplace on the right, under the chimney: a brick breast with an arched firebox, a mantel, three stockings
  const fx = ch.x, fb = { x0: fx - 0.034 * R, x1: fx + 0.034 * R, y0: win.y0 + 0.004, y1: win.y0 + 0.068 * R }, mY = win.y0 + 0.1 * R;
  const breastBox = [fx - 0.075 * R, win.y0, fx + 0.075 * R, win.y1 + 0.01];
  const breastTex = printTexture(breastBox, (g) => {
    g.fillStyle = pal.hearthBrick || '#B0583F'; g.fillRect(breastBox[0], breastBox[1], breastBox[2] - breastBox[0], breastBox[3] - breastBox[1]);
    g.strokeStyle = 'rgba(245,225,200,0.45)'; g.lineWidth = 0.0012; let row = 0;
    for (let y = breastBox[1]; y < breastBox[3]; y += 0.008, row++) { g.beginPath(); g.moveTo(breastBox[0], y); g.lineTo(breastBox[2], y); g.stroke(); for (let x = breastBox[0] + (row % 2) * 0.009; x < breastBox[2]; x += 0.018) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 0.008); g.stroke(); } }
    g.fillStyle = 'rgba(30,15,10,0.35)'; g.beginPath(); g.ellipse(fx, fb.y1 + 0.004, 0.03 * R, 0.01 * R, 0, 0, 7); g.fill(); // soot over the opening
  }, 3000, 1024);
  const breastShape = rect(breastBox[0], breastBox[1], breastBox[2], breastBox[3]); breastShape.holes.push(archPath(fb.x0, fb.x1, fb.y0, fb.y1));
  const fire = new THREE.Group();
  {
    fire.add(at(roomCard(archPath(fb.x0 - 0.002, fb.x1 + 0.002, win.y0, fb.y1 + 0.002, THREE.Shape), '#1C1512', { depth: 0.002, cast: false }), 0, 0, zb + 0.003));
    fire.add(at(card(capsule(fx - 0.022 * R, win.y0 + 0.008 * R, fx + 0.02 * R, win.y0 + 0.012 * R, 0.009 * R), { color: C.woodDark, depth: 0.003, curveSegments: 6 }), 0, 0, zb + 0.0072));
    fire.add(at(card(capsule(fx - 0.016 * R, win.y0 + 0.013 * R, fx + 0.024 * R, win.y0 + 0.008 * R, 0.008 * R), { color: C.wood, depth: 0.003, curveSegments: 6 }), 0, 0, zb + 0.0078));
  }
  // embers on the logs: they show when the flames die (Santa's boots in the grate), glowing and breathing
  const emberMat = paperMaterial('#C2402A', { noCache: true }); emberMat.emissive = new THREE.Color('#FF5A26');
  const embers = new THREE.Group();
  { const r = rng(17); for (let i = 0; i < 7; i++) embers.add(at(card(ellipse(fx + (r() * 2 - 1) * 0.022 * R, win.y0 + (0.009 + r() * 0.006) * R, (0.004 + r() * 0.003) * R, (0.0025 + r() * 0.0015) * R, r() * 3), { material: emberMat, edgeColor: '#C2402A', depth: 0.0015, curveSegments: 6, castShadow: false }), 0, 0, zb + 0.0085)); }
  fire.add(embers);
  const emberGlow = glowSprite('#FF4A1E', 0.09 * R); emberGlow.position.set(fx, win.y0 + 0.012 * R, zb + 0.02); fire.add(emberGlow);
  // a little smoke curling out of the dead fire
  const smoke = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.MeshStandardMaterial({ color: '#8C857E', roughness: 1, transparent: true, opacity: 0, depthWrite: false });
    const b = new THREE.Mesh(new THREE.CircleGeometry(0.009 * R, 14), m); b.userData.noAO = true; fire.add(b); smoke.push({ b, m, ph: i / 4 });
  }
  const flames = [];
  for (let [dx, h, w, col, z] of [[-0.012, 0.034, 0.011, '#E8742E', 0.0052], [0.01, 0.03, 0.01, '#E8742E', 0.0054], [0, 0.046, 0.014, '#F08A2C', 0.0056], [-0.002, 0.03, 0.008, '#FFD45E', 0.006], [0.006, 0.02, 0.006, '#FFE79A', 0.0064]]) {
    const F = R * 1.3; dx *= R; h *= F; w *= F;
    const fs = new THREE.Shape(); fs.moveTo(-w, 0); fs.quadraticCurveTo(-w * 1.1, h * 0.45, 0, h); fs.quadraticCurveTo(w * 1.1, h * 0.45, w, 0); fs.closePath();
    const m = paperMaterial(col, { noCache: true }); m.emissive = new THREE.Color(col); m.emissiveIntensity = 0.55;
    const fl = card(fs, { material: m, edgeColor: col, depth: 0.0015, curveSegments: 8, castShadow: false });
    const fg = new THREE.Group(); fg.position.set(fx + dx, win.y0 + 0.012 * R, zb + z); fg.add(fl); fire.add(fg); flames.push({ g: fg, m, ph: flames.length * 1.7 });
  }
  const fireGlow = glowSprite('#FF7426', 0.26 * R); fireGlow.position.set(fx, win.y0 + 0.035 * R, zb + 0.03); fire.add(fireGlow);
  // the fire's warm spill on the hearth and the floor in front of it
  const hearthGlow = glowSprite('#FF8A3A', 1); hearthGlow.scale.set(0.34 * R, 0.07 * R, 1); hearthGlow.position.set(fx - 0.02, win.y0 + 0.006, zb + 0.05); fire.add(hearthGlow);
  root.add(fire);
  root.add(at(roomCard(breastShape, '#B0583F', { map: breastTex, uvBox: breastBox, depth: 0.004, seg: 12 }), 0, 0, zb + 0.013));
  root.add(at(roomCard(rect(fx - 0.085 * R, mY, fx + 0.085 * R, mY + 0.009 * R), C.mantel, { depth: 0.014 }), 0, 0, zb + 0.02));
  root.add(at(roomCard(rect(fx - 0.06 * R, win.y0, fx + 0.06 * R, win.y0 + 0.004), '#9C9189', { depth: 0.03 }), 0, 0, zb + 0.026));
  const stockings = [];
  [-0.056 * R, 0, 0.056 * R].forEach((dx, i) => {
    const sx = fx + dx, col = C.stockings[i], sg = new THREE.Group(); sg.position.set(sx, mY, zb + 0.029); sg.scale.setScalar(0.8 * R);
    const sh = polyShape([[-0.009, 0], [0.007, 0], [0.007, -0.026], [0.016, -0.032], [0.016, -0.04], [0.002, -0.041], [-0.009, -0.032]]);
    sg.add(roomCard(sh, col, { depth: 0.003, seg: 1 }));
    sg.add(at(roomCard(rect(-0.011, -0.008, 0.009, 0.001), C.fur, { depth: 0.0034 }), 0, 0, 0.0004));
    root.add(sg); stockings.push(sg);
  });

  // the small table by the window: a plate of cookies and a glass of milk
  const tbx = s.table ?? -0.085, tbY = win.y0 + 0.05, tz = -0.017;
  const tsc = (s.tableScale ?? 1.4) * R, table = new THREE.Group(); table.scale.setScalar(tsc); table.position.set(tbx * (1 - tsc), win.y0 * (1 - tsc), tz);
  table.add(roomCard(rect(tbx - 0.004, win.y0, tbx + 0.004, tbY), C.woodDark, { depth: 0.004 }));
  table.add(roomCard(ellipse(tbx, win.y0 + 0.002, 0.016, 0.004), C.woodDark, { depth: 0.004 }));
  table.add(at(roomCard(roundRect(tbx - 0.036, tbY - 0.005, tbx + 0.036, tbY + 0.001, 0.002), C.wood, { depth: 0.004 }), 0, 0, 0.001));
  const plY = tbY + 0.002;
  table.add(at(roomCard(ellipse(tbx - 0.006, plY + 0.002, 0.024, 0.0045), C.plate, { depth: 0.002 }), 0, 0, 0.0028));
  table.add(at(card(ellipse(tbx - 0.006, plY + 0.0005, 0.024, 0.0018), { color: C.plateRim, depth: 0.0021, curveSegments: 12 }), 0, 0, 0.0032));
  const cookieTex = printTexture([-0.01, -0.01, 0.01, 0.01], (g) => {
    g.fillStyle = C.cookie; g.fillRect(-0.01, -0.01, 0.02, 0.02);
    g.fillStyle = 'rgba(255,220,170,0.35)'; g.beginPath(); g.arc(-0.002, 0.003, 0.006, 0, 7); g.fill();
    g.fillStyle = C.choc; for (const [a, b] of [[-0.004, 0.003], [0.003, 0.004], [0.001, -0.003], [-0.004, -0.004], [0.005, -0.001]]) { g.beginPath(); g.arc(a, b, 0.0013, 0, 7); g.fill(); }
  }, 6000, 256);
  const cookieMat = paperMaterial('#fff', { map: cookieTex, noCache: true }); cookieMat.emissive = new THREE.Color('#ffe2b8'); cookieMat.emissiveMap = cookieTex; roomMats.push(cookieMat);
  const cookies = [], crumbs = new THREE.Group();
  [[-0.019, 0.0065, 0.004], [0.006, 0.0068, 0.0042], [-0.0065, 0.0105, 0.0047]].forEach(([dx, dy, dz], i) => {
    const c = card(ellipse(0, 0, 0.0088, 0.0088), { material: cookieMat, edgeColor: C.cookie, depth: 0.0024, uvBox: [-0.01, -0.01, 0.01, 0.01], curveSegments: 14 });
    const cg = new THREE.Group(); cg.position.set(tbx + dx, plY + dy, dz); cg.add(c); table.add(cg); cookies.push({ g: cg, here: 1, want: 1, mesh: c });
  });
  { const r = rng(13); for (let i = 0; i < 9; i++) crumbs.add(at(card(ellipse(tbx - 0.018 + r() * 0.026, plY + 0.0035 + r() * 0.002, 0.0013 + r() * 0.0009, 0.001), { color: C.cookie, depth: 0.001, curveSegments: 5, castShadow: false }), 0, 0, 0.0036)); }
  crumbs.visible = false; table.add(crumbs);
  // the milk: a tall glass, its level drops as the cookies go
  const gx0 = tbx + 0.022, gx1 = tbx + 0.034, gy = tbY + 0.001;
  table.add(at(card(rect(gx0, gy, gx1, gy + 0.028), { color: '#DCE6EC', depth: 0.003, curveSegments: 1 }), 0, 0, 0.002));
  const milk = new THREE.Group(); milk.position.set(0, gy + 0.001, 0.0034);
  milk.add(roomCard(rect(gx0 + 0.0012, 0, gx1 - 0.0012, 0.024), '#FBFBF6', { depth: 0.0012, cast: false }));
  table.add(milk);
  const cookieProxy = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.07, 0.04), new THREE.MeshBasicMaterial({ visible: false })); cookieProxy.userData.hitProxy = true;
  const cph = new THREE.Group(); cph.position.set(tbx, tbY, 0.01); cph.add(cookieProxy); table.add(cph);
  root.add(table);

  // Santa in the room: he waits up the flue (hidden behind the breast), drops into the firebox and pops out
  const H = s.santaH ?? 0.118 * R;
  const santaMats = new Map();
  C.mat = (color) => { if (!santaMats.has(color)) { const m = paperMaterial(color, { noCache: true }); m.emissive = new THREE.Color(color); roomMats.push(m); santaMats.set(color, m); } return santaMats.get(color); };
  const santa = makeSanta(C, H);
  const sIn = { x: fx, y: fb.y1 + 0.004, z: zb + 0.0085 }, sFire = { x: fx, y: win.y0 + 0.002 }, sOut = { x: s.santaX ?? fx - 0.1 * R, y: win.y0 + 0.002, z: zb + 0.036 };
  // placed at its start (wholly right of the crease) before the split, so it stays one moving piece
  const santaG = new THREE.Group(); santaG.add(santa.group); santaG.position.set(sIn.x, sIn.y, sIn.z); root.add(santaG);
  mergeStatic(santa.group, (o) => o === santa.armL);
  // soot puff in the room and a snow puff at the chimney top
  const puff = (color, n, rr, seed) => {
    const g = new THREE.Group(), r = rng(seed), mats = [];
    for (let i = 0; i < n; i++) {
      const m = new THREE.MeshStandardMaterial({ color, roughness: 1, transparent: true, opacity: 0, depthWrite: false });
      const a = (i / n) * Math.PI * 2, d = rr * (0.4 + r() * 0.6);
      const b = new THREE.Mesh(new THREE.CircleGeometry(rr * (0.35 + r() * 0.3), 14), m); b.position.set(Math.cos(a) * d, Math.abs(Math.sin(a)) * d * 0.9, i * 0.0006);
      g.add(b); mats.push(m);
    }
    return { g, mats, t: 9 };
  };
  const soot = puff('#5E5650', 7, 0.026, 3); soot.g.position.set(fx, win.y0 + 0.03, zb + 0.04); root.add(soot.g);
  const snowPuff = puff('#FFFFFF', 7, 0.03, 4); snowPuff.g.position.set(ch.x, ch.top + 0.01, 0.035); root.add(snowPuff.g);

  // the legs in the chimney
  const legs = makeLegs(C); legs.group.scale.setScalar(p.legK ?? 1.2); const legsG = new THREE.Group(); legsG.position.set(ch.x, ch.top + 0.004, 0.015); legsG.add(legs.group); root.add(legsG);
  const legProxy = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.04), new THREE.MeshBasicMaterial({ visible: false })); legProxy.userData.hitProxy = true;
  const lph = new THREE.Group(); lph.position.set(ch.x, ch.top + 0.035, 0.02); lph.add(legProxy); root.add(lph);


  // the sleigh parked on the ridge (Santa came by sleigh), two reindeer in harness ahead of it; the lead one's nose glows
  const roofTeam = new THREE.Group(), rudolf = [];
  {
    const sy = roof.ridge + 0.012, sx = s.sleighX ?? -0.09, rz = 0.012, team = s.team ?? 1.4;
    const sl = polyShape([[sx - 0.05, sy + 0.012], [sx + 0.03, sy + 0.012], [sx + 0.05, sy + 0.03], [sx + 0.056, sy + 0.05], [sx + 0.04, sy + 0.046], [sx + 0.024, sy + 0.03], [sx - 0.03, sy + 0.03], [sx - 0.046, sy + 0.05], [sx - 0.058, sy + 0.04]]);
    roofTeam.add(at(card(sl, { color: C.red, depth: 0.012, curveSegments: 1 }), 0, 0, rz));
    roofTeam.add(at(card(rect(sx - 0.048, sy + 0.025, sx + 0.026, sy + 0.029), { color: C.gold, depth: 0.0125, curveSegments: 1 }), 0, 0, rz + 0.0003));
    roofTeam.add(at(card(capsule(sx - 0.058, sy + 0.004, sx + 0.05, sy + 0.004, 0.004), { color: C.gold, depth: 0.006, curveSegments: 6 }), 0, 0, rz + 0.004));
    roofTeam.add(at(card(capsule(sx + 0.05, sy + 0.004, sx + 0.058, sy + 0.016, 0.004), { color: C.gold, depth: 0.006, curveSegments: 6 }), 0, 0, rz + 0.004));
    for (const x of [-0.03, 0.03]) roofTeam.add(at(card(rect(sx + x - 0.002, sy + 0.004, sx + x + 0.002, sy + 0.013), { color: C.gold, depth: 0.006, curveSegments: 1 }), 0, 0, rz + 0.004));
    roofTeam.add(at(card(ellipse(sx - 0.012, sy + 0.04, 0.026, 0.02), { color: C.sack, depth: 0.008, curveSegments: 12 }), 0, 0, rz - 0.003));
    const rMat = (c) => ({ color: c });
    const deer = [];
    for (const [x, lead] of [[sx - 0.1, false], [sx - 0.17, true]]) {
      const r = makeReindeer({ size: 0.042, d: -1, mat: rMat, body: pal.reindeer || '#8A6244', belly: pal.reindeerLight || '#D8BC98', antler: pal.antler || '#E3D2B4', hoof: '#2B231D', nose: lead ? '#D8302A' : '#2B231D' });
      r.group.position.set(x, roof.ridge + 0.014, rz); roofTeam.add(r.group); deer.push(r);
      if (lead) { const ng = glowSprite('#FF3A2A', 0.016); ng.position.set(x - 0.61 * 0.042, roof.ridge + 0.014 + 0.97 * 0.042, rz + 0.01); roofTeam.add(ng); rudolf.push(ng); }
    }
    // the harness: a red strap from the sleigh's nose to the lead's collar
    roofTeam.add(at(card(capsule(sx - 0.056, sy + 0.022, sx - 0.17 + 0.012, roof.ridge + 0.014 + 0.032, 0.0022), { color: C.red, depth: 0.002, curveSegments: 4, castShadow: false }), 0, 0, rz + 0.007));
    roofTeam.scale.setScalar(team); roofTeam.position.set(sx * (1 - team), roof.ridge * (1 - team), 0);
    root.add(roofTeam); roofTeam.userData.deer = deer;
  }
  // lights round the roof: eave, hips and ridge; bulbs (lit at night) and their glows
  const roofLights = [];
  {
    const runs = [[[-roof.eave + 0.012, roof.y0 + 0.004], [roof.eave - 0.012, roof.y0 + 0.004], 30],
      [[-roof.eave + 0.02, roof.y0 + 0.01], [-roof.half - 0.004, roof.ridge - 0.004], 10],
      [[roof.eave - 0.02, roof.y0 + 0.01], [roof.half + 0.004, roof.ridge - 0.004], 10],
      [[-roof.half + 0.01, roof.ridge - 0.008], [roof.half - 0.01, roof.ridge - 0.008], 20]];
    const wire = new THREE.Group();
    for (const [[ax, ay], [bx, by], n] of runs) {
      const pts = [];
      for (let i = 0; i <= n; i++) { const t = i / n; pts.push([ax + (bx - ax) * t, ay + (by - ay) * t]); }
      for (let i = 0; i < n; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], mx = (x0 + x1) / 2, my = (y0 + y1) / 2 - 0.004;
        wire.add(card(capsule(x0, y0, mx, my, 0.0012), { color: pal.wire || '#3B342E', depth: 0.001, curveSegments: 3, castShadow: false }));
        wire.add(card(capsule(mx, my, x1, y1, 0.0012), { color: pal.wire || '#3B342E', depth: 0.001, curveSegments: 3, castShadow: false }));
        roofLights.push({ x: mx, y: my - 0.002, z: 0.0105, c: pal.bulbGlow || '#FFD08A' });
      }
    }
    wire.position.z = 0.0095; root.add(wire);
  }
  // bulbs as cards, one material per colour, lit at night
  const bulbMats = new Map();
  const bulbMat = (c) => { if (!bulbMats.has(c)) { const m = paperMaterial(c === (pal.bulbGlow || '#FFD08A') ? (pal.bulb || '#F3E3BF') : c, { noCache: true }); m.emissive = new THREE.Color(c); bulbMats.set(c, m); } return bulbMats.get(c); };
  const bulbs = new THREE.Group();
  for (const b of [...roofLights, ...gl]) bulbs.add(at(card(ellipse(b.x, b.y, 0.0032, 0.0042), { material: bulbMat(b.c), edgeColor: b.c, depth: 0.0022, curveSegments: 6, castShadow: false }), 0, 0, b.z));
  root.add(bulbs);
  for (const b of treeLights) tree.add(at(card(ellipse(b.x, b.y, 0.0022, 0.0022), { material: bulbMat(b.big ? '#FFE6A0' : b.c), depth: 0.001, curveSegments: 6, castShadow: false }), 0, 0, b.z - 0.001));

  // room light: a warm glow inside, and light spilling onto the snow under the window
  const roomGlow = [];
  for (const [x, y, z, sx, sy, c] of [[-0.17, 0.13, zb + 0.03, 0.38, 0.26, '#FFC879'], [0.17, 0.13, zb + 0.03, 0.38, 0.26, '#FFC879'], [-0.17, 0.02, 0.07, 0.38, 0.1, '#FFC27A'], [0.17, 0.02, 0.07, 0.38, 0.1, '#FFC27A']]) {
    const g = glowSprite(c, 1); g.scale.set(sx, sy, 1); g.position.set(x, y, z); root.add(g); roomGlow.push(g);
  }

  // snow falling in front of the house (paper flakes on fine threads, as it were)
  const flakes = [];
  const flakeMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 1, emissive: new THREE.Color('#DDE6F0'), emissiveIntensity: 0.05 });
  const flakeGeo = new THREE.CircleGeometry(1, 8);
  const flakeTop = Math.min(p.height[0], p.height[1]) - 0.02;
  {
    const r = rng(s.seed ?? 21), N = s.flakes ?? 70;
    for (let i = 0; i < N; i++) {
      const m = new THREE.Mesh(flakeGeo, flakeMat); const sz = 0.0032 + r() * 0.0032; m.scale.set(sz, sz, 1);
      const side = i % 2 ? 1 : -1, bx = side * (0.02 + r() * (p.reach[0] - 0.06));
      m.position.set(bx, r() * flakeTop, 0.03 + r() * 0.06); m.castShadow = false; m.receiveShadow = false; m.userData.noAO = true;
      flakes.push({ m, bx, side, sp: 0.018 + r() * 0.016, ph: r() * 7, sw: 0.004 + r() * 0.006 });
    }
  }
  const flakeG = { left: new THREE.Group(), right: new THREE.Group() };
  for (const f of flakes) flakeG[f.side < 0 ? 'left' : 'right'].add(f.m);

  // ---- split the front-view house at the crease into its two halves
  const halves = splitAtCrease(root);
  // the room's back wall, floor and side walls, per half; the back wall and floor run a little past the crease so the
  // two halves of the box meet in a corner behind it
  const roomBox = [win.x0 - 0.01, win.y0 - 0.004, win.x1 + 0.01, win.y1 + 0.02];
  const roomTex = printTexture(roomBox, (g) => {
    g.fillStyle = C.room; g.fillRect(roomBox[0], roomBox[1], roomBox[2] - roomBox[0], roomBox[3] - roomBox[1]);
    g.strokeStyle = C.roomLine; g.lineWidth = 0.0016;
    for (let x = roomBox[0]; x < roomBox[2]; x += 0.014) { g.beginPath(); g.moveTo(x, win.y0 + 0.045); g.lineTo(x, roomBox[3]); g.stroke(); }
    g.fillStyle = C.roomLine; const r = rng(2);
    for (let x = roomBox[0] + 0.007; x < roomBox[2]; x += 0.028) for (let y = win.y0 + 0.06; y < roomBox[3]; y += 0.03) { g.beginPath(); g.arc(x + (Math.round(y * 100) % 2) * 0.014, y, 0.0022, 0, 7); g.fill(); }
    g.fillStyle = pal.wainscot || '#C9925E'; g.fillRect(roomBox[0], roomBox[1], roomBox[2] - roomBox[0], win.y0 + 0.042 - roomBox[1]);
    g.fillStyle = C.trim; g.fillRect(roomBox[0], win.y0 + 0.04, roomBox[2] - roomBox[0], 0.004);
    // two framed pictures on the wall
    for (const [px, py] of [[-0.06, win.y0 + 0.11], [0.06, win.y0 + 0.115]]) { g.fillStyle = C.woodDark; g.fillRect(px - 0.016, py - 0.012, 0.032, 0.026); g.fillStyle = '#E9DCC0'; g.fillRect(px - 0.012, py - 0.008, 0.024, 0.018); g.fillStyle = '#7F9A7A'; g.beginPath(); g.moveTo(px - 0.012, py - 0.008); g.lineTo(px - 0.002, py + 0.004); g.lineTo(px + 0.006, py - 0.002); g.lineTo(px + 0.012, py + 0.003); g.lineTo(px + 0.012, py - 0.008); g.fill(); }
    void r;
  }, 2400, 2048);
  const floorBox = [win.x0 - 0.01, 0, win.x1 + 0.01, D];
  const floorTex = printTexture(floorBox, (g) => {
    g.fillStyle = C.floor; g.fillRect(floorBox[0], 0, floorBox[2] - floorBox[0], D);
    g.strokeStyle = 'rgba(60,35,20,0.35)'; g.lineWidth = 0.0012;
    for (let y = 0.007; y < D; y += 0.007) { g.beginPath(); g.moveTo(floorBox[0], y); g.lineTo(floorBox[2], y); g.stroke(); }
    g.fillStyle = C.rug; g.beginPath(); g.ellipse(-0.04, D * 0.5, 0.11, D * 0.36, 0, 0, 7); g.fill();
    g.strokeStyle = C.gold; g.lineWidth = 0.002; g.beginPath(); g.ellipse(-0.04, D * 0.5, 0.095, D * 0.27, 0, 0, 7); g.stroke();
  }, 2400, 1024);
  const backMat = paperMaterial('#fff', { map: roomTex, noCache: true }); backMat.emissive = new THREE.Color('#ffe2b8'); backMat.emissiveMap = roomTex; roomMats.push(backMat);
  const floorMat = paperMaterial('#fff', { map: floorTex, noCache: true }); floorMat.emissive = new THREE.Color('#ffe2b8'); floorMat.emissiveMap = floorTex; roomMats.push(floorMat);
  const sideMat = paperMaterial(C.room, { noCache: true }); sideMat.emissive = new THREE.Color(C.room); roomMats.push(sideMat);
  const over = s.overlap ?? 0.03;
  for (const [side, sg] of [['left', -1], ['right', 1]]) {
    const xa = sg < 0 ? roomBox[0] : -over, xb = sg < 0 ? over : roomBox[2];
    const back = card(rect(xa, roomBox[1], xb, roomBox[3]), { material: backMat, edgeColor: C.room, depth: 0.003, uvBox: roomBox, curveSegments: 1 });
    back.position.z = zb - 0.0015 - (sg > 0 ? 0.0006 : 0); halves[side].add(back);
    const fl = card(rect(sg < 0 ? floorBox[0] : -over, 0, sg < 0 ? over : floorBox[2], D), { material: floorMat, edgeColor: C.floor, depth: 0.003, uvBox: floorBox, curveSegments: 1 });
    fl.geometry.rotateX(-Math.PI / 2); fl.position.set(0, win.y0 - 0.0015 + (sg > 0 ? 0.0006 : 0), 0); halves[side].add(fl);
    const xs = sg < 0 ? win.x0 : win.x1;
    const sw = card(sg < 0 ? rect(0, win.y0, D, win.y1 + 0.02) : rect(-D, win.y0, 0, win.y1 + 0.02), { material: sideMat, edgeColor: C.room, depth: 0.003, curveSegments: 1 });
    sw.geometry.rotateY(sg < 0 ? Math.PI / 2 : -Math.PI / 2); sw.position.x = xs - sg * 0.0015; halves[side].add(sw);
    // a ceiling, so nothing shows above the room through the top of the box
    const ce = card(rect(sg < 0 ? floorBox[0] : -over, 0, sg < 0 ? over : floorBox[2], D), { material: sideMat, depth: 0.003, curveSegments: 1 });
    ce.geometry.rotateX(-Math.PI / 2); ce.position.set(0, win.y1 + 0.02, 0); halves[side].add(ce);
    halves[side].add(flakeG[side]);
  }
  const moving = new Set([...roofTeam.userData.deer.map((r) => r.head), legsG, santaG, fire, ...stockings, table, garland, tree, soot.g, snowPuff.g, bulbs, lph, ...flames.map((f) => f.g)]);
  const isMoving = (o) => { for (let a = o; a; a = a.parent) if (moving.has(a) || a === flakeG.left || a === flakeG.right) return true; return false; };
  for (const h of [halves.left, halves.right]) mergeStatic(h, isMoving);
  const parts = [halfPart(noAO(halves.left), frames, 'left'), halfPart(halves.right, frames, 'right')];
  noAO(halves.right);
  for (const [side, a, b] of [['left', -p.reach[0], 0], ['right', 0, p.reach[1]]]) {
    const g = new THREE.Group(); const st = aoStrip(Math.max(a, -W - 0.04), Math.min(b, W + 0.04), 0.05, s.footStrength ?? 0.22); st.position.z = -0.008; g.add(st);
    parts.push(halfPart(g, frames, side, { ao: true }));
  }
  // glows for the bulbs: one Points cloud per half
  const glowSets = [];
  for (const [list, host, size] of [[roofLights, null, 0.028], [gl, null, 0.03], [treeLights, tree, 0.03]]) {
    for (const sg of [-1, 1]) {
      const sel = list.filter((b) => (sg < 0 ? b.x < 0 : b.x >= 0)); if (!sel.length) continue;
      const pos = new Float32Array(sel.length * 3), col = new Float32Array(sel.length * 3), base = sel.map((b) => new THREE.Color(b.c));
      sel.forEach((b, i) => { pos.set([b.x, b.y, b.z + (host ? 0.002 : 0.004)], i * 3); });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTexture(), size: size / Math.tan(15 * Math.PI / 180), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true }));
      pts.frustumCulled = false; pts.userData.glow = true;
      // tree glows ride with the tree (inside the box); roof and garland glows sit on the half itself
      if (host) { const hh = new THREE.Group(); hh.position.copy(host.position); hh.add(pts); (sg < 0 ? halves.left : halves.right).add(hh); }
      else (sg < 0 ? halves.left : halves.right).add(pts);
      glowSets.push({ pts, col, base, n: sel.length, seed: glowSets.length * 3.1, big: sel.map((b) => !!b.big) });
    }
  }

  // ---- the pull-tab
  const tab = makePullTab(ctx, { ...s.tab, page: s.tab?.page || 'near', color: s.tab?.color || C.red, backTime: s.tab?.backTime ?? 0.6, onBegin: () => { st.auto = 0; st.holdUntil = -1; } });
  parts.push(tab.part);

  // ---- state and pose
  const st = { lamps: 0, open: 1, auto: 0, holdUntil: -1, t: 0, kPrev: 0, ate: false, fireK: 1, kick: 0, frantic: 0 }; // open: pageLight, the glows go out as the book closes
  const K = () => Math.max(tab.k, st.auto);
  const legBase = 0.32;
  const place = () => {
    const k = K();
    const down = sstep(0.04, 0.34, k);
    legsG.position.y = ch.top + 0.004 - 0.125 * down;
    const amp = (0.22 + 0.25 * st.frantic) * (1 - down);
    const spread = legBase * (1 - down) - 0.12 * down;
    legs.legs[0].rotation.z = spread + amp * Math.sin(st.kick * 1.0);
    legs.legs[1].rotation.z = -spread - amp * Math.sin(st.kick * 1.0 + 2.2);
    legs.group.rotation.z = 0.06 * (1 - down) * Math.sin(st.kick * 0.5);
    // Santa in the room
    const drop = sstep(0.36, 0.56, k), out = sstep(0.6, 0.88, k);
    const bob = k > 0.97 ? Math.abs(Math.sin(st.t * 4.2)) * 0.004 : 0;
    santaG.position.set(sIn.x + (sOut.x - sIn.x) * out, sIn.y + (sFire.y - sIn.y) * drop + 0.03 * R * Math.sin(Math.PI * out) + bob, sIn.z + (sOut.z - sIn.z) * out);
    santaG.visible = drop > 0.001;
    santa.armL.rotation.z = k > 0.9 ? 0.25 * Math.sin(st.t * 7) : 0;
    // the fire ducks while he is in it
    st.fireK = 1 - sstep(0.46, 0.56, k);
    fireGlow.material.opacity = (0.15 + 0.6 * st.lamps) * st.fireK * st.open; hearthGlow.material.opacity = (0.08 + 0.75 * st.lamps) * st.fireK * st.open;
    for (const f of flames) f.m.emissiveIntensity = 0.55 + 0.75 * st.lamps;
    for (const m of roomMats) m.emissiveIntensity = 0.16 + 0.46 * st.lamps;
    for (const m of bulbMats.values()) m.emissiveIntensity = 1.5 * st.lamps;
    flakeMat.emissiveIntensity = 0.05 + 0.25 * st.lamps;
    roofMat.color.setRGB(1, 1, 1).lerp(ROOF_NIGHT, st.lamps);
    for (const ng of rudolf) ng.material.opacity = 0.75 * st.lamps * st.open * (0.8 + 0.2 * Math.sin(st.t * 3));
    roofTeam.userData.deer.forEach((r, i) => { r.head.rotation.z = 0.12 * Math.max(0, Math.sin(st.t * 0.9 + i * 2.4)) ** 3; });
    snowMat.color.copy(SNOW_DAY).lerp(SNOW_NIGHT, st.lamps); iceMat.color.copy(ICE_DAY).lerp(SNOW_NIGHT, st.lamps);
    roomGlow[0].material.opacity = roomGlow[1].material.opacity = 0.38 * st.lamps * st.open;
    roomGlow[2].material.opacity = roomGlow[3].material.opacity = 0.3 * st.lamps * st.open;
    wallMat.emissiveIntensity = 1.7 * st.lamps;
    const dead = 1 - st.fireK, breathe = 0.7 + 0.3 * Math.sin(st.t * 2.3);
    emberMat.emissiveIntensity = (0.25 + 0.9 * st.lamps) * (0.35 + 0.65 * dead * breathe);
    emberGlow.material.opacity = dead * (0.15 + 0.5 * st.lamps) * breathe * st.open;
    for (const f of flames) f.g.visible = st.fireK > 0.02;
    for (const w of smoke) { const q = (st.t * 0.42 + w.ph) % 1; w.b.position.set(fx + 0.012 * R * Math.sin(q * 5 + w.ph * 6), fb.y0 + 0.02 * R + q * 0.1 * R, zb + 0.032 + w.ph * 0.002); w.b.scale.setScalar(0.6 + 1.6 * q); w.m.opacity = 0.5 * dead * Math.sin(Math.PI * q); }
  };
  const twinkle = () => {
    for (const gs of glowSets) {
      for (let i = 0; i < gs.n; i++) {
        const ph = i * 1.7 + gs.seed, v = st.lamps * st.open * (gs.big[i] ? 1 : (0.6 + 0.4 * Math.sin(st.t * 1.9 + ph) * Math.sin(st.t * 0.7 + ph * 2)));
        gs.col[i * 3] = gs.base[i].r * v; gs.col[i * 3 + 1] = gs.base[i].g * v; gs.col[i * 3 + 2] = gs.base[i].b * v;
      }
      gs.pts.geometry.attributes.color.needsUpdate = true; gs.pts.visible = st.lamps * st.open > 0.01;
    }
  };
  ctx.lamp((k) => { st.lamps = k; place(); twinkle(); });
  place(); twinkle();

  const runPuff = (pf, dt) => {
    if (pf.t > 1.2) { for (const m of pf.mats) m.opacity = 0; return false; }
    pf.t += dt; const q = Math.min(1, pf.t / 1.2);
    pf.g.scale.setScalar(0.5 + 1.1 * q); pf.g.position.y += dt * 0.02;
    for (const m of pf.mats) m.opacity = 0.85 * (1 - q) * Math.min(1, q * 6);
    return true;
  };
  const sootY = soot.g.position.y, puffY = snowPuff.g.position.y;
  const eatOne = () => {
    const left = cookies.filter((c) => c.want > 0.5);
    if (!left.length) { for (const c of cookies) c.want = 1; crumbs.visible = false; return; }
    left[left.length - 1].want = 0; crumbs.visible = true;
  };
  const drop = () => { st.holdUntil = st.t + (s.hold ?? 5); };
  const legTargets = [legProxy]; legs.group.traverse((m) => { if (m.isMesh) legTargets.push(m); });
  const cookieTargets = [cookieProxy]; for (const c of cookies) cookieTargets.push(c.mesh);
  return {
    parts, targets: [...legTargets, ...cookieTargets],
    proxies: [{ mesh: lph, size: 0.1 }, { mesh: cph, size: 0.08 }, ...tab.proxies],
    dynamic(sp) { const o = pageLight(sp); if (o !== st.open) { st.open = o; place(); twinkle(); } }, // the glows stand up off the paper: out before the cover comes down
    drag: tab.drag, nudge: () => tab.nudge(),
    pokes: [
      { targets: cookieTargets, run: eatOne, hover(on) { table.position.z = tz + (on ? 0.003 : 0); } },
      { targets: legTargets, run: drop, hover(on) { st.frantic = on ? 1 : 0; } },
    ],
    actions: { down(k = 1) { if (k >= 1) drop(); else tab.set(k); place(); }, eat: eatOne },
    tick(t, dt, loops) {
      dt = Math.min(dt, 0.05); st.t = t;
      const busyTab = tab.tick(dt);
      // a tap on the legs: he drops, stays a moment, then goes back up
      // a full pull: hold him down after the tab springs back, then let him go back up, so the next pull plays again
      if (tab.pulling && tab.k > 0.92) { st.holdUntil = t + (s.hold ?? 4); st.auto = Math.max(st.auto, tab.k); }
      const want = t < st.holdUntil ? 1 : 0;
      const autoV = st.auto;
      st.auto += (want - st.auto) * Math.min(1, dt * (want ? 1.6 : 0.7)); if (st.auto < 1e-3) st.auto = 0;
      const k = K();
      if (k > 0.3 && st.kPrev <= 0.3) { snowPuff.t = 0; snowPuff.g.position.y = puffY; }
      if (k > 0.5 && st.kPrev <= 0.5) { soot.t = 0; soot.g.position.y = sootY; }
      if (k > 0.97 && !st.ate) { st.ate = true; st.ateAt = t + 0.7; }
      if (st.ate && st.ateAt && t > st.ateAt) { if (cookies.some((c) => c.want > 0.5)) eatOne(); st.ateAt = 0; }
      if (k < 0.5) st.ate = false;
      st.kPrev = k;
      if (loops) {
        st.kick += dt * (6 + 5 * st.frantic) * (0.55 + 0.45 * Math.max(0, Math.sin(t * 0.8)));
        for (const f of flakes) {
          f.m.position.y -= f.sp * dt; f.m.position.x = f.bx + f.sw * Math.sin(t * 0.9 + f.ph);
          if (f.m.position.y < 0.004) f.m.position.y = flakeTop;
        }
        for (const f of flames) {
          const n = Math.sin(t * 9 + f.ph) * 0.5 + Math.sin(t * 13.7 + f.ph * 2) * 0.3;
          f.g.scale.set(st.fireK * (1 + 0.08 * n), st.fireK * (1 + 0.22 * n), 1); f.g.rotation.z = 0.06 * Math.sin(t * 7 + f.ph);
        }
        fireGlow.material.opacity *= 0.9 + 0.1 * Math.sin(t * 11);
      } else for (const f of flames) f.g.scale.set(st.fireK, st.fireK, 1);
      for (const c of cookies) {
        const v = c.here + (c.want - c.here) * Math.min(1, dt * 7); c.here = Math.abs(v - c.want) < 1e-3 ? c.want : v;
        const pop = c.want < 0.5 ? 1 + 0.6 * Math.sin(Math.PI * Math.min(1, c.here * 1.2)) * (c.here > 0.05 ? 1 : 0) : 1;
        c.g.scale.setScalar(Math.max(0.0001, c.here * pop)); c.g.visible = c.here > 0.02;
      }
      const left = cookies.reduce((a, c) => a + c.here, 0) / cookies.length;
      milk.scale.y = Math.max(0.15, 0.25 + 0.75 * left);
      const puffing = runPuff(soot, dt) | runPuff(snowPuff, dt);
      place(); if (st.lamps > 0.01) twinkle();
      return busyTab || loops || puffing || Math.abs(st.auto - autoV) > 1e-5 || cookies.some((c) => c.here !== c.want) ? 'fast' : false;
    },
    mount: { layers: [{ x0: s.x0, frames }], frames, x0: s.x0, theta, gamma },
  };
}


// ---------------------------------------------------------------- the front yard
//   santa-yard   two V-fold layers in front of the house. The yard: a lit tree hung with coloured bulbs, a snowman and
//                a sled on one half; two lit lawn reindeer (white wicker, glowing at night; one grazes now and then)
//                and a snowy pine in warm white lights on the other. The fence: a white picket fence near the reader,
//                open at the path, strung with warm bulbs. Night: every string and both reindeer glow.
function glowCloud(list, size) {
  const pos = new Float32Array(list.length * 3), col = new Float32Array(list.length * 3), base = list.map((b) => new THREE.Color(b.c));
  list.forEach((b, i) => pos.set([b.x, b.y, b.z], i * 3));
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTexture(), size: size / Math.tan(15 * Math.PI / 180), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true }));
  pts.frustumCulled = false; pts.userData.glow = true;
  return {
    pts,
    update(lamps, t, steady = 0) {
      for (let i = 0; i < list.length; i++) { const ph = i * 1.7, v = lamps * (steady || list[i].steady ? 0.9 : 0.6 + 0.4 * Math.sin(t * 1.9 + ph) * Math.sin(t * 0.7 + ph * 2)); col[i * 3] = base[i].r * v; col[i * 3 + 1] = base[i].g * v; col[i * 3 + 2] = base[i].b * v; }
      geo.attributes.color.needsUpdate = true; pts.visible = lamps > 0.01;
    },
  };
}
function yardPlan(s) {
  const fence = { x0: s.fence?.x0 ?? -0.5, reach: s.fence?.reach ?? 0.9, h: s.fence?.h ?? 0.06, gap: s.fence?.gap ?? 0.1 };
  return { x0: s.x0 ?? -0.16, reach: s.reach ?? [0.74, 0.8], height: s.height ?? [0.3, 0.27], fence };
}
function yardDeclare(s, book) {
  const { theta, gamma } = vAngles(s, book), p = yardPlan(s);
  const out = { vlayers: [{ name: 'yard', x0: p.x0, theta, gamma, reach: p.reach, height: p.height }] };
  if (s.fence !== false) out.vlayers.push({ name: 'fence', x0: p.fence.x0, theta, gamma, reach: [p.fence.reach, p.fence.reach], height: [p.fence.h + 0.02, p.fence.h + 0.02] });
  return out;
}
export function santaYard(ctx, s) {
  const pal = ctx.palette, { theta, gamma } = vAngles(s, ctx.book), P = yardPlan(s);
  const C = { snow: pal.snow || '#FBFCFD', pine: pal.xmasTree || '#2F6A46', pineDark: pal.xmasTreeDark || '#1F4A33', red: pal.santa || '#C23B32', gold: pal.ribbon || '#E2B84F',
    wood: pal.wood || '#A37D56', woodDark: pal.woodDark || '#735A40', coal: '#26221F', carrot: '#E07A2E', scarf: pal.scarfRed || '#B8403A', picket: pal.trim || '#FBFAF5',
    wicker: pal.wicker || '#EFE6D2', warm: pal.bulbGlow || '#FFD08A', bulbs: pal.bulbColors || ['#F2C14E', '#E0533F', '#4F8FD8', '#58B26A', '#E58FB0'] };
  const snowMat = paperMaterial(C.snow, { noCache: true }), SNOW_DAY = new THREE.Color(C.snow), SNOW_NIGHT = new THREE.Color(pal.snowNight || '#8E9DB4');
  const snow = { material: snowMat, edgeColor: C.snow };
  const snowmanMat = paperMaterial(C.snow, { noCache: true }); snowmanMat.emissive = new THREE.Color('#FFE6C2');
  const SNOWMAN_NIGHT = new THREE.Color(pal.snowmanNight || '#D9DEE8');
  const snowmanGlow = glowSprite('#FFC98A', 1); snowmanGlow.scale.set(0.2, 0.17, 1);
  const bulbMats = new Map();
  const bulbMat = (c) => { if (!bulbMats.has(c)) { const m = paperMaterial(c === C.warm ? (pal.bulb || '#F3E3BF') : c, { noCache: true }); m.emissive = new THREE.Color(c); bulbMats.set(c, m); } return bulbMats.get(c); };
  const parts = [], glows = [], moving = [];
  const bulbCard = (g, b, r = 0.0034) => g.add(at(card(ellipse(b.x, b.y, r * 0.8, r), { material: bulbMat(b.c), depth: 0.002, curveSegments: 6, castShadow: false }), 0, 0, b.z - 0.001));
  // a tiered conifer with snow on its tips; lights: 'multi' or 'warm' strings in swags, a star
  function conifer(g, x, H, W, seed, lights, star) {
    const r = rng(seed), tiers = 5, list = [];
    for (let i = 0; i < tiers; i++) {
      const y0 = 0.018 + i * (H - 0.03) / tiers * 0.92, y1 = y0 + (H - 0.03) / tiers * 1.45, w = W / 2 * (1 - i / tiers * 0.8);
      const sh = new THREE.Shape(); sh.moveTo(x - w, y0);
      for (let k = 1; k <= 6; k++) sh.lineTo(x - w + 2 * w * k / 6, y0 - (k % 2 ? 0.006 : 0)); sh.lineTo(x, y1); sh.closePath();
      g.add(at(card(sh, { color: i % 2 ? C.pine : C.pineDark, depth: 0.004, curveSegments: 1 }), 0, 0, i * 0.0012));
      const sn = new THREE.Shape(); sn.moveTo(x - w * 0.8, y0 + 0.006); sn.quadraticCurveTo(x - w * 0.3, y0 + 0.02, x, y1 - (y1 - y0) * 0.3); sn.quadraticCurveTo(x - w * 0.2, y0 + 0.012, x - w * 0.8, y0 + 0.006);
      g.add(at(card(sn, { ...snow, depth: 0.0042, curveSegments: 6, castShadow: false }), 0, 0, i * 0.0012 + 0.0006));
      if (lights) for (let k = 0; k < 6; k++) { const t = (k + 0.5) / 6, xx = x - w * 0.85 + 1.7 * w * t, yy = y0 + 0.006 + 0.012 * Math.sin(t * Math.PI) + (y1 - y0) * 0.1; list.push({ x: xx, y: yy, z: i * 0.0012 + 0.004, c: lights === 'warm' ? C.warm : C.bulbs[(k + i) % C.bulbs.length] }); }
    }
    g.add(card(rect(x - 0.008, 0, x + 0.008, 0.024), { color: C.woodDark, depth: 0.006, curveSegments: 1 }));
    if (star) {
      const st = new THREE.Shape(), top = 0.018 + (tiers - 1) * (H - 0.03) / tiers * 0.92 + (H - 0.03) / tiers * 1.45;
      for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 0.007 : 0.016; const px = x + Math.cos(a) * rr, py = top + 0.006 + Math.sin(a) * rr; i ? st.lineTo(px, py) : st.moveTo(px, py); }
      g.add(at(card(st, { material: bulbMat('#FFE6A0'), depth: 0.003, curveSegments: 1 }), 0, 0, 0.008));
      list.push({ x, y: top + 0.006, z: 0.01, c: '#FFE6A0', steady: true });
    }
    for (const b of list) bulbCard(g, b);
    return list;
  }

  // ---- the yard layer
  const yr = new THREE.Group(), yList = [], [yL, yR] = P.reach;
  const tx = s.tree ?? -0.6;
  yList.push(...conifer(yr, tx, s.treeH ?? 0.27, 0.18, 3, 'multi', true));
  // presents under the yard tree? no: a snowman beside it, a sled leaning by him
  {
    const sx = s.snowman ?? -0.38, g = new THREE.Group();
    for (const [y, r] of [[0.036, 0.04], [0.094, 0.03], [0.14, 0.021]]) g.add(at(card(ellipse(sx, y, r, r * 0.97), { material: snowmanMat, edgeColor: C.snow, depth: 0.012, curveSegments: 18 }), 0, 0, 0));
    snowmanGlow.position.set(sx - 0.03, 0.05, 0.03); yr.add(snowmanGlow);
    g.add(at(card(roundRect(sx - 0.026, 0.114, sx + 0.026, 0.124, 0.004), { color: C.scarf, depth: 0.014, curveSegments: 4 }), 0, 0, 0.0005));
    g.add(at(card(polyShape([[sx + 0.01, 0.12], [sx + 0.02, 0.12], [sx + 0.028, 0.088], [sx + 0.016, 0.09]]), { color: C.scarf, depth: 0.002, curveSegments: 1 }), 0, 0, 0.0075));
    g.add(at(card(polyShape([[sx, 0.143], [sx, 0.135], [sx + 0.026, 0.138]]), { color: C.carrot, depth: 0.003, curveSegments: 1 }), 0, 0, 0.0075));
    for (const [ex, ey] of [[-0.008, 0.146], [0.006, 0.147], [0, 0.104], [0, 0.088], [0, 0.072]]) g.add(at(card(ellipse(sx + ex, ey, 0.0028, 0.0028), { color: C.coal, depth: 0.002, curveSegments: 6 }), 0, 0, 0.0068));
    g.add(at(card(rect(sx - 0.024, 0.156, sx + 0.024, 0.161), { color: C.coal, depth: 0.012, curveSegments: 1 }), 0, 0, 0));
    g.add(at(card(rect(sx - 0.016, 0.16, sx + 0.016, 0.19), { color: C.coal, depth: 0.012, curveSegments: 1 }), 0, 0, 0));
    g.add(at(card(rect(sx - 0.016, 0.164, sx + 0.016, 0.17), { color: C.red, depth: 0.0124, curveSegments: 1 }), 0, 0, 0));
    for (const sg of [-1, 1]) { g.add(at(card(capsule(sx + sg * 0.026, 0.1, sx + sg * 0.065, 0.128, 0.003), { color: C.woodDark, depth: 0.002, curveSegments: 3 }), 0, 0, -0.002)); g.add(at(card(capsule(sx + sg * 0.052, 0.12, sx + sg * 0.058, 0.136, 0.0024), { color: C.woodDark, depth: 0.002, curveSegments: 3 }), 0, 0, -0.002)); }
    g.position.z = 0.01; yr.add(g);
    // the sled, leaning on its tail against the snow bank
    const sl = new THREE.Group(), lx = s.sled ?? -0.27;
    sl.add(card(roundRect(lx - 0.012, 0.004, lx + 0.012, 0.085, 0.006), { color: C.red, depth: 0.004, curveSegments: 4 }));
    for (let y = 0.016; y < 0.08; y += 0.016) sl.add(at(card(rect(lx - 0.012, y, lx + 0.012, y + 0.002), { color: '#8E2F2A', depth: 0.0042, curveSegments: 1 }), 0, 0, 0));
    for (const sg of [-1, 1]) { sl.add(at(card(capsule(lx + sg * 0.014, 0.0, lx + sg * 0.014, 0.084, 0.003), { color: C.coal, depth: 0.006, curveSegments: 4 }), 0, 0, 0.002)); }
    sl.add(at(card(capsule(lx - 0.014, 0.096, lx + 0.014, 0.096, 0.003), { color: C.coal, depth: 0.006, curveSegments: 4 }), 0, 0, 0.002));
    sl.rotation.z = 0; sl.position.z = 0.012; yr.add(sl);
  }
  // two lit lawn reindeer: white wicker by day, glowing warm white wire at night
  const wickerMat = paperMaterial(C.wicker, { noCache: true }); wickerMat.emissive = new THREE.Color('#FFE9BE');
  const wm = () => ({ material: wickerMat, edgeColor: C.wicker });
  const lawnDeer = [];
  for (const [x, size, graze, ph] of [[s.deerA ?? 0.27, 0.085, false, 0], [s.deerB ?? 0.47, 0.08, true, 1.7]]) {
    const r = makeReindeer({ size, d: -1, mat: wm, body: C.wicker, belly: C.wicker, antler: C.wicker, hoof: C.wicker, graze });
    r.group.position.set(x, 0.004, 0.014); yr.add(r.group); moving.push(r.head); lawnDeer.push({ r, ph, graze });
    for (const [gx, gy] of r.glow) yList.push({ x: x + gx, y: 0.004 + gy, z: 0.022, c: '#FFE7B8', steady: true });
    const hg = glowCloud(r.headGlow.map(([gx, gy]) => ({ x: gx, y: gy, z: 0.008, c: '#FFE7B8', steady: true })), 0.03); r.head.add(hg.pts); glows.push(hg);
  }
  yList.push(...conifer(yr, s.pine ?? 0.68, s.pineH ?? 0.24, 0.17, 6, 'warm', false));
  const yard = splitAtCrease(yr);
  // ---- the fence layer
  const fr = new THREE.Group(), fList = [], F = P.fence;
  if (s.fence !== false) {
    fr.add(card(snowCap(-F.reach, 0.014, F.reach, 0.014, 0.01, 5, 0), { ...snow, depth: 0.005, curveSegments: 1 }));
    for (const sg of [-1, 1]) {
      const a = F.gap, b = F.reach - 0.02;
      for (const ry of [0.018, F.h - 0.018]) fr.add(at(card(rect(sg < 0 ? -b : a, ry, sg < 0 ? -a : b, ry + 0.007), { color: C.picket, depth: 0.004, curveSegments: 1 }), 0, 0, -0.003));
      for (let x = a + 0.006; x < b; x += 0.021) { const px = sg * x; fr.add(card(polyShape([[px - 0.0055, 0], [px + 0.0055, 0], [px + 0.0055, F.h - 0.008], [px, F.h], [px - 0.0055, F.h - 0.008]]), { color: C.picket, depth: 0.003, curveSegments: 1 })); }
      for (let x = a; x <= b + 1e-6; x += (b - a) / 5) {
        const px = sg * x; fr.add(at(card(rect(px - 0.008, 0, px + 0.008, F.h + 0.01), { color: C.picket, depth: 0.01, curveSegments: 1 }), 0, 0, 0.001));
        fr.add(at(card(ellipse(px, F.h + 0.011, 0.011, 0.005), { ...snow, depth: 0.012, curveSegments: 10 }), 0, 0, 0.001));
      }
      // the string along the top rail: swags between the posts
      const posts = []; for (let x = a; x <= b + 1e-6; x += (b - a) / 5) posts.push(sg * x);
      for (let i = 0; i < posts.length - 1; i++) {
        const x0 = posts[i], x1 = posts[i + 1], n = 6;
        for (let k = 0; k <= n; k++) {
          const t = k / n, x = x0 + (x1 - x0) * t, y = F.h + 0.006 - 0.014 * Math.sin(Math.PI * t);
          if (k < n) { const t2 = (k + 1) / n, xx = x0 + (x1 - x0) * t2, yy = F.h + 0.006 - 0.014 * Math.sin(Math.PI * t2); fr.add(at(card(capsule(x, y, xx, yy, 0.0011), { color: pal.wire || '#3B342E', depth: 0.001, curveSegments: 3, castShadow: false }), 0, 0, 0.008)); }
          if (k > 0 && k < n) fList.push({ x, y: y - 0.003, z: 0.01, c: C.warm });
        }
      }
    }
    for (const b of fList) bulbCard(fr, b, 0.003);
  }
  const fence = splitAtCrease(fr);

  // ---- parts: each layer's halves, its glows, a contact shade
  const yFrames = layerFrames(P.x0, theta, gamma), fFrames = layerFrames(F.x0, theta, gamma);
  const keep = new Set(moving);
  const isMoving = (o) => { for (let a = o; a; a = a.parent) if (keep.has(a)) return true; return false; };
  for (const [halves, frames, list, size, reach] of [[yard, yFrames, yList, 0.03, P.reach], [fence, fFrames, fList, 0.03, [F.reach, F.reach]]]) {
    if (!halves.left.children.length && !halves.right.children.length) continue;
    for (const [side, sg] of [['left', -1], ['right', 1]]) {
      const h = halves[side]; mergeStatic(h, isMoving); noAO(h);
      const sel = list.filter((b) => (sg < 0 ? b.x < 0 : b.x >= 0));
      if (sel.length) { const gc = glowCloud(sel, size); h.add(gc.pts); glows.push(gc); }
      parts.push(halfPart(h, frames, side));
      if (frames === fFrames) { const g = new THREE.Group(); const st = aoStrip(sg < 0 ? -reach[0] : 0, sg < 0 ? 0 : reach[1], 0.04, 0.2); st.position.z = -0.006; g.add(st); parts.push(halfPart(g, frames, side, { ao: true })); }
    }
  }
  let lamps = 0, tNow = 0, open = 1; // open: pageLight
  const light = () => {
    for (const m of bulbMats.values()) m.emissiveIntensity = 1.6 * lamps;
    wickerMat.emissiveIntensity = 1.15 * lamps;
    snowMat.color.copy(SNOW_DAY).lerp(SNOW_NIGHT, lamps);
    snowmanMat.color.copy(SNOW_DAY).lerp(SNOWMAN_NIGHT, lamps); snowmanMat.emissiveIntensity = 0.42 * lamps; snowmanGlow.material.opacity = 0.42 * lamps * open;
    for (const g of glows) g.update(lamps, tNow);
  };
  ctx.lamp((k) => { lamps = k; light(); });
  light();
  return {
    parts,
    dynamic(sp) { const o = pageLight(sp); if (o !== open) { open = o; light(); } }, // the snowman's glow is out before the cover comes down
    tick(t, dt, loops) {
      tNow = t;
      if (loops) for (const d of lawnDeer) {
        // a lawn deer's head on its motor: the grazer dips to the snow now and then, the other looks round
        const c = (t * 0.35 + d.ph) % 1;
        d.r.head.rotation.z = d.graze ? 0.75 * sstep(0.1, 0.25, c) * (1 - sstep(0.6, 0.75, c)) : -0.18 * Math.sin(t * 0.6 + d.ph);
      }
      if (lamps > 0.01) for (const g of glows) g.update(lamps, t);
      return loops || lamps > 0.01 ? 'fast' : false;
    },
    mount: { layers: [{ x0: P.x0, frames: yFrames }, { x0: F.x0, frames: fFrames }], frames: yFrames, x0: P.x0, theta, gamma },
  };
}

export const declares6 = { santaHouse: santaDeclare, santaYard: yardDeclare };
