// Kit, part 7: a home studio on the side-bound panorama (Trade Coffee, Dec 2026).
//   studio-layer        one V-fold layer of a bright room, printed and die-cut: `wall` (a white wall across both
//                       halves with a skirting and tall white-framed windows whose glass is full of daylight by day
//                       and goes deep blue at night) and `items`, each `{kind, x, ...}` along the layer: a trestle
//                       `desk` (white top on pine sawhorses), an all-in-one `monitor` (its screen glows at night), a
//                       wooden artist's `hand` mannequin (tap: it waves), a `cactus` in a terracotta pot, a `pencils`
//                       cup, a `mug` with vellum steam rising off it (the steam from the café's cup sign), an open pine
//                       `shelf` (books, magazine files, a red box, red headphones on the post, a small lamp that glows
//                       at night, a pothos trailing from the top), a `snake` plant in a woven basket on a stool, a
//                       pine `console` with two drawers, vases and a print leaning on it, a `ficus` in a wicker
//                       basket (its crown sways on its own), a folding `chair`, an `arclamp`
//                       (a tall arc floor lamp whose shade glows at night), and a `parcel`: a shipping box on the
//                       floor that a pull-tab at the reader's edge (`tab: { page, u }`) or a tap opens, its flaps
//                       swinging up as a coffee bag rises out; each pull brings the next of its `faces` (billboard
//                       faces, drawn once each). The monitor's screen is a flip clock, the screensaver: the
//                       reader's own time, a card flipping as it changes (a tap: the date). On its own: the steam, the ficus.
//   ground:studio-side  herringbone parquet over both pages and a jute rug (`ground.rug`).
import * as THREE from 'three';
import { card, polyShape, printTexture, paperMaterial, aoStrip, glowSprite, roundRect } from '../engine/paper.js';
import { sstep } from '../engine/motion.js';
import { vAngles } from './panorama.js';
import { splitAtCreaseSteps, makePullTab } from './panorama2.js';
import { mergeStatic, rng, ellipse } from './filoli.js';
import { vellumSteam } from './cafe.js';
import { faceTexture } from './billboard.js';

function layerFrames(x0, theta, gamma) {
  const f = { right: new THREE.Matrix4(), left: new THREE.Matrix4() };
  let sp0 = null, phi0 = null;
  return (sp) => { if (sp !== sp0 || sp.phi !== phi0) { sp.vlayer(x0, theta, gamma, f); sp0 = sp; phi0 = sp.phi; } return f; };
}
const halfPart = (obj, frames, side, extra = {}) => ({ obj, frame: (sp, m) => m.copy(frames(sp)[side]), ...extra });
const noAO = (obj) => { obj.traverse((m) => { if (m.isMesh) m.userData.noAO = true; }); return obj; };
const rect = (x0, y0, x1, y1) => polyShape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
const col = (c) => new THREE.Color(c);
const mix = (a, b, t) => col(a).lerp(col(b), t).getStyle();

const C0 = {
  wall: '#F3F0E9', skirting: '#E6E1D7', windowFrame: '#FBFAF7', glassDay: '#DCE8EC', glassNight: '#1F2C49',
  deskTop: '#F2EFE8', pine: '#D9BA8B', monitor: '#F3F2ED', screen: '#FAFAF7', bezel: '#2E2E2C', handWood: '#C99D6A',
  terracotta: '#C46B47', cactus: '#6F8F58', cup: '#E9E6DF', mug: '#3F4B5E', books: '#3F5E8C', red: '#BF4A3B',
  leaf: '#557548', leafLight: '#7D9A5E', leafDark: '#3D5634', basket: '#C2A57B', stool: '#86A673', snake: '#3F5E3B',
  snakeEdge: '#C9C77A', strip: '#6E3C24', printPeach: '#F1BDA3', printOchre: '#D7A548', vase: '#ECE7DD', chair: '#86AFC0', lamp: '#FFD08A',
  kraft: '#C49A64', tape: '#D9C29A', bridge: '#A44732', steel: '#3A3936', shade: '#E4E1DA', marble: '#EDEAE3',
};
function colors(pal) { const c = {}; for (const k of Object.keys(C0)) c[k] = pal[k] || C0[k]; c.strip = pal.strip || pal.parquetDark || C0.strip; return c; }
const pathOf = (g, pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); };
const fillPoly = (g, pts, c) => { g.fillStyle = c; pathOf(g, pts); g.fill(); };
const R = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
// a soft cylinder shade across a box: light on the left, darker on the right (the room's light comes from the window)
function shade(g, x0, y0, x1, y1, a = 0.16) {
  const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, 'rgba(255,255,255,0.12)'); gr.addColorStop(0.5, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(40,30,20,${a})`);
  g.fillStyle = gr; g.fillRect(x0, y0, x1 - x0, y1 - y0);
}
function grain(g, r, x0, y0, x1, y1, color, n = 30, horizontal = false) {
  g.save(); g.strokeStyle = color; g.lineWidth = 0.0007;
  for (let i = 0; i < n; i++) {
    g.globalAlpha = 0.25 + r() * 0.35; g.beginPath();
    if (horizontal) { const y = y0 + r() * (y1 - y0); g.moveTo(x0, y); g.bezierCurveTo(x0 + (x1 - x0) * 0.3, y + (r() - 0.5) * 0.004, x0 + (x1 - x0) * 0.7, y + (r() - 0.5) * 0.004, x1, y); }
    else { const x = x0 + r() * (x1 - x0); g.moveTo(x, y0); g.bezierCurveTo(x + (r() - 0.5) * 0.004, y0 + (y1 - y0) * 0.3, x + (r() - 0.5) * 0.004, y0 + (y1 - y0) * 0.7, x, y1); }
    g.stroke();
  }
  g.restore();
}
// a woven basket: horizontal bands of short slanted strokes
function weave(g, pts, x0, y0, x1, y1, base) {
  g.save(); pathOf(g, pts); g.clip();
  g.fillStyle = base; g.fillRect(x0 - 0.01, y0 - 0.01, x1 - x0 + 0.02, y1 - y0 + 0.02);
  const dark = mix(base, '#3A2A18', 0.3), light = mix(base, '#FFF6E2', 0.3);
  for (let y = y0, row = 0; y < y1; y += 0.006, row++) {
    for (let x = x0 + (row % 2) * 0.004; x < x1; x += 0.008) { g.fillStyle = row % 2 ? dark : light; g.globalAlpha = 0.55; g.beginPath(); g.ellipse(x, y + 0.003, 0.0038, 0.0024, row % 2 ? 0.5 : -0.5, 0, 7); g.fill(); }
  }
  g.globalAlpha = 1; shade(g, x0, y0, x1, y1, 0.22);
  g.restore();
}
// leaves: a pointed oval from its stalk end along an angle
function leafPts(x, y, a, L, w) {
  const out = [], n = 10, ca = Math.cos(a), sa = Math.sin(a);
  for (let i = 0; i <= n; i++) { const t = i / n, half = w * Math.sin(Math.PI * t) ** 0.8; out.push([x + ca * L * t - sa * half, y + sa * L * t + ca * half]); }
  for (let i = n - 1; i > 0; i--) { const t = i / n, half = w * Math.sin(Math.PI * t) ** 0.8; out.push([x + ca * L * t + sa * half, y + sa * L * t - ca * half]); }
  return out;
}

// ---------------------------------------------------------------- the items. Each returns { cards: [pts | Shape], draw(g, r), lit(g)?, box: [x0, x1, top] }
// Front view, y up; `y` lifts an item onto a desk or console top. A `moving` builder makes the parts that move.
const KINDS = {
  desk(p, C) {
    const [a, b] = p.x, h = p.h ?? 0.15, t = 0.012, legs = p.legs || [a + 0.07, b - 0.07], sp = 0.045, lw = 0.01;
    const top = R(a, h - t, b, h), legPts = [];
    for (const lx of legs) {
      legPts.push([[lx - lw / 2 - 0.004, h - t], [lx + lw / 2 + 0.004, h - t], [lx + lw / 2 + 0.004, h - t - 0.012], [lx - lw / 2 - 0.004, h - t - 0.012]]); // the beam, end on
      legPts.push([[lx - 0.004, h - t - 0.01], [lx + 0.003, h - t - 0.01], [lx - sp + lw / 2, 0], [lx - sp - lw / 2, 0]]);
      legPts.push([[lx - 0.003, h - t - 0.01], [lx + 0.004, h - t - 0.01], [lx + sp + lw / 2, 0], [lx + sp - lw / 2, 0]]);
      const cy = h * 0.38, cw = sp * (1 - cy / (h - t)) + 0.004;
      legPts.push(R(lx - cw, cy - 0.004, lx + cw, cy + 0.004)); // the brace
    }
    return {
      cards: [top, ...legPts], box: [a - 0.005, b + 0.005, h + 0.002],
      draw(g, r) {
        for (const q of legPts) { fillPoly(g, q, C.pine); }
        for (const lx of legs) grain(g, r, lx - sp - 0.01, 0, lx + sp + 0.01, h - t, mix(C.pine, '#6B4A28', 0.5), 18);
        fillPoly(g, top, C.deskTop);
        g.fillStyle = 'rgba(70,60,50,0.18)'; g.fillRect(a, h - t, b - a, 0.003); // the top's lower edge
        g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(a, h - 0.002, b - a, 0.002);
      },
    };
  },
  monitor(p, C) {
    const x = p.x, y = p.y ?? 0, w = p.w ?? 0.27, h = p.h ?? 0.19, neck = p.neck ?? 0.05, chin = h * 0.15;
    const foot = R(x - w * 0.16, y, x + w * 0.16, y + 0.006);
    const stem = [[x - w * 0.1, y + 0.005], [x + w * 0.1, y + 0.005], [x + w * 0.11, y + neck + 0.01], [x - w * 0.11, y + neck + 0.01]];
    const b0 = y + neck, body = R(x - w / 2, b0, x + w / 2, b0 + h), sc = [x - w / 2 + 0.008, b0 + chin, x + w / 2 - 0.008, b0 + h - 0.008];
    return {
      cards: [foot, stem, roundRect(x - w / 2, b0, x + w / 2, b0 + h, 0.008)], box: [x - w / 2 - 0.004, x + w / 2 + 0.004, b0 + h + 0.004], screen: sc,
      draw(g) {
        fillPoly(g, stem, mix(C.monitor, '#9A968C', 0.25)); fillPoly(g, foot, mix(C.monitor, '#9A968C', 0.2));
        g.fillStyle = C.monitor; g.beginPath(); g.roundRect(x - w / 2, b0, w, h, 0.008); g.fill();
        g.fillStyle = C.bezel; g.fillRect(sc[0] - 0.003, sc[1] - 0.003, sc[2] - sc[0] + 0.006, sc[3] - sc[1] + 0.006);
        g.fillStyle = C.screen; g.fillRect(sc[0], sc[1], sc[2] - sc[0], sc[3] - sc[1]);
        const gr = g.createLinearGradient(sc[0], sc[3], sc[2], sc[1]); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(200,214,226,0.35)');
        g.fillStyle = gr; g.fillRect(sc[0], sc[1], sc[2] - sc[0], sc[3] - sc[1]);
        g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(x - w / 2, b0, w, 0.003);
      },
    };
  },
  hand(p, C) { // the stand only: the hand itself is a moving part (see build)
    const x = p.x, y = p.y ?? 0, s = p.s ?? 1;
    const base = R(x - 0.022 * s, y, x + 0.022 * s, y + 0.012 * s), post = R(x - 0.0025 * s, y + 0.011 * s, x + 0.0025 * s, y + 0.045 * s);
    return {
      cards: [base, post], box: [x - 0.05 * s, x + 0.05 * s, y + 0.13 * s], wrist: [x, y + 0.045 * s],
      draw(g, r) { fillPoly(g, post, mix(C.handWood, '#5A3C20', 0.25)); fillPoly(g, base, C.handWood); grain(g, r, x - 0.022 * s, y, x + 0.022 * s, y + 0.012 * s, '#6A4626', 8, true); shade(g, x - 0.022 * s, y, x + 0.022 * s, y + 0.012 * s); },
    };
  },
  cactus(p, C) {
    const x = p.x, y = p.y ?? 0, w = p.w ?? 0.036, ph = w * 0.85, ch = p.h ?? 0.06;
    const pot = [[x - w / 2, y], [x + w / 2, y], [x + w / 2 + 0.004, y + ph], [x - w / 2 - 0.004, y + ph]];
    const rim = R(x - w / 2 - 0.006, y + ph - 0.006, x + w / 2 + 0.006, y + ph + 0.002);
    const cw = w * 0.42, stem = [];
    for (let i = 0; i <= 16; i++) { const a = Math.PI * (i / 16); stem.push([x + Math.cos(a) * cw, y + ph + ch - cw + Math.sin(a) * cw]); }
    stem.push([x - cw, y + ph], [x + cw, y + ph]);
    const arm = [[x + cw - 0.002, y + ph + ch * 0.35], [x + cw + 0.012, y + ph + ch * 0.35], [x + cw + 0.014, y + ph + ch * 0.62], [x + cw + 0.006, y + ph + ch * 0.66], [x + cw + 0.004, y + ph + ch * 0.45], [x + cw - 0.002, y + ph + ch * 0.45]];
    return {
      cards: [stem, arm, pot, rim], box: [x - w / 2 - 0.008, x + w / 2 + 0.02, y + ph + ch + 0.003],
      draw(g) {
        fillPoly(g, arm, C.cactus); fillPoly(g, stem, C.cactus);
        g.strokeStyle = mix(C.cactus, '#1E2A18', 0.4); g.lineWidth = 0.0008;
        for (const dx of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(x + dx * cw, y + ph); g.lineTo(x + dx * cw * 0.8, y + ph + ch - cw * 0.4); g.stroke(); }
        shade(g, x - cw, y + ph, x + cw + 0.014, y + ph + ch, 0.25);
        fillPoly(g, pot, C.terracotta); fillPoly(g, rim, mix(C.terracotta, '#FFE8D8', 0.15)); shade(g, x - w / 2 - 0.006, y, x + w / 2 + 0.006, y + ph + 0.002, 0.22);
      },
    };
  },
  pencils(p, C, r) {
    const x = p.x, y = p.y ?? 0, w = p.w ?? 0.03, ch = w * 1.25, cup = R(x - w / 2, y, x + w / 2, y + ch), sticks = [];
    const tones = p.colors || ['#C94A3A', '#E2A93B', '#4C8A5A', '#3F6FA8', '#8B5AA6', '#E07A5F', '#2E2E2C'];
    for (let i = 0; i < tones.length; i++) {
      const f = (i + 0.5) / tones.length - 0.5, bx = x + f * w * 0.8, lean = f * 0.5 + (r() - 0.5) * 0.15, L = ch * (0.45 + 0.35 * r()) + 0.02, pw = 0.0045;
      const tx = bx + Math.sin(lean) * L, ty = y + ch + Math.cos(lean) * L * 0.9, nx = Math.cos(lean) * pw / 2, ny = -Math.sin(lean) * pw / 2;
      const tip = [tx + Math.sin(lean) * 0.008, ty + Math.cos(lean) * 0.008];
      sticks.push({ pts: [[bx - nx, y + ch - 0.01], [bx + nx, y + ch - 0.01 + ny * 2], [tx + nx, ty + ny], tip, [tx - nx, ty - ny]], c: tones[i], tip, tx, ty });
    }
    return {
      cards: [...sticks.map((s) => s.pts), cup], box: [x - w, x + w, y + ch + ch * 0.8 + 0.03],
      draw(g) {
        for (const s of sticks) { fillPoly(g, s.pts, s.c); g.fillStyle = '#E8CFA6'; g.beginPath(); g.moveTo(s.pts[2][0], s.pts[2][1]); g.lineTo(s.tip[0], s.tip[1]); g.lineTo(s.pts[4][0], s.pts[4][1]); g.closePath(); g.fill(); g.fillStyle = s.c; g.beginPath(); g.arc(s.tip[0], s.tip[1], 0.0016, 0, 7); g.fill(); }
        fillPoly(g, cup, C.cup); shade(g, x - w / 2, y, x + w / 2, y + ch, 0.2);
        g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x - w / 2, y + ch - 0.003, w, 0.003);
      },
    };
  },
  mug(p, C) {
    const x = p.x, y = p.y ?? 0, w = p.w ?? 0.034, h = p.h ?? 0.036, body = [[x - w / 2, y], [x + w / 2, y], [x + w / 2 + 0.001, y + h], [x - w / 2 - 0.001, y + h]];
    const hd = [];
    for (let i = 0; i <= 14; i++) { const a = -Math.PI / 2 + Math.PI * (i / 14); hd.push([x + w / 2 - 0.002 + Math.cos(a) * h * 0.32, y + h * 0.52 + Math.sin(a) * h * 0.3]); }
    for (let i = 14; i >= 0; i--) { const a = -Math.PI / 2 + Math.PI * (i / 14); hd.push([x + w / 2 - 0.002 + Math.cos(a) * h * 0.18, y + h * 0.52 + Math.sin(a) * h * 0.16]); }
    return {
      cards: [hd, body], box: [x - w / 2 - 0.004, x + w / 2 + h * 0.34, y + h + 0.004], steam: { x: x - w * 0.05, y: y + h - 0.004 },
      draw(g) { fillPoly(g, hd, C.mug); fillPoly(g, body, C.mug); shade(g, x - w / 2, y, x + w / 2, y + h, 0.3); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x - w / 2, y + h - 0.003, w, 0.003); },
    };
  },
  shelf(p, C, r) {
    const [a, b] = p.x, h = p.h ?? 0.36, post = 0.012, n = p.levels ?? 4, lv = Array.from({ length: n + 1 }, (_, i) => 0.012 + ((h - 0.024) * i) / n);
    const frame = R(a, 0, b, h);
    // the pothos on top, trailing down the right post
    const potX = a + (b - a) * 0.72, potW = 0.04, pot = R(potX - potW / 2, h, potX + potW / 2, h + 0.03), leaves = [];
    for (let i = 0; i < 9; i++) { const ang = (i / 8) * Math.PI * 0.9 + 0.1; leaves.push(leafPts(potX + Math.cos(ang) * 0.01, h + 0.028, ang, 0.024 + r() * 0.01, 0.009)); }
    const trail = [];
    for (let k = 0; k < 7; k++) { const tx = b - 0.008 + Math.sin(k * 1.3) * 0.006, ty = h + 0.01 - k * 0.026; trail.push(leafPts(tx, ty, -Math.PI / 2 + (k % 2 ? 0.7 : -0.5), 0.02, 0.008)); }
    return {
      cards: [frame, pot, ...leaves, ...trail], box: [a - 0.005, b + 0.03, h + 0.06], lamp: [a + (b - a) * 0.22, lv[2] + 0.05], phones: [b - post - 0.03, lv[3] - 0.035],
      draw(g, rr) {
        g.fillStyle = C.wall; g.fillRect(a, 0, b - a, h); // the wall seen through it
        g.fillStyle = 'rgba(60,50,40,0.07)'; g.fillRect(a, 0, b - a, h);
        const W = b - a - 2 * post, x0 = a + post;
        // what stands on each shelf, bottom up: magazine files; blue books; the red box and the lamp; books lying
        const files = (y) => { for (let i = 0; i < 4; i++) { const fx = x0 + 0.01 + i * 0.03, c = i % 2 ? '#E9E6E0' : '#C9C5BD'; fillPoly(g, [[fx, y], [fx + 0.026, y], [fx + 0.026, y + 0.05], [fx + 0.012, y + 0.066], [fx, y + 0.066]], c); } };
        const books = (y, xs, xe, tall) => { for (let x = xs; x < xe;) { const bw = 0.007 + rr() * 0.006, bh = tall * (0.75 + rr() * 0.25); g.fillStyle = mix(C.books, rr() < 0.3 ? '#F4F1E8' : '#1B2A44', rr() * 0.35); g.fillRect(x, y, bw, bh); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x + bw * 0.3, y + bh * 0.7, bw * 0.4, 0.002); x += bw + 0.0012; } };
        files(lv[0] + 0.006);
        books(lv[1] + 0.006, x0 + 0.008, x0 + W * 0.7, lv[2] - lv[1] - 0.02);
        fillPoly(g, R(x0 + W * 0.74, lv[1] + 0.006, x0 + W - 0.01, lv[1] + 0.04), '#E9E6E0');
        fillPoly(g, R(x0 + W * 0.5, lv[2] + 0.006, x0 + W * 0.86, lv[2] + 0.045), C.red); // the red box
        g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x0 + W * 0.5, lv[2] + 0.04, W * 0.36, 0.005);
        for (let i = 0; i < 4; i++) fillPoly(g, R(x0 + 0.01, lv[3] + 0.006 + i * 0.008, x0 + W * 0.5 - i * 0.008, lv[3] + 0.0135 + i * 0.008), i % 2 ? '#3F5E8C' : '#D9D2C2'); // books lying flat
        // the small lamp on the third shelf: a shade on a thin stem
        const [lx, ly] = [a + (b - a) * 0.22, lv[2] + 0.006];
        fillPoly(g, R(lx - 0.01, ly, lx + 0.01, ly + 0.004), '#2E2E2C'); fillPoly(g, R(lx - 0.0012, ly, lx + 0.0012, ly + 0.035), '#2E2E2C');
        fillPoly(g, [[lx - 0.018, ly + 0.035], [lx + 0.018, ly + 0.035], [lx + 0.011, ly + 0.06], [lx - 0.011, ly + 0.06]], '#F1E6CF');
        // the posts and shelves: pine
        g.fillStyle = C.pine; g.fillRect(a, 0, post, h); g.fillRect(b - post, 0, post, h);
        for (const y of lv) g.fillRect(a, y - 0.006, b - a, 0.012);
        grain(g, rr, a, 0, a + post, h, mix(C.pine, '#6B4A28', 0.5), 4); grain(g, rr, b - post, 0, b, h, mix(C.pine, '#6B4A28', 0.5), 4);
        for (const y of lv) { g.fillStyle = 'rgba(80,55,30,0.25)'; g.fillRect(a, y - 0.006, b - a, 0.0015); }
        // red headphones hung on the right post
        const hx = b - post - 0.03, hy = lv[3] - 0.02;
        g.strokeStyle = C.red; g.lineWidth = 0.006; g.beginPath(); g.arc(hx, hy, 0.024, Math.PI * 0.95, Math.PI * 2.05); g.stroke();
        g.fillStyle = C.red; for (const sx of [-1, 1]) { g.beginPath(); g.roundRect(hx + sx * 0.024 - 0.009, hy - 0.04, 0.018, 0.04, 0.006); g.fill(); }
        g.fillStyle = 'rgba(0,0,0,0.18)'; for (const sx of [-1, 1]) g.fillRect(hx + sx * 0.024 + (sx > 0 ? 0.003 : -0.009), hy - 0.038, 0.006, 0.036);
        // the pothos
        for (const L of [...leaves, ...trail]) fillPoly(g, L, rr() < 0.5 ? C.leafLight : C.leaf);
        g.strokeStyle = C.leafDark; g.lineWidth = 0.0012; g.beginPath(); g.moveTo(b - 0.008, h + 0.01); for (let k = 1; k < 7; k++) g.lineTo(b - 0.008 + Math.sin(k * 1.3) * 0.006, h + 0.01 - k * 0.026); g.stroke();
        fillPoly(g, pot, '#ECE7DD'); shade(g, potX - potW / 2, h, potX + potW / 2, h + 0.03);
      },
      lit(g) {
        const [lx, ly] = [a + (b - a) * 0.22, lv[2] + 0.006];
        g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(lx - 0.018, ly + 0.035); g.lineTo(lx + 0.018, ly + 0.035); g.lineTo(lx + 0.011, ly + 0.06); g.lineTo(lx - 0.011, ly + 0.06); g.closePath(); g.fill();
        const rg = g.createRadialGradient(lx, ly + 0.03, 0, lx, ly + 0.03, 0.07); rg.addColorStop(0, 'rgba(255,214,150,0.7)'); rg.addColorStop(1, 'rgba(255,214,150,0)');
        g.fillStyle = rg; g.fillRect(lx - 0.07, ly - 0.03, 0.14, 0.12);
      },
    };
  },
  snake(p, C, r) {
    const x = p.x, sh = p.stool ?? 0.06, bw = p.w ?? 0.06, bh = bw * 0.8, lh = p.h ?? 0.2;
    const seat = R(x - bw * 0.75, sh - 0.01, x + bw * 0.75, sh), stoolLegs = [[[x - bw * 0.6, 0], [x - bw * 0.48, 0], [x - bw * 0.5, sh - 0.01], [x - bw * 0.64, sh - 0.01]], [[x + bw * 0.48, 0], [x + bw * 0.6, 0], [x + bw * 0.64, sh - 0.01], [x + bw * 0.5, sh - 0.01]]];
    const basket = [[x - bw / 2, sh], [x + bw / 2, sh], [x + bw / 2 + 0.006, sh + bh], [x - bw / 2 - 0.006, sh + bh]];
    const blades = [];
    for (let i = 0; i < 7; i++) {
      const f = (i / 6) * 2 - 1, bx = x + f * bw * 0.32, L = lh * (0.65 + 0.35 * Math.cos(f * 1.1)) * (0.9 + 0.2 * r()), lean = f * 0.22 + (r() - 0.5) * 0.08, wd = 0.009 + r() * 0.003;
      const tx = bx + Math.sin(lean) * L, ty = sh + bh - 0.01 + Math.cos(lean) * L;
      blades.push([[bx - wd, sh + bh - 0.01], [bx + wd, sh + bh - 0.01], [bx + wd * 1.1 + Math.sin(lean) * L * 0.6, sh + bh + Math.cos(lean) * L * 0.6], [tx, ty], [bx - wd * 0.8 + Math.sin(lean) * L * 0.6, sh + bh + Math.cos(lean) * L * 0.6]]);
    }
    return {
      cards: [...blades, basket, seat, ...stoolLegs], box: [x - bw * 0.8 - 0.03, x + bw * 0.8 + 0.03, sh + bh + lh + 0.01],
      draw(g) {
        for (const q of stoolLegs) fillPoly(g, q, mix(C.stool, '#20301A', 0.2)); fillPoly(g, seat, C.stool);
        for (const q of blades) {
          fillPoly(g, q, C.snake);
          g.save(); pathOf(g, q); g.clip(); g.strokeStyle = C.snakeEdge; g.lineWidth = 0.003; pathOf(g, q); g.stroke();
          g.strokeStyle = 'rgba(160,190,120,0.35)'; g.lineWidth = 0.002; for (let k = 0; k < 6; k++) { const yy = q[0][1] + (q[3][1] - q[0][1]) * (0.15 + k * 0.13); g.beginPath(); g.moveTo(q[0][0] - 0.02, yy); g.lineTo(q[1][0] + 0.02, yy + 0.006); g.stroke(); }
          g.restore();
        }
        weave(g, basket, x - bw / 2 - 0.006, sh, x + bw / 2 + 0.006, sh + bh, C.basket);
      },
    };
  },
  console(p, C, r) {
    const [a, b] = p.x, h = p.h ?? 0.12, legW = 0.009, top = R(a, h - 0.01, b, h), box = R(a + 0.004, h * 0.5, b - 0.004, h - 0.01), legs = [R(a + 0.004, 0, a + 0.004 + legW, h), R(b - 0.004 - legW, 0, b - 0.004, h)];
    const lower = R(a + 0.004, h * 0.16, b - 0.004, h * 0.16 + 0.008);
    // on top: the print leaning on the wall, two vases
    const pw = (b - a) * 0.5, px = a + (b - a) * 0.3, ph = pw * 1.25, print = [[px - pw / 2, h], [px + pw / 2, h], [px + pw / 2 + 0.01, h + ph], [px - pw / 2 + 0.01, h + ph]];
    const vx = a + (b - a) * 0.72, vase1 = [], vase2 = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12, rr = 0.012 + 0.008 * Math.sin(Math.PI * t * 0.9); vase1.push([vx + rr, h + t * 0.05]); }
    for (let i = 12; i >= 0; i--) { const t = i / 12, rr = 0.012 + 0.008 * Math.sin(Math.PI * t * 0.9); vase1.push([vx - rr, h + t * 0.05]); }
    const v2x = vx + 0.035; for (let i = 0; i <= 12; i++) { const t = i / 12, rr = 0.006 + 0.01 * Math.sin(Math.PI * Math.min(1, t * 1.6)); vase2.push([v2x + rr, h + t * 0.07]); }
    for (let i = 12; i >= 0; i--) { const t = i / 12, rr = 0.006 + 0.01 * Math.sin(Math.PI * Math.min(1, t * 1.6)); vase2.push([v2x - rr, h + t * 0.07]); }
    return {
      cards: [print, vase1, vase2, top, box, lower, ...legs], box: [a - 0.004, b + 0.004, h + Math.max(ph, 0.07) + 0.005],
      draw(g, rr) {
        for (const q of legs) fillPoly(g, q, C.pine); fillPoly(g, lower, C.pine); fillPoly(g, box, C.pine); fillPoly(g, top, mix(C.pine, '#FFF4E0', 0.12));
        grain(g, rr, a, h * 0.5, b, h, mix(C.pine, '#6B4A28', 0.5), 14, true);
        const mid = (a + b) / 2;
        for (const [d0, d1] of [[a + 0.012, mid - 0.003], [mid + 0.003, b - 0.012]]) {
          g.strokeStyle = 'rgba(90,60,30,0.4)'; g.lineWidth = 0.0012; g.strokeRect(d0, h * 0.56, d1 - d0, h * 0.34);
          g.fillStyle = '#7A5A38'; g.beginPath(); g.arc((d0 + d1) / 2, h * 0.73, 0.003, 0, 7); g.fill();
        }
        // the print: peach and ochre circles on cream, a thin white frame
        fillPoly(g, print, '#FBF8F1');
        g.save(); pathOf(g, print); g.clip();
        g.fillStyle = C.printPeach; g.beginPath(); g.arc(px - pw * 0.12, h + ph * 0.6, pw * 0.3, 0, 7); g.fill();
        g.fillStyle = C.printOchre; g.globalAlpha = 0.9; g.beginPath(); g.arc(px + pw * 0.16, h + ph * 0.34, pw * 0.22, 0, 7); g.fill();
        g.fillStyle = mix(C.printPeach, '#FFFFFF', 0.35); g.globalAlpha = 0.9; g.beginPath(); g.arc(px + pw * 0.12, h + ph * 0.75, pw * 0.12, 0, 7); g.fill();
        g.restore(); g.strokeStyle = '#E2DDD2'; g.lineWidth = 0.002; pathOf(g, print); g.stroke();
        fillPoly(g, vase1, C.vase); fillPoly(g, vase2, mix(C.vase, C.printOchre, 0.25));
        shade(g, vx - 0.02, h, v2x + 0.016, h + 0.07, 0.18);
      },
    };
  },
  ficus(p, C) { // the basket and trunk; the crown is a moving part (see build)
    const x = p.x, h = p.h ?? 0.36, bw = p.w ?? 0.075, bh = bw * 0.75;
    const basket = [[x - bw / 2, 0], [x + bw / 2, 0], [x + bw / 2 + 0.008, bh], [x - bw / 2 - 0.008, bh]];
    const trunk = [[x - 0.004, bh - 0.004], [x + 0.004, bh - 0.004], [x + 0.006, h * 0.55], [x + 0.002, h * 0.72], [x - 0.003, h * 0.72], [x - 0.002, h * 0.55]];
    return {
      cards: [trunk, basket], box: [x - (p.crown ?? 0.1) - 0.02, x + (p.crown ?? 0.1) + 0.02, h + 0.02], crownAt: [x, h * 0.5],
      draw(g) { fillPoly(g, trunk, '#7A6448'); weave(g, basket, x - bw / 2 - 0.008, 0, x + bw / 2 + 0.008, bh, C.basket); },
    };
  },
  chair(p, C) {
    const x = p.x, w = p.w ?? 0.06, sh = p.h ?? 0.075, bh = sh * 1.9;
    const seat = R(x - w / 2, sh - 0.008, x + w / 2, sh), back = roundRect(x - w / 2 + 0.002, sh + 0.035, x + w / 2 - 0.002, bh, 0.004);
    const legs = [R(x - w / 2, 0, x - w / 2 + 0.006, bh), R(x + w / 2 - 0.006, 0, x + w / 2, bh)], bar = R(x - w / 2, 0.025, x + w / 2, 0.03);
    return {
      cards: [back, seat, bar, ...legs], box: [x - w / 2 - 0.004, x + w / 2 + 0.004, bh + 0.004],
      draw(g) {
        g.fillStyle = C.chair; g.beginPath(); g.roundRect(x - w / 2 + 0.002, sh + 0.035, w - 0.004, bh - sh - 0.035, 0.004); g.fill();
        for (const q of [seat, bar, ...legs]) fillPoly(g, q, C.chair);
        shade(g, x - w / 2, 0, x + w / 2, bh, 0.18);
        g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(x - w / 2 + 0.004, bh - 0.006, w - 0.008, 0.003);
      },
    };
  },
  arclamp(p, C) { // a tall arc floor lamp: a round marble base, a steel arc up and over, a dome shade that glows at night
    const x = p.x, y = p.y ?? 0, to = p.to ?? x + 0.26, top = p.top ?? 0.6, sy = p.shadeY ?? 0.38, sw = p.shadeW ?? 0.09, sh = sw * 0.5, t = p.thick ?? 0.0045;
    const sg = Math.sign(to - x) || 1, P = [[x, y + 0.012], [x - 0.012 * sg, top * 1.02], [to - 0.02 * sg, top * 1.06], [to, sy + sh + 0.025]], n = 48, mid = [];
    const at = (u) => { const v = 1 - u; return [0, 1].map((i) => v * v * v * P[0][i] + 3 * v * v * u * P[1][i] + 3 * v * u * u * P[2][i] + u * u * u * P[3][i]); };
    for (let i = 0; i <= n; i++) mid.push(at(i / n));
    const L = [], Rt = [];
    for (let i = 0; i <= n; i++) {
      const a = mid[Math.max(0, i - 1)], b = mid[Math.min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * t / 2, ny = dx / l * t / 2;
      L.push([mid[i][0] + nx, mid[i][1] + ny]); Rt.push([mid[i][0] - nx, mid[i][1] - ny]);
    }
    const arc = [...L, ...Rt.reverse()];
    const stem = R(to - 0.0015, sy + sh - 0.002, to + 0.0015, sy + sh + 0.027);
    const dome = []; for (let i = 0; i <= 20; i++) { const a = Math.PI * (i / 20); dome.push([to + Math.cos(a) * sw / 2, sy + Math.sin(a) * sh]); }
    const base = roundRect(x - 0.03, y, x + 0.03, y + 0.016, 0.007);
    const xs = mid.map((q) => q[0]);
    return {
      cards: [arc, stem, dome, base], box: [Math.min(...xs, to - sw / 2, x - 0.03) - 0.006, Math.max(...xs, to + sw / 2, x + 0.03) + 0.006, Math.max(...mid.map((q) => q[1])) + 0.006],
      lamp: [to, sy - 0.004], glow: p.glow ?? 0.1, glowOpacity: 0.7, light: true,
      draw(g) {
        fillPoly(g, arc, C.steel); fillPoly(g, stem, C.steel);
        fillPoly(g, dome, C.shade); shade(g, to - sw / 2, sy, to + sw / 2, sy + sh, 0.3);
        g.fillStyle = mix(C.shade, '#6E6A60', 0.35); g.fillRect(to - sw / 2, sy, sw, 0.004);
        g.fillStyle = C.marble; g.beginPath(); g.roundRect(x - 0.03, y, 0.06, 0.016, 0.007); g.fill(); shade(g, x - 0.03, y, x + 0.03, y + 0.016, 0.2);
      },
      lit(g) { g.fillStyle = '#FFD9A0'; g.fillRect(to - sw / 2, sy, sw, 0.005); g.fillStyle = 'rgba(255,200,130,0.35)'; fillPoly(g, dome, 'rgba(255,200,130,0.3)'); },
    };
  },
  parcel(p) { // the box and the bag are moving parts (see build): here only the room they take, bag up and flaps open
    const x = p.x, w = p.w ?? 0.13, h = p.h ?? 0.105, d = p.d ?? 0.05, bagH = p.bagH ?? 0.1, rise = p.rise ?? 0.075;
    return { cards: [], draw() {}, box: [x - w / 2 - 0.01, x + w / 2 + 0.01, Math.max(h + rise + 0.004, h + d * 0.5)], parcel: { x, w, h, d, bagH, bagW: p.bagW ?? bagH * 0.633, rise } };
  },
};

// ---------------------------------------------------------------- the plan, shared by declare and build
function plan(s, C = colors({})) {
  const r = rng(s.seed ?? 5);
  const items = (s.items || []).map((p) => { const k = KINDS[p.kind]; if (!k) throw new Error(`studio-layer: no item kind '${p.kind}' (one of ${Object.keys(KINDS).join(', ')})`); return { p, ...k(p, C, r) }; });
  const reach = [0.03, 0.03], height = [0.012, 0.012];
  const take = (x0, x1, top) => {
    if (x0 < 0) { reach[0] = Math.max(reach[0], -x0); height[0] = Math.max(height[0], top); }
    if (x1 > 0) { reach[1] = Math.max(reach[1], x1); height[1] = Math.max(height[1], top); }
  };
  for (const it of items) {
    take(it.box[0], it.box[1], it.box[2]);
    if (it.p.kind === 'mug' && it.p.steam !== false) { const st = steamOf(it); take(st.x - 0.03, st.x + 0.03, st.y + st.rise + st.h * 1.35 + 0.005); }
  }
  if (s.wall) { const [L, Rr] = s.reach || [0.9, 0.9]; take(-L, Rr, s.wall.h ?? 0.3); }
  if (s.reach) for (const i of [0, 1]) reach[i] = Math.max(reach[i], s.reach[i]);
  return { items, reach: reach.map((v) => v + 0.005), height: height.map((v) => v + 0.004) };
}
const steamOf = (it) => ({ x: it.steam.x, y: it.steam.y, h: it.p.steamH ?? 0.05, rise: it.p.steamRise ?? 0.07, grow: 1.35 });
function studioDeclare(s, book) {
  const { theta, gamma } = vAngles(s, book), P = plan(s);
  const out = { vlayers: [{ name: s.id || 'studio', x0: s.x0, theta, gamma, reach: P.reach, height: P.height }], slots: [] };
  if (P.items.some((it) => it.parcel)) { const t = s.tab || {}; out.slots.push({ page: t.page || 'near', u0: (t.u ?? 0.5) - 0.03, u1: (t.u ?? 0.5) + 0.03, x0: -0.87, x1: -0.55 }); }
  return out;
}

function makeClock(aspect, o = {}) {
  // a flip clock, the screensaver: two dark cards on the black screen, the hour and the minutes of the reader's own
  // clock. When a card changes, its top half falls over the split onto the new number. A tap flips both to the date.
  const W = 1000, H = W / aspect, c = document.createElement('canvas');
  c.width = 1024; c.height = Math.round(1024 / aspect);
  const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const FLIP = 0.6, MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const ch = H * 0.66, cw = Math.min(400, ch * 1.02), gap = 36, cy = (H - ch) / 2, xs = [500 - gap / 2 - cw, 500 + gap / 2];
  let night = false, dateFor = 0, cards = null;
  const now = () => {
    const d = new Date();
    return dateFor > 0 ? [MON[d.getMonth()], String(d.getDate())] : [String(d.getHours() % 12 || 12), String(d.getMinutes()).padStart(2, '0')];
  };
  const face = (x, txt, half) => { // one half of a card: 0 the top, 1 the bottom
    g.save(); g.beginPath(); g.rect(x, half ? cy + ch / 2 : cy, cw, ch / 2); g.clip();
    g.fillStyle = night ? '#242321' : '#2B2A27'; g.beginPath(); g.roundRect(x, cy, cw, ch, 22); g.fill();
    g.fillStyle = night ? '#E8DFC8' : '#D8D3C6'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `500 ${Math.round(ch * (txt.length > 2 ? 0.42 : 0.62))}px "Martian Mono", ui-monospace, monospace`;
    g.fillText(txt, x + cw / 2, cy + ch / 2 + ch * 0.03);
    if (!half) { g.fillStyle = 'rgba(255,255,255,0.04)'; g.fillRect(x, cy, cw, ch / 2); }
    g.restore();
  };
  const draw = () => {
    g.setTransform(c.width / W, 0, 0, c.height / H, 0, 0);
    g.fillStyle = '#0E0E0D'; g.fillRect(0, 0, W, H);
    for (const [i, cd] of cards.entries()) {
      const x = xs[i], t = cd.t, e = t < 0 ? 1 : Math.min(1, t / FLIP);
      face(x, cd.to, 0); // the new top waits under the falling flap
      face(x, e < 0.5 ? cd.from : cd.to, 1);
      if (e < 1) { // the flap: the old top folds down to the split, then the new bottom unfolds from it
        const k = e < 0.5 ? Math.cos(Math.PI * e) : -Math.cos(Math.PI * e), half = e < 0.5 ? 0 : 1;
        g.save(); g.translate(0, cy + ch / 2); g.scale(1, Math.max(k, 0.001)); g.translate(0, -(cy + ch / 2));
        face(x, half ? cd.to : cd.from, half); g.restore();
        g.fillStyle = `rgba(0,0,0,${0.35 * (1 - k)})`; g.fillRect(x, half ? cy + ch / 2 : cy, cw, ch / 2);
      }
      g.fillStyle = '#0E0E0D'; g.fillRect(x - 2, cy + ch / 2 - 3, cw + 4, 6); // the split
      for (const sx of [x - 3, x + cw - 3]) { g.fillStyle = '#3A3936'; g.fillRect(sx, cy + ch / 2 - 10, 6, 20); } // the hinges
    }
    tex.needsUpdate = true;
  };
  const set = (vals, cut) => { let moved = false; for (const [i, v] of vals.entries()) if (cards[i].to !== v) { cards[i] = { from: cards[i].to, to: v, t: cut ? -1 : 0 }; moved = true; } return moved; };
  cards = now().map((v) => ({ from: v, to: v, t: -1 }));
  draw();
  document.fonts?.load('500 100px "Martian Mono"').then(draw, () => {});
  return {
    tex,
    setNight(n) { if (n === night) return; night = n; draw(); },
    // a tap: the date for a few seconds, then the time again
    next() { dateFor = o.dateFor ?? 4; set(now(), false); draw(); },
    tick(dt, loops) {
      if (dateFor > 0 && (dateFor -= dt) <= 0) dateFor = 0;
      let dirty = set(now(), !loops), any = false;
      for (const cd of cards) if (cd.t >= 0) { dirty = true; cd.t = loops ? cd.t + dt : FLIP; if (cd.t >= FLIP) cd.t = -1; else any = true; }
      if (dirty) draw();
      return any || dateFor > 0;
    },
  };
}

// printTexture, drawn a part at a time with a yield between (one print of the whole layer is a long task on a phone)
function* printSteps(box, parts, pxPerUnit, maxPx) {
  const w = box[2] - box[0], h = box[3] - box[1];
  const k = Math.max(w, h) * pxPerUnit > maxPx ? maxPx / Math.max(w, h) : pxPerUnit;
  const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(w * k)); c.height = Math.max(2, Math.round(h * k));
  const g = c.getContext('2d');
  for (const draw of parts) { g.setTransform(k, 0, 0, -k, -box[0] * k, box[3] * k); g.save(); draw(g, k); g.restore(); yield; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ---------------------------------------------------------------- build (a generator: it yields between prints, cards and merges)
export function* studioLayer(ctx, s) {
  const pal = ctx.palette, C = colors(pal), { theta, gamma } = vAngles(s, ctx.book), P = plan(s, C), [rL, rR] = P.reach;
  const frames = layerFrames(s.x0, theta, gamma);
  const r = rng((s.seed ?? 5) + 50);
  const top = Math.max(...P.height, 0.05);
  const box = [-rL - 0.02, -0.01, rR + 0.02, top + 0.02];
  const wall = s.wall, wins = wall ? (wall.windows || []) : [];
  const F = 0.008; // window frame
  const panes = [];
  for (const w of wins) {
    const [a, b] = w.x, [y0, y1] = w.y, cols = w.cols ?? 2, rows = w.rows ?? 3, pw = (b - a - F * (cols + 1)) / cols, ph = (y1 - y0 - F * (rows + 1)) / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) panes.push([a + F + i * (pw + F), y0 + F + j * (ph + F), pw, ph]);
  }
  const drawWall = (g) => {
    if (wall) {
      const wh = wall.h ?? 0.3;
      g.fillStyle = C.wall; g.fillRect(-rL, 0, rL + rR, wh);
      for (let i = 0; i < 90; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(120,110,100,0.035)'; g.beginPath(); g.ellipse(-rL + r() * (rL + rR), r() * wh, 0.04 + r() * 0.06, 0.02 + r() * 0.04, 0, 0, 7); g.fill(); }
      g.fillStyle = C.skirting; g.fillRect(-rL, 0, rL + rR, 0.018); g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(-rL, 0.018, rL + rR, 0.002);
      for (const w of wins) {
        const [a, b] = w.x, [y0, y1] = w.y;
        g.fillStyle = 'rgba(90,80,70,0.12)'; g.fillRect(a - 0.006, y0 - 0.008, b - a + 0.012, y1 - y0 + 0.012); // the reveal's shadow
        g.fillStyle = C.windowFrame; g.fillRect(a - 0.004, y0 - 0.006, b - a + 0.008, y1 - y0 + 0.01);
        g.fillStyle = 'rgba(0,0,0,0.07)'; g.fillRect(a - 0.01, y0 - 0.012, b - a + 0.02, 0.008); // the sill
        g.fillStyle = mix(C.windowFrame, '#FFFFFF', 0.5); g.fillRect(a - 0.012, y0 - 0.006, b - a + 0.024, 0.006);
      }
    }
    if (!wall) { g.fillStyle = s.strip || C.strip; g.fillRect(-rL, 0, rL + rR, 0.007); } // a low strip on the floor: a V-fold needs paper on both pages
  };
  const lits = P.items.filter((it) => it.lit);
  yield;
  const tex = yield* printSteps(box, [drawWall, ...P.items.map((it) => (g) => it.draw(g, r))], 1400, 2048);
  yield;
  const em = lits.length ? printTexture(box, (g) => { g.fillStyle = '#000'; g.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]); for (const it of lits) it.lit(g); }, 500, 1024) : null;
  yield;
  const mat = paperMaterial('#fff', em ? { map: tex, emissiveMap: em, emissive: '#ffffff', noCache: true } : { map: tex, noCache: true });
  const root = new THREE.Group();
  let z = 0;
  const add = (shape, edge) => { const m = card(shape instanceof THREE.Shape ? shape : polyShape(shape), { material: mat, edgeColor: edge, depth: 0.004, uvBox: box, curveSegments: 8 }); m.position.z = z; root.add(m); z += 0.0006; return m; };
  if (wall) { add(rect(-rL, 0, rR, wall.h ?? 0.3), C.wall); z = 0.004; }
  else { add(rect(-rL, 0, rR, 0.007), s.strip || C.strip); z = 0.002; }
  for (const it of P.items) {
    if (it.p.z != null) z = it.p.z;
    for (const c of it.cards) add(c, C.wall);
    it.front = z + 0.0015; // just in front of its last card
    yield;
  }
  const halves = yield* splitAtCreaseSteps(root);
  for (const side of ['left', 'right']) { yield; mergeStatic(halves[side]); }
  yield;
  const parts = [];
  for (const side of ['left', 'right']) {
    parts.push(halfPart(halves[side], frames, side));
    const g = new THREE.Group(), st = aoStrip(side === 'left' ? -rL + 0.01 : 0, side === 'left' ? 0 : rR - 0.01, 0.05, s.footStrength ?? 0.22); st.position.z = -0.006; g.add(st);
    parts.push(halfPart(g, frames, side, { ao: true }));
  }
  const targets = []; for (const side of ['left', 'right']) halves[side].traverse((m) => { if (m.isMesh && m.userData.aoBase == null) targets.push(m); });
  const sideOf = (x) => (x < 0 ? 'left' : 'right');

  // the window glass: daylight by day, deep blue at night (a pane each, just in front of the wall)
  const glassMat = paperMaterial('#fff', { noCache: true, grain: 0.06 }); glassMat.emissive = col('#ffffff');
  const glassDay = col(C.glassDay), glassNight = col(C.glassNight);
  glassMat.color.copy(glassDay); glassMat.emissiveIntensity = s.daylight ?? 0.32;
  for (const side of ['left', 'right']) {
    const g = new THREE.Group();
    for (const [x, y, w, h] of panes) {
      if ((x + w / 2 < 0) !== (side === 'left')) continue;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat); m.position.set(x + w / 2, y + h / 2, 0.0026); m.receiveShadow = true; g.add(m);
    }
    if (g.children.length) parts.push(halfPart(g, frames, side));
  }
  yield;

  // the moving parts: the hand on its wrist, the ficus crown, the steam off the mug, glows
  const glows = [], steams = [], crowns = [], hands = [], screens = [], taps = [], noteSets = [], pics = [];
  for (const it of P.items) {
    const p = it.p;
    if (p.kind === 'hand') {
      const s1 = p.s ?? 1, [wx, wy] = it.wrist, wood = C.handWood, hg = new THREE.Group(); hg.position.set(wx, wy, 0.006 + (p.z ?? 0));
      const hb = [-0.035 * s1, -0.005 * s1, 0.035 * s1, 0.085 * s1];
      const fingers = [[-0.012, 0.04, 0.042], [-0.004, 0.044, 0.05], [0.004, 0.043, 0.047], [0.012, 0.04, 0.038]].map(([fx, fy, L]) => [fx * s1, fy * s1, L * s1]);
      const htex = printTexture(hb, (g) => {
        g.fillStyle = wood; g.fillRect(hb[0], hb[1], hb[2] - hb[0], hb[3] - hb[1]);
        grain(g, rng(3), hb[0], hb[1], hb[2], hb[3], '#7A5430', 26);
        g.strokeStyle = 'rgba(70,45,20,0.45)'; g.lineWidth = 0.0009 * s1;
        for (const [fx, fy, L] of fingers) for (const k of [0.38, 0.7]) { g.beginPath(); g.moveTo(fx - 0.0035 * s1, fy + L * k); g.lineTo(fx + 0.0035 * s1, fy + L * k); g.stroke(); }
        g.beginPath(); g.moveTo(-0.014 * s1, 0.04 * s1); g.lineTo(0.016 * s1, 0.04 * s1); g.stroke();
        shade(g, hb[0], hb[1], hb[2], hb[3], 0.2);
      }, 2400, 512);
      yield;
      const hm = paperMaterial('#fff', { map: htex, noCache: true });
      const shapes = [roundRect(-0.016 * s1, 0, 0.016 * s1, 0.044 * s1, 0.006 * s1), roundRect(-0.004 * s1, -0.004 * s1, 0.004 * s1, 0.006 * s1, 0.002 * s1)];
      for (const [fx, fy, L] of fingers) shapes.push(roundRect(fx - 0.0036 * s1, fy, fx + 0.0036 * s1, fy + L, 0.0034 * s1));
      const thumb = new THREE.Group(); thumb.position.set(-0.015 * s1, 0.012 * s1, 0); thumb.rotation.z = 0.75;
      const tm = card(roundRect(-0.0038 * s1, 0, 0.0038 * s1, 0.03 * s1, 0.0035 * s1), { material: hm, edgeColor: wood, depth: 0.003, curveSegments: 4 }); thumb.add(tm);
      for (const sh of shapes) hg.add(card(sh, { material: hm, edgeColor: wood, depth: 0.004, uvBox: hb, curveSegments: 4 }));
      hg.add(thumb);
      yield;
      const proxy = new THREE.Mesh(new THREE.BoxGeometry(0.08 * s1, 0.12 * s1, 0.03), new THREE.MeshBasicMaterial({ visible: false })); proxy.userData.hitProxy = true;
      const ph = new THREE.Group(); ph.position.set(wx, wy + 0.03 * s1, 0.012 + (p.z ?? 0)); ph.add(proxy);
      const holder = new THREE.Group(); holder.add(hg, ph);
      parts.push(halfPart(holder, frames, sideOf(wx)));
      const meshes = []; hg.traverse((m) => { if (m.isMesh) meshes.push(m); });
      hands.push({ hg, ph, proxy, meshes, t: -1, hover: 0, z: 0.006 + (p.z ?? 0) });
    }
    if (p.kind === 'ficus') {
      const [cx, cy] = it.crownAt, cr = rng(p.seed ?? 11), h = p.h ?? 0.36, spread = p.crown ?? 0.1;
      const crown = new THREE.Group(); crown.position.set(cx, cy, 0.004 + (p.z ?? 0));
      const leaves = [];
      for (let i = 0; i < (p.leaves ?? 150); i++) {
        const a = cr() * Math.PI * 2, rr = Math.sqrt(cr()), lx = Math.cos(a) * rr * spread * (0.8 + 0.25 * Math.sin(a * 3)), ly = (h - cy) * 0.5 + Math.sin(a) * rr * (h - cy) * 0.48;
        leaves.push(leafPts(lx, ly, cr() * Math.PI * 2, 0.024 + cr() * 0.01, 0.0085));
      }
      const cb = [-spread - 0.04, -0.06, spread + 0.04, h - cy + 0.05];
      const ctex = printTexture(cb, (g) => { for (const [i, L] of leaves.entries()) { fillPoly(g, L, [C.leaf, C.leafLight, C.leafDark][i % 3]); g.strokeStyle = 'rgba(30,40,20,0.35)'; g.lineWidth = 0.0006; g.beginPath(); g.moveTo(L[0][0], L[0][1]); g.lineTo(L[10][0], L[10][1]); g.stroke(); } }, 1400, 1024);
      const cm = paperMaterial('#fff', { map: ctex, noCache: true });
      // a few branches from the trunk's head into the crown
      for (const [bx, by] of [[-0.06, 0.12], [0.05, 0.14], [0.0, 0.18], [-0.03, 0.07], [0.03, 0.06]]) crown.add(card(polyShape([[-0.002, -0.01], [0.002, -0.01], [bx + 0.0015, by], [bx - 0.0015, by]]), { color: '#7A6448', depth: 0.003, curveSegments: 1 }));
      let lz = 0.001;
      yield;
      for (const [i, L] of leaves.entries()) { const m = card(polyShape(L), { material: cm, edgeColor: C.leaf, depth: 0.002, uvBox: cb, curveSegments: 1 }); m.position.z = lz; lz += 0.00012; crown.add(m); if (i % 20 === 19) yield; }
      yield;
      mergeStatic(crown);
      parts.push(halfPart(new THREE.Group().add(crown), frames, sideOf(cx)));
      crowns.push({ crown, ph: crowns.length * 1.7 });
      yield;
    }
    if (p.kind === 'mug' && p.steam !== false) {
      const st = steamOf(it), steam = vellumSteam(pal, { ...st, wisps: p.wisps ?? 3, period: p.steamPeriod ?? 4.5, opacity: p.steamOpacity ?? 0.9, z: 0.004 + (p.z ?? 0), drift: 0.015 });
      parts.push(halfPart(new THREE.Group().add(steam.group), frames, sideOf(st.x), { noFit: true }));
      steams.push(steam);
    }
    if (p.kind === 'monitor') {
      const [x0, y0, x1, y1] = it.screen, sm = paperMaterial('#fff', { noCache: true, grain: 0.04, bump: 0.02 }); sm.emissive = col('#F4F8FF'); sm.emissiveIntensity = s.screenDay ?? 0.3;
      let pic = null;
      if (p.picture !== false) { pic = makeClock((x1 - x0) / (y1 - y0), { dateFor: p.dateFor }); pics.push(pic); sm.userData.pic = pic; sm.map = sm.emissiveMap = pic.tex; yield; }
      else sm.color.set(C.screen);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), sm); scr.position.set((x0 + x1) / 2, (y0 + y1) / 2, it.front); scr.receiveShadow = true; scr.userData.noAO = true;
      screens.push(sm); parts.push(halfPart(new THREE.Group().add(scr), frames, sideOf(x0))); // no glow sprite: facing the camera it cut across the screen
      if (pic) taps.push({ targets: [scr], run() { pic.next(); }, hover() {} });
    }
    if (it.phones && s.notes !== false) { // a tap on the headphones: paper music notes float up and fade
      const [hx, hy] = it.phones, ng = new THREE.Group(), notes = [];
      for (let i = 0; i < 4; i++) {
        const m = paperMaterial(i % 2 ? C.red : '#2B2723', { noCache: true }); m.transparent = true; m.opacity = 0;
        const sc = (0.9 + (i % 3) * 0.2) * 1.6, n = new THREE.Group(), head = [];
        for (let k = 0; k < 14; k++) { const t = (k / 14) * Math.PI * 2; head.push([Math.cos(t) * 0.0058 * sc * Math.cos(-0.35) - Math.sin(t) * 0.004 * sc * Math.sin(-0.35), Math.cos(t) * 0.0058 * sc * Math.sin(-0.35) + Math.sin(t) * 0.004 * sc * Math.cos(-0.35)]); }
        const stem = [[0.0042, 0.001], [0.006, 0.001], [0.006, 0.013], [0.0115, 0.007], [0.013, 0.009], [0.006, 0.019], [0.0042, 0.019]].map(([x, y]) => [x * sc, y * sc]);
        for (const sh of [head, stem]) n.add(card(polyShape(sh), { material: m, edgeMaterial: m, depth: 0.0015, curveSegments: 1 }));
        n.visible = false; ng.add(n); notes.push({ n, m, d: i * 0.3, sx: (i % 2 ? 1 : -1) * 0.01 });
      }
      const proxy = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.03), new THREE.MeshBasicMaterial({ visible: false })); proxy.userData.hitProxy = true; proxy.position.set(hx, hy + 0.01, 0.012);
      ng.add(proxy); // the part's own matrix is the fold frame, so the lift off the print goes on each note
      parts.push(halfPart(noAO(ng), frames, sideOf(hx), { noFit: true }));
      const set = { notes, t: -1, hx, hy, z: 0.016 + (p.z ?? 0) };
      noteSets.push(set); taps.push({ targets: [proxy], run() { set.t = 0; }, hover() {} });
    }
    if (it.lamp) { const [lx, ly] = it.lamp, gl = glowSprite(pal.lamp || C.lamp, it.glow ?? 0.12); gl.position.set(lx, ly, 0.014 + (p.z ?? 0)); glows.push([gl, it.glowOpacity ?? 0.8, !!it.light]); parts.push(halfPart(noAO(new THREE.Group().add(gl)), frames, sideOf(lx), { noFit: true })); }
  }
  yield;

  // the coffee box: a pull-tab (or a tap) swings its flaps up and lifts a bag out; each pull brings the next roaster
  let parcel = null;
  const pit = P.items.find((it) => it.parcel);
  if (pit) {
    const { x, w, h, d, bagH, bagW, rise } = pit.parcel, pp = pit.p, side = sideOf(x);
    const kraft = C.kraft, inner = mix(kraft, '#F2E2C4', 0.35), fb = [x - w / 2, 0, x + w / 2, h], sb = [0, 0, d, h], lb = [x - w / 2, 0, x + w / 2, d / 2];
    const ftex = printTexture(fb, (g) => {
      g.fillStyle = kraft; g.fillRect(fb[0], 0, w, h); grain(g, rng(8), fb[0], 0, fb[2], h, mix(kraft, '#6E4A22', 0.5), 14, true);
      const lx = x + w * 0.06, ly = h * 0.2; g.fillStyle = '#F7F5EF'; g.fillRect(lx, ly, w * 0.32, h * 0.34); // the shipping label
      g.fillStyle = '#3A3632';
      for (let i = 0; i < 3; i++) g.fillRect(lx + w * 0.03, ly + h * (0.26 - i * 0.055), w * (0.22 - i * 0.05), h * 0.02);
      for (let i = 0; i < 13; i++) g.fillRect(lx + w * 0.03 + i * w * 0.019, ly + h * 0.035, w * (i % 3 ? 0.006 : 0.011), h * 0.06); // a barcode
      g.strokeStyle = 'rgba(60,40,20,0.55)'; g.lineWidth = 0.0013; g.lineCap = 'round'; // this way up
      for (const ax of [x - w * 0.36, x - w * 0.28]) { g.beginPath(); g.moveTo(ax, h * 0.6); g.lineTo(ax, h * 0.8); g.moveTo(ax - 0.006, h * 0.74); g.lineTo(ax, h * 0.8); g.lineTo(ax + 0.006, h * 0.74); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(fb[0], h - 0.003, w, 0.003); shade(g, fb[0], 0, fb[2], h, 0.12);
    }, 2400, 512);
    yield;
    const stex = printTexture(sb, (g) => { g.fillStyle = mix(kraft, '#5A3A18', 0.2); g.fillRect(0, 0, d, h); g.fillStyle = C.tape; g.fillRect(d * 0.35, h - 0.018, d * 0.3, 0.018); }, 1500, 256);
    const ltex = printTexture(lb, (g) => { g.fillStyle = kraft; g.fillRect(lb[0], 0, w, d / 2); g.fillStyle = C.tape; g.fillRect(lb[0], d / 2 - 0.007, w, 0.007); g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(lb[0], d / 2 - 0.007, w, 0.0015); }, 1500, 512);
    const fm = paperMaterial('#fff', { map: ftex, noCache: true }), sm2 = paperMaterial('#fff', { map: stex, noCache: true }), lm = paperMaterial('#fff', { map: ltex, noCache: true });
    // the bags: one print per face, swapped while the bag is down in the box
    const texs = [];
    for (const f of pp.faces || []) { texs.push(faceTexture(f, bagW, bagH, 9000)); yield; }
    const bagMat = paperMaterial('#fff', texs.length ? { map: texs[0], noCache: true } : { noCache: true });
    const holder = new THREE.Group(), meshes = [];
    const put = (m, px, py, pz, ry = 0) => { m.position.set(px, py, pz); m.rotation.y = ry; meshes.push(m); return m; };
    const bag = new THREE.Group(); bag.position.set(0, 0.002, -d / 2);
    bag.add(put(card(roundRect(x - bagW / 2, 0, x + bagW / 2, bagH, 0.003), { material: bagMat, edgeColor: '#2E2B28', depth: 0.003, uvBox: [x - bagW / 2, 0, x + bagW / 2, bagH], curveSegments: 3 }), 0, 0, 0));
    holder.add(bag);
    holder.add(put(card(rect(fb[0], 0, fb[2], h), { material: fm, edgeColor: kraft, depth: 0.003, uvBox: fb, curveSegments: 1 }), 0, 0, 0));
    holder.add(put(card(rect(fb[0], 0, fb[2], h), { color: mix(kraft, '#5A3A18', 0.12), edgeColor: kraft, depth: 0.003, curveSegments: 1 }), 0, 0, -d));
    for (const sx of [fb[0], fb[2]]) holder.add(put(card(rect(0, 0, d, h), { material: sm2, edgeColor: kraft, depth: 0.003, uvBox: sb, curveSegments: 1 }), sx, 0, 0, Math.PI / 2));
    const flap = (z) => { const g = new THREE.Group(); g.position.set(0, h, z); g.add(put(card(rect(lb[0], 0, lb[2], d / 2), { material: lm, edgeColor: inner, depth: 0.0025, uvBox: lb, curveSegments: 1 }), 0, 0, 0)); holder.add(g); return g; };
    const front = flap(0), back = flap(-d);
    yield;
    parts.push(halfPart(holder, frames, side)); // not merged: its cards are the tap's targets
    const ao = new THREE.Group(), st = aoStrip(fb[0] - 0.012, fb[2] + 0.012, d + 0.03, 0.3); st.position.z = -d / 2; ao.add(st);
    parts.push(halfPart(ao, frames, side, { ao: true }));
    // every pull brings the next roaster: a bag the reader has seen is swapped as soon as it is back down in the box,
    // and a pull that starts while it is still out first dips it into the box (DIP s) for the swap, then lifts the next
    let idx = 0, up = false, pt = -1, dip = -1;
    const DIP = 0.6, hide = Math.max(0, (h - bagH - 0.002) / rise);
    const redo = () => { if (up && dip < 0) dip = 0; };
    const tab = makePullTab(ctx, { ...s.tab, page: s.tab?.page || 'near', color: s.tab?.color || pal.bridge || C.bridge, backTime: s.tab?.backTime ?? 1.4, onBegin: redo });
    parts.push(tab.part);
    parcel = {
      tab, meshes,
      get k() { return Math.max(tab.k, pt < 0 ? 0 : sstep(0, 0.7, pt) * (1 - sstep(2.3, 3.2, pt))); },
      poke() { redo(); pt = Math.min(pt < 0 ? 0 : pt, 0.7); },
      place() {
        const K = parcel.k, fk = sstep(0, 0.45, K), u = dip < 0 ? 0 : dip / DIP;
        const bk = sstep(0.3, 1, K) * (1 - sstep(0, 0.4, u) * (1 - sstep(0.6, 1, u)));
        front.rotation.x = -Math.PI / 2 + fk * 1.12 * Math.PI;
        back.rotation.x = Math.PI / 2 - fk * 0.72 * Math.PI;
        bag.position.y = 0.002 + rise * bk;
        if (bk > hide + 0.03 && (tab.pulling || pt >= 0)) up = true; // seen (the tab's idle hint does not count)
        else if (bk <= hide && up && texs.length > 1) { up = false; idx = (idx + 1) % texs.length; bagMat.map = texs[idx]; bagMat.needsUpdate = true; }
      },
      tick(dt) {
        const busy = tab.tick(dt);
        if (pt >= 0) { pt += dt; if (pt > 3.2) pt = -1; }
        if (dip >= 0) { dip += dt; if (dip > DIP) dip = -1; }
        parcel.place();
        return busy || pt >= 0 || dip >= 0;
      },
    };
    parcel.place();
    yield;
  }

  // the light switch: a layer with an `arclamp` on it (and `switch` not false) turns its lights on and off on a tap,
  // by day or night; the next change of theme hands them back to the hour
  const sw = P.items.some((it) => it.p.kind === 'arclamp' && it.p.switch !== false);
  let lastK = 0, on = null, onAt = 0;
  const lightsAt = (k) => (on === null ? k : on ? Math.max(k, 0.85) : 0);
  const applyLights = (k) => {
    lastK = k; if (on !== null && Math.abs(k - onAt) > 0.5) on = null;
    const L = sw ? lightsAt(k) : k;
    if (em) mat.emissiveIntensity = (s.glow ?? 1.1) * L;
    glassMat.color.copy(glassDay).lerp(glassNight, k); glassMat.emissiveIntensity = (s.daylight ?? 0.32) * (1 - k);
    for (const [gl, o, light] of glows) { const v = light && sw ? L : k; gl.material.opacity = o * v; gl.visible = v > 0.01; }
    for (const st of steams) st.lamp(k);
    for (const sm of screens) {
      sm.emissiveIntensity = (s.screenDay ?? 0.3) * (1 - k) + (s.screenNight ?? 0.75) * k;
      sm.userData.pic?.setNight(k > 0.5);
    }
    if (parcel) parcel.place();
  };
  ctx.lamp(applyLights);
  if (sw) taps.push({ targets, run() { on = !(lightsAt(lastK) > 0.5); onAt = lastK; applyLights(lastK); }, hover() {} });

  // the hand waves: a tap sets it rocking on its wrist (under reduced motion too, a short tip)
  const WAVE = 1.6;
  const pose = (hd) => {
    const u = hd.t < 0 ? -1 : hd.t / WAVE;
    hd.hg.rotation.z = u < 0 || u >= 1 ? 0 : 0.42 * Math.sin(Math.PI * u) * Math.sin(2 * Math.PI * 2 * u);
    hd.hg.position.z = hd.z + 0.003 * hd.hover;
  };
  const out = {
    parts, targets: [...targets, ...hands.flatMap((h) => h.meshes), ...(parcel ? parcel.meshes : [])],
    tick(t, dt, loops) {
      if (loops) { for (const st of steams) st.at(t); for (const c of crowns) c.crown.rotation.z = 0.035 * Math.sin(t * 0.8 + c.ph) + 0.012 * Math.sin(t * 2.1 + 1 + c.ph); }
      let busy = false;
      for (const hd of hands) if (hd.t >= 0) { hd.t += dt * (loops ? 1 : 3); if (hd.t >= WAVE) hd.t = -1; pose(hd); busy = true; }
      if (parcel && parcel.tick(dt)) busy = true;
      for (const pc of pics) if (pc.tick(dt, loops)) busy = true;
      for (const ns of noteSets) if (ns.t >= 0) {
        ns.t += dt; busy = true;
        for (const [i, q] of ns.notes.entries()) {
          const u = (ns.t - q.d) / 2.4;
          q.n.visible = u > 0 && u < 1;
          if (!q.n.visible) continue;
          q.n.position.set(ns.hx + q.sx + 0.012 * Math.sin(u * Math.PI * 2 + i), ns.hy + 0.025 + 0.15 * u, ns.z);
          q.n.rotation.z = 0.25 * Math.sin(u * Math.PI * 3 + i);
          q.m.opacity = sstep(0, 0.12, u) * (1 - sstep(0.6, 1, u));
        }
        if (ns.t > 0.3 * (ns.notes.length - 1) + 2.4) { ns.t = -1; for (const q of ns.notes) q.n.visible = false; }
      }
      return busy ? 'fast' : loops && (steams.length || crowns.length) ? 'draw' : false;
    },
    mount: { layers: [{ x0: s.x0, frames }], frames, x0: s.x0, theta, gamma },
  };
  if (hands.length) {
    out.proxies = hands.map((h) => ({ mesh: h.ph, size: 0.09 }));
    out.pokes = hands.map((h) => ({ targets: [h.proxy, ...h.meshes], run() { if (h.t < 0) h.t = 0; }, hover(on) { h.hover = on ? 1 : 0; pose(h); } }));
    out.actions = { wave(i = 0) { const h = hands[i]; if (h && h.t < 0) h.t = 0; } };
  }
  if (taps.length) {
    out.pokes = [...(out.pokes || []), ...taps];
    const px = taps.flatMap((t) => t.targets.filter((m) => m.userData.hitProxy)).map((mesh) => ({ mesh, size: 0.07 }));
    if (px.length) out.proxies = [...(out.proxies || []), ...px];
  }
  if (parcel) {
    out.proxies = [...(out.proxies || []), ...parcel.tab.proxies];
    out.drag = parcel.tab.drag; out.nudge = () => parcel.tab.nudge();
    out.pokes = [...(out.pokes || []), { targets: parcel.meshes, run() { parcel.poke(); }, hover() {} }];
    out.actions = { ...(out.actions || {}), open(k = 1) { parcel.tab.set(k); parcel.place(); } };
  }
  return out;
}

// ---------------------------------------------------------------- ground: herringbone parquet, a jute rug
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
export const studioSidePrint = sidePrinter((g, { W, D, pal, ground, page }) => {
  const r = rng(page === 'near' ? 61 : 62), wood = pal.parquet || '#8E5534', dark = pal.parquetDark || '#6E3C24', light = pal.parquetLight || '#A86A43';
  g.fillStyle = dark; g.fillRect(-W / 2, 0, W, D);
  // herringbone: planks at +45 and -45 degrees in alternate columns, meeting at their ends
  const L = ground.plank ?? 0.07, T = L / 4, c45 = Math.SQRT1_2, cw = L * c45, step = T / c45;
  for (let col = 0, x = -W / 2 - cw; x < W / 2 + cw; col++, x += cw) {
    const dir = col % 2 ? 1 : -1;
    for (let u = -L + (col % 2) * step * 0.5; u < D + L; u += step) {
      g.save(); g.translate(x + (dir > 0 ? 0 : cw), u); g.rotate(dir > 0 ? Math.PI / 4 : (3 * Math.PI) / 4);
      g.fillStyle = mix(wood, r() < 0.5 ? light : dark, r() * 0.45); g.fillRect(0, 0, L, T * 0.93);
      g.restore();
    }
  }
  for (let i = 0; i < 50; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,240,220,0.06)' : 'rgba(40,20,10,0.06)'; g.beginPath(); g.ellipse(-W / 2 + r() * W, r() * D, 0.05 + r() * 0.1, 0.03 + r() * 0.06, r() * 3, 0, 7); g.fill(); }
  // the rug: x [a, b] along the gutter, u [far, near] across it (negative is the far page)
  const rug = ground.rug;
  if (rug) {
    const [a, b] = rug.x, [u0, u1] = rug.u, sg = page === 'near' ? 1 : -1, lo = Math.max(0, sg > 0 ? u0 : -u1), hi = sg > 0 ? u1 : -u0;
    if (hi > 0) {
      const jute = pal.rug || '#CDB58E', border = pal.rugBorder || mix(jute, '#5A4026', 0.35);
      g.fillStyle = jute; g.fillRect(a, lo, b - a, hi - lo);
      g.strokeStyle = mix(jute, '#6B5236', 0.25); g.lineWidth = 0.0016;
      for (let x = a + 0.005; x < b; x += 0.008) { g.globalAlpha = 0.35 + r() * 0.3; g.beginPath(); g.moveTo(x, lo); g.lineTo(x, hi); g.stroke(); }
      g.globalAlpha = 0.25; for (let u = lo; u < hi; u += 0.012) { g.beginPath(); g.moveTo(a, u); g.lineTo(b, u); g.stroke(); }
      g.globalAlpha = 1;
      const bw = 0.025; g.strokeStyle = border; g.lineWidth = 0.006;
      g.strokeRect(a + bw, (lo === 0 ? -1 : lo + bw), b - a - 2 * bw, (hi - (lo === 0 ? -1 : lo + bw)) - bw);
      g.fillStyle = 'rgba(0,0,0,0.14)'; g.fillRect(a - 0.004, lo, 0.004, hi - lo); g.fillRect(b, lo, 0.004, hi - lo); g.fillRect(a, hi, b - a, 0.004);
    }
  }
});

export const declares7 = { studioLayer: studioDeclare };
