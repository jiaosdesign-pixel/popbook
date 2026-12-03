// Kit, part 5: a desert garden on the side-bound panorama.
//   cactus-garden       one V-fold layer of desert plants, printed and die-cut: saguaros with arms, organ pipe clumps,
//                       clusters of pale columns, prickly pear pads, golden barrels, agaves, palo verde trees and
//                       rocks. Optional on the same layer: clouds that drift on their own (`clouds`), low garden
//                       lights at the plants' feet that wash them warm at night (`lights`), and a living succulent
//                       wheel on a post (`wheel`): rosettes in rings the reader turns with a finger, each ring at its
//                       own rate, like a kaleidoscope; a tap spins it once; with `wheel.tab` a pull-tab at the
//                       reader's edge turns it too, like a rack on a gear. And `butterflies`: a few small paper
//                       butterflies that flutter on their own about the plants, now flapping, now gliding.
//   ground:desert-side  red gravel with stones, a concrete path with scored joints down the gutter.
import * as THREE from 'three';
import { card, polyShape, printTexture, paperMaterial, aoStrip, glowSprite } from '../engine/paper.js';
import { sstep } from '../engine/motion.js';
import { vAngles } from './panorama.js';
import { splitAtCreaseSteps, makePullTab } from './panorama2.js';
import { mergeStatic, rng, ellipse, capsule } from './filoli.js';

function layerFrames(x0, theta, gamma) {
  const f = { right: new THREE.Matrix4(), left: new THREE.Matrix4() };
  let sp0 = null, phi0 = null;
  return (sp) => { if (sp !== sp0 || sp.phi !== phi0) { sp.vlayer(x0, theta, gamma, f); sp0 = sp; phi0 = sp.phi; } return f; };
}
const halfPart = (obj, frames, side, extra = {}) => ({ obj, frame: (sp, m) => m.copy(frames(sp)[side]), ...extra });
const noAO = (obj) => { obj.traverse((m) => { if (m.isMesh) m.userData.noAO = true; }); return obj; };
const col = (c) => new THREE.Color(c);
const mix = (a, b, t) => col(a).lerp(col(b), t).getStyle();

// ---------------------------------------------------------------- the plants: every one is a set of stems and blobs
// A stem: { pts (centreline from the foot up), w, color, dots, hair }; a blob: { shape, draw(g) }. Front view, y up.
function quad(p0, p1, p2, n = 14) {
  const out = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = (1 - t) ** 2, b = 2 * (1 - t) * t, c = t * t; out.push([a * p0[0] + b * p1[0] + c * p2[0], a * p0[1] + b * p1[1] + c * p2[1]]); }
  return out;
}
function normals(pts) {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    return [-dy / L, dx / L];
  });
}
// the outline of a stem: both sides of the centreline, a round tip
function stemOutline(pts, w) {
  const n = normals(pts), L = [], R = [], h = w / 2;
  pts.forEach((p, i) => { L.push([p[0] + n[i][0] * h, p[1] + n[i][1] * h]); R.push([p[0] - n[i][0] * h, p[1] - n[i][1] * h]); });
  const tip = pts[pts.length - 1], a0 = Math.atan2(n[n.length - 1][1], n[n.length - 1][0]), arc = [];
  for (let k = 1; k < 10; k++) { const a = a0 - (k / 10) * Math.PI; arc.push([tip[0] + Math.cos(a) * h, tip[1] + Math.sin(a) * h]); }
  return [...L, ...arc, ...R.reverse()];
}
const pathOf = (g, pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); };
function offsetLine(pts, o, ext) {
  const n = normals(pts), out = pts.map((p, i) => [p[0] + n[i][0] * o, p[1] + n[i][1] * o]);
  const a = out[out.length - 2], b = out[out.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
  out.push([b[0] + (dx / L) * ext, b[1] + (dy / L) * ext]);
  return out;
}
// print a ribbed column: a cylinder lit from the left, rib grooves, areoles along the ribs
function printStem(g, st, r) {
  const out = stemOutline(st.pts, st.w);
  g.save(); pathOf(g, out); g.clip();
  const base = st.color, light = mix(base, '#FFFDF2', 0.4), dark = mix(base, '#1E2418', 0.3);
  const R = Math.max(4, Math.round(st.w / 0.0068));
  for (let k = 0; k < R; k++) {
    const t = (k + 0.5) / R, o = -st.w / 2 + t * st.w;
    const shade = t < 0.3 ? mix(light, base, t / 0.3) : mix(base, dark, (t - 0.3) / 0.7);
    g.strokeStyle = shade; g.lineWidth = (st.w / R) * 1.08; g.lineCap = 'butt';
    const line = offsetLine(st.pts, o, st.w); g.beginPath(); line.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
  }
  // grooves between ribs, and the areoles
  for (let k = 1; k < R; k++) {
    const o = -st.w / 2 + (k / R) * st.w, line = offsetLine(st.pts, o, st.w);
    g.strokeStyle = 'rgba(25,30,20,0.28)'; g.lineWidth = Math.max(0.0007, (st.w / R) * 0.2);
    g.beginPath(); line.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
  }
  if (st.dots !== false) {
    const ribs = Math.max(2, Math.round(R * 0.5));
    for (let k = 0; k < ribs; k++) {
      const o = -st.w / 2 + ((k + 0.5) / ribs) * st.w * 0.9 + st.w * 0.05, line = offsetLine(st.pts, o, 0);
      let acc = r() * 0.012;
      for (let i = 1; i < line.length; i++) {
        const [ax, ay] = line[i - 1], [bx, by] = line[i], seg = Math.hypot(bx - ax, by - ay);
        for (let d = acc; d < seg; d += st.step ?? 0.011) {
          const x = ax + ((bx - ax) * d) / seg, y = ay + ((by - ay) * d) / seg;
          g.fillStyle = st.dots || 'rgba(40,36,28,0.55)'; g.beginPath(); g.arc(x, y, st.w * 0.045 + 0.0006, 0, 7); g.fill();
          if (st.hair) { g.strokeStyle = 'rgba(255,253,245,0.55)'; g.lineWidth = 0.0007; for (let q = 0; q < 3; q++) { const a = r() * 6.28; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * st.w * 0.22, y + Math.sin(a) * st.w * 0.22); g.stroke(); } }
        }
        acc = (acc - seg) % (st.step ?? 0.011); if (acc < 0) acc += st.step ?? 0.011;
      }
    }
  }
  g.restore();
}

const C0 = {
  saguaro: '#8C9A74', organ: '#6F7C5E', pale: '#B9B79C', pear: '#8D9C68', agave: '#7F979C', barrel: '#8FA35E', spine: '#E2C35C',
  trunk: '#93A86A', leaf: '#AFC285', rock: '#C29A7C', rust: '#8A4A2A', cloud: '#FBFBF8', cloudShade: '#C9CFDA',
};
function colors(pal) { const c = {}; for (const k of Object.keys(C0)) c[k] = pal[k] || C0[k]; return c; }

// Each kind returns { stems: [...], blobs: [...], box: [x0, x1, top] }
const KINDS = {
  saguaro(p, C) {
    const w = p.w ?? 0.05, h = p.h ?? 0.36, x = p.x, stems = [];
    for (const [side, at, out, up] of p.arms || []) {
      const a = at * h, aw = w * 0.74;
      stems.push({ pts: quad([x + side * w * 0.1, a], [x + side * (w / 2 + out), a - 0.004], [x + side * (w / 2 + out), a + up]), w: aw, color: p.color || C.saguaro });
    }
    stems.push({ pts: quad([x, -0.003], [x + (p.lean ?? 0) * 0.5, h * 0.5], [x + (p.lean ?? 0), h - w / 2], 10), w, color: p.color || C.saguaro, step: 0.013 });
    const out = Math.max(0, ...(p.arms || []).map((a) => a[2] + w * 0.4));
    return { stems, box: [x - w / 2 - out - 0.01, x + w / 2 + out + 0.01, h + 0.004] };
  },
  // organ pipe: stems from one foot, fanning out then rising
  organ(p, C, r) {
    const n = p.n ?? 8, w = p.w ?? 0.032, h = p.h ?? 0.36, spread = p.spread ?? 0.14, x = p.x, stems = [];
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2));
    for (const i of order) {
      const f = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, bx = x + f * w * n * 0.16, out = f * spread * (0.7 + 0.3 * r());
      const hi = h * (0.7 + 0.3 * r()) * (1 - 0.22 * Math.abs(f));
      stems.push({ pts: quad([bx, -0.003], [bx + out * (p.straight ? 0.3 : 1.15), hi * 0.2], [bx + out, hi - w / 2]), w: w * (0.85 + 0.25 * r()), color: p.color || C.organ, dots: p.dots, hair: p.hair, step: p.step });
    }
    return { stems, box: [x - spread - w * n * 0.16 - w, x + spread + w * n * 0.16 + w, h + 0.004] };
  },
  // a cluster of pale columns (old man cactus): straight, with white hair
  columns(p, C, r) { return KINDS.organ({ spread: 0.05, straight: true, color: p.color || C.pale, hair: true, dots: 'rgba(250,248,238,0.8)', step: 0.008, ...p }, C, r); },
  pear(p, C, r) {
    const h = p.h ?? 0.16, ry = h * 0.24, rx = ry * 0.76, x = p.x, pads = [];
    const grow = (cx, cy, rot, d) => {
      pads.push([cx, cy, rx * (1 - d * 0.12), ry * (1 - d * 0.12), rot]);
      if (d >= (p.depth ?? 2)) return;
      const kids = r() < 0.65 ? 2 : 1;
      for (let k = 0; k < kids; k++) {
        const a = rot + (kids === 1 ? (r() - 0.5) * 0.6 : (k ? 0.55 : -0.55)) + (r() - 0.5) * 0.2, tipx = cx - Math.sin(rot) * ry * 0.85, tipy = cy + Math.cos(rot) * ry * 0.85;
        const rr = ry * (1 - (d + 1) * 0.12);
        if (tipy + rr * 2 > h) continue;
        grow(tipx - Math.sin(a) * rr * 0.9, tipy + Math.cos(a) * rr * 0.9, a, d + 1);
      }
    };
    grow(x, ry * 0.92, 0, 0);
    const color = p.color || C.pear;
    const blobs = pads.map(([cx, cy, ax, ay, rot]) => ({
      shape: ellipse(cx, cy, ax, ay, rot),
      draw(g) {
        g.save(); g.translate(cx, cy); g.rotate(rot);
        const gr = g.createRadialGradient(-ax * 0.35, ay * 0.3, 0, 0, 0, ay * 1.1); gr.addColorStop(0, mix(color, '#FFFDF0', 0.25)); gr.addColorStop(1, mix(color, '#26301C', 0.3));
        g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, ax, ay, 0, 0, 7); g.fill();
        g.strokeStyle = mix(color, '#26301C', 0.4); g.lineWidth = 0.0012; g.stroke();
        for (let i = -3; i <= 3; i++) for (let j = -4; j <= 4; j++) {
          const dx = (i + (j % 2) * 0.5) * ax * 0.28, dy = j * ay * 0.22;
          if ((dx / ax) ** 2 + (dy / ay) ** 2 > 0.72) continue;
          g.fillStyle = 'rgba(245,238,210,0.75)'; g.beginPath(); g.arc(dx, dy, 0.0013, 0, 7); g.fill();
        }
        g.restore();
      },
    }));
    const xs = pads.map((q) => [q[0] - q[3], q[0] + q[3]]).flat();
    return { stems: [], blobs, box: [Math.min(...xs) - 0.005, Math.max(...xs) + 0.005, Math.max(...pads.map((q) => q[1] + q[3])) + 0.004] };
  },
  barrel(p, C) {
    const rr = p.r ?? 0.04, x = p.x, hy = rr * 0.86, pts = [];
    for (let i = 0; i <= 32; i++) { const a = -0.25 + (i / 32) * (Math.PI + 0.5); pts.push([x + Math.cos(a) * rr, Math.max(-0.003, rr * 0.62 + Math.sin(a) * hy)]); }
    const color = p.color || C.barrel;
    return {
      stems: [], box: [x - rr - 0.004, x + rr + 0.004, rr * 0.62 + hy + 0.006],
      blobs: [{
        shape: polyShape(pts),
        draw(g) {
          g.save(); pathOf(g, pts); g.clip();
          const gr = g.createLinearGradient(x - rr, 0, x + rr, 0); gr.addColorStop(0, mix(color, '#FFFDF0', 0.25)); gr.addColorStop(0.45, color); gr.addColorStop(1, mix(color, '#1E2418', 0.45));
          g.fillStyle = gr; g.fillRect(x - rr, -0.01, 2 * rr, 2 * rr + 0.02);
          for (let k = -5; k <= 5; k++) {
            const f = k / 6;
            g.strokeStyle = 'rgba(30,36,22,0.35)'; g.lineWidth = 0.001; g.beginPath(); g.ellipse(x, rr * 0.62, Math.abs(f) * rr + 0.0005, hy, 0, -Math.PI / 2, Math.PI / 2, f < 0); g.stroke();
            g.strokeStyle = p.spine || C.spine; g.lineWidth = 0.0009;
            for (let a = -1.3; a < 1.45; a += 0.22) { const sx = x + f * rr * Math.cos(a), sy = rr * 0.62 + Math.sin(a) * hy; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + 0.004, sy + 0.003); g.moveTo(sx, sy); g.lineTo(sx - 0.003, sy + 0.004); g.stroke(); }
          }
          g.fillStyle = mix(p.spine || C.spine, '#FFF6D0', 0.4); g.beginPath(); g.ellipse(x, rr * 0.62 + hy - 0.002, rr * 0.3, 0.005, 0, 0, 7); g.fill();
          g.restore();
        },
      }],
    };
  },
  agave(p, C, r) {
    const h = p.h ?? 0.1, x = p.x, n = p.n ?? 11, color = p.color || C.agave, blobs = [];
    const leaves = Array.from({ length: n }, (_, i) => ({ a: ((i / (n - 1)) * 2 - 1) * (p.fan ?? 1.25), i })).sort((q, w) => Math.abs(w.a) - Math.abs(q.a));
    let x0 = x, x1 = x, top = 0;
    for (const { a } of leaves) {
      const L = h * (0.62 + 0.38 * Math.cos(a)) * (0.9 + 0.2 * r()), bw = h * 0.13, bx = x + Math.sin(a) * 0.006;
      const tx = bx + Math.sin(a) * L, ty = 0.004 + Math.cos(a) * L * 0.92, mx = bx + Math.sin(a) * L * 0.45, my = 0.004 + Math.cos(a) * L * 0.45, nx = Math.cos(a), ny = -Math.sin(a);
      const pts = [[bx - nx * bw * 0.5, -0.003], [mx - nx * bw * 0.62, my - ny * bw * 0.62], [tx, ty], [mx + nx * bw * 0.62, my + ny * bw * 0.62], [bx + nx * bw * 0.5, -0.003]];
      x0 = Math.min(x0, tx, pts[1][0]); x1 = Math.max(x1, tx, pts[3][0]); top = Math.max(top, ty);
      blobs.push({
        shape: polyShape(pts),
        draw(g) {
          g.save(); pathOf(g, pts); g.clip();
          const gr = g.createLinearGradient(bx, 0, tx, ty); gr.addColorStop(0, mix(color, '#1E2A26', 0.25)); gr.addColorStop(0.7, color); gr.addColorStop(1, mix(color, '#F4F6EE', 0.3));
          g.fillStyle = gr; g.fillRect(Math.min(bx, tx) - bw, -0.01, Math.abs(tx - bx) + 2 * bw, ty + 0.02);
          g.strokeStyle = 'rgba(250,250,240,0.45)'; g.lineWidth = 0.0012; g.beginPath(); g.moveTo(bx, 0); g.lineTo(tx, ty); g.stroke();
          g.restore();
          g.strokeStyle = 'rgba(40,40,38,0.85)'; g.lineWidth = 0.0016; g.beginPath(); g.moveTo(tx - (tx - mx) * 0.08, ty - (ty - my) * 0.08); g.lineTo(tx, ty); g.stroke();
        },
      });
    }
    return { stems: [], blobs, box: [x0 - 0.004, x1 + 0.004, top + 0.004] };
  },
  // palo verde: a green trunk and branches under a light, airy crown
  tree(p, C, r) {
    const h = p.h ?? 0.3, w = p.w ?? 0.24, x = p.x, stems = [], blobs = [];
    const fork = [x + (r() - 0.5) * 0.02, h * 0.32];
    stems.push({ pts: quad([x, -0.003], [x, h * 0.16], fork, 6), w: 0.014, color: C.trunk, dots: false });
    for (let k = 0; k < 5; k++) { const f = (k / 4) * 2 - 1; stems.push({ pts: quad(fork, [fork[0] + f * w * 0.18, h * 0.5], [fork[0] + f * w * 0.36, h * (0.66 + 0.12 * (1 - Math.abs(f)))], 6), w: 0.0075, color: C.trunk, dots: false }); }
    const crowns = [];
    for (let k = 0; k < 7; k++) { const f = (k / 6) * 2 - 1; crowns.push([x + f * w * 0.4, h * (0.72 + 0.12 * (1 - f * f)) - 0.02 + r() * 0.02, w * (0.17 + 0.06 * r()), h * (0.12 + 0.04 * r())]); }
    for (const [cx, cy, ax, ay] of crowns) {
      blobs.push({
        shape: ellipse(cx, cy, ax, ay), alpha: true,
        draw(g) {
          const rr = rng(Math.round(cx * 1000 + cy * 777));
          g.save(); g.beginPath(); g.ellipse(cx, cy, ax, ay, 0, 0, 7); g.clip();
          g.fillStyle = C.leaf; g.fillRect(cx - ax, cy - ay, 2 * ax, 2 * ay);
          for (let i = 0; i < 260; i++) { const a = rr() * 6.28, d = Math.sqrt(rr()), px = cx + Math.cos(a) * ax * d, py = cy + Math.sin(a) * ay * d; g.strokeStyle = rr() < 0.45 ? mix(C.leaf, '#2E3A20', 0.35) : mix(C.leaf, '#FFFFF0', 0.3); g.lineWidth = 0.0016; g.beginPath(); g.moveTo(px, py); g.lineTo(px + 0.006 * Math.cos(a * 3), py + 0.006 * Math.sin(a * 3)); g.stroke(); }
          g.restore();
        },
      });
    }
    return { stems, blobs, box: [x - w * 0.62, x + w * 0.62, h + 0.01], blobsFirst: false };
  },
  rock(p, C, r) {
    const w = p.w ?? 0.06, h = p.h ?? 0.03, x = p.x, pts = [];
    for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI, k = 0.82 + 0.18 * r(); pts.push([x + Math.cos(a) * w * 0.5 * k, -0.003 + Math.sin(a) * h * k * (1.05 - 0.2 * Math.cos(a) ** 2)]); }
    const color = p.color || C.rock;
    return { stems: [], box: [x - w / 2 - 0.004, x + w / 2 + 0.004, h + 0.004], blobs: [{ shape: polyShape(pts), draw(g) { g.save(); pathOf(g, pts); g.clip(); const gr = g.createLinearGradient(x - w / 2, h, x + w / 2, 0); gr.addColorStop(0, mix(color, '#FFF8EC', 0.3)); gr.addColorStop(1, mix(color, '#3A2418', 0.35)); g.fillStyle = gr; g.fillRect(x - w, -0.01, 2 * w, h + 0.02); g.restore(); } }] };
  },
};

// ---------------------------------------------------------------- the plan, shared by declare and build
function cloudSize(c) { const w = c.w ?? 0.2; return { w, h: c.h ?? w * 0.46 }; }
function plan(s) {
  const C = colors({}), r = rng(s.seed ?? 7), items = (s.plants || []).map((p) => {
    const k = KINDS[p.kind]; if (!k) throw new Error(`cactus-garden: no plant kind '${p.kind}' (one of ${Object.keys(KINDS).join(', ')})`);
    return { p, ...k(p, C, r) };
  });
  const reach = [0.03, 0.03], height = [0.012, 0.012];
  const take = (x0, x1, top) => {
    if (x0 < 0) { reach[0] = Math.max(reach[0], -x0); height[0] = Math.max(height[0], top); }
    if (x1 > 0) { reach[1] = Math.max(reach[1], x1); height[1] = Math.max(height[1], top); }
  };
  for (const it of items) take(it.box[0], it.box[1], it.box[2]);
  for (const c of s.clouds || []) { const { w, h } = cloudSize(c), d = c.drift ?? 0.04; take(c.x - w / 2 - d, c.x + w / 2 + d, c.y + h); }
  const wh = s.wheel; if (wh) { const R = (wh.r ?? 0.1) * 1.16; take(wh.x - R, wh.x + R, wh.y + R); }
  for (const b of s.butterflies || []) { const sp = (b.size ?? 0.022) * 1.1; take(b.x - (b.rx ?? 0.05) - sp, b.x + (b.rx ?? 0.05) + sp, b.y + (b.ry ?? 0.03) + sp + 0.012); }
  return { items, reach: reach.map((v) => v + 0.01), height: height.map((v) => v + 0.008) };
}
function gardenDeclare(s, book) {
  const { theta, gamma } = vAngles(s, book), P = plan(s);
  const t = s.wheel?.tab;
  return { vlayers: [{ name: s.id || 'cactus garden', x0: s.x0, theta, gamma, reach: s.reach || P.reach, height: P.height }],
    slots: t ? [{ page: t.page || (s.wheel.x < 0 ? 'far' : 'near'), u0: (t.u ?? 0.5) - 0.03, u1: (t.u ?? 0.5) + 0.03, x0: -0.87, x1: -0.55 }] : [] };
}

// ---------------------------------------------------------------- build
// A generator: it builds in steps (a `yield` between prints, plants and merges), so a full garden is never one long task.
export function* cactusGarden(ctx, s) {
  const pal = ctx.palette, C = colors(pal), { theta, gamma } = vAngles(s, ctx.book);
  const r = rng(s.seed ?? 7), items = (s.plants || []).map((p) => ({ p, ...KINDS[p.kind](p, C, r) })).sort((a, b) => (a.p.z ?? 0) - (b.p.z ?? 0));
  const P = plan(s), reach = s.reach || P.reach;
  const box = [-reach[0] - 0.02, -0.01, reach[1] + 0.02, Math.max(...items.map((it) => it.box[2]), 0.05) + 0.02];
  const pr = rng((s.seed ?? 7) + 100);
  const draw = (g) => {
    for (const it of items) {
      if (it.p.kind === 'tree') { for (const st of it.stems) printStem(g, st, pr); for (const b of it.blobs) b.draw(g); continue; }
      for (const st of it.stems) printStem(g, st, pr);
      for (const b of it.blobs || []) b.draw(g);
    }
  };
  yield;
  const tex = printTexture(box, draw, 1400, 2048);
  yield;
  // night: garden lights at the plants' feet wash them warm from below (`lights`: x positions along the layer)
  const lights = s.lights || [];
  const lit = lights.length ? printTexture(box, (g) => {
    g.fillStyle = '#000'; g.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
    for (const x of lights) {
      g.save(); g.translate(x, 0); g.scale(1, 2.4);
      const rg = g.createRadialGradient(0, 0, 0, 0, 0, s.lightR ?? 0.16); rg.addColorStop(0, 'rgba(255,214,150,1)'); rg.addColorStop(0.5, 'rgba(255,190,120,0.45)'); rg.addColorStop(1, 'rgba(255,180,110,0)');
      g.fillStyle = rg; g.fillRect(-0.2, -0.01, 0.4, 0.2); g.restore();
    }
    g.globalCompositeOperation = 'multiply'; draw(g);
  }, 500, 1024) : null;
  yield;
  const mat = paperMaterial('#fff', lit ? { map: tex, emissiveMap: lit, emissive: '#ffffff', noCache: true } : { map: tex, noCache: true });
  if (lit) mat.emissiveIntensity = 0;
  const root = new THREE.Group();
  const add = (shape, edge, z) => { const m = card(shape, { material: mat, edgeColor: edge, depth: 0.004, uvBox: box, curveSegments: 10 }); m.position.z = z; root.add(m); return m; };
  for (const it of items) {
    let z = it.p.z ?? 0;
    const cards = it.p.kind === 'tree' ? [...it.stems.map((st) => [polyShape(stemOutline(st.pts, st.w)), C.trunk]), ...it.blobs.map((b) => [b.shape, C.leaf])]
      : [...it.stems.map((st) => [polyShape(stemOutline(st.pts, st.w)), st.color]), ...(it.blobs || []).map((b) => [b.shape, it.p.color || C[it.p.kind] || C.organ])];
    for (const [shape, edge] of cards) { add(shape, edge, z); z += 0.0008; yield; }
  }
  const halves = yield* splitAtCreaseSteps(root);
  for (const side of ['left', 'right']) { yield; mergeStatic(halves[side]); }
  yield;
  const frames = layerFrames(s.x0, theta, gamma);
  const parts = [];
  for (const side of ['left', 'right']) {
    parts.push(halfPart(halves[side], frames, side));
    const g = new THREE.Group(), st = aoStrip(side === 'left' ? -reach[0] + 0.01 : 0, side === 'left' ? 0 : reach[1] - 0.01, 0.05, s.footStrength ?? 0.22); st.position.z = -0.006; g.add(st);
    parts.push(halfPart(g, frames, side, { ao: true }));
  }
  const targets = []; for (const side of ['left', 'right']) halves[side].traverse((m) => { if (m.isMesh && m.userData.aoBase == null) targets.push(m); });

  // the garden lights: a small dark fixture on a stake, a glow at its lens
  const glows = [];
  for (const x of lights) {
    const g = new THREE.Group();
    g.add(card(polyShape([[x - 0.006, -0.003], [x + 0.006, -0.003], [x + 0.007, 0.016], [x - 0.007, 0.016]]), { color: '#2C2A28', depth: 0.004, curveSegments: 1 }));
    const gl = glowSprite(pal.lamp || '#FFD08A', 0.12); gl.position.set(x, 0.02, 0.01); g.add(gl); glows.push(gl);
    g.position.z = 0.012; parts.push(halfPart(noAO(g), frames, x < 0 ? 'left' : 'right', { noFit: true }));
  }

  // clouds: soft lumpy cards that drift on their own, each on its own half
  const clouds = [], cloudMats = [];
  for (const [i, c] of (s.clouds || []).entries()) {
    const { w, h } = cloudSize(c), cr = rng(31 + i), j = () => 0.88 + 0.24 * cr();
    // a row of round puffs on a flat bottom, the middle ones biggest (in units of the cloud's width)
    const puffs = [[-0.44, 0.05, 0.06], [-0.33, 0.1, 0.13], [-0.13, 0.17, 0.2], [0.1, 0.2, 0.22], [0.3, 0.12, 0.15], [0.43, 0.06, 0.07]].map(([px, py, pr]) => [px * w, py * w * (h / (w * 0.46)) * j(), pr * w * j()]);
    const top = (x) => Math.max(0, ...puffs.map(([bx, by, br]) => (Math.abs(x - bx) < br ? by + Math.sqrt(br * br - (x - bx) ** 2) : 0)));
    const xs = puffs.map(([bx, , br]) => [bx - br, bx + br]).flat(), xa = Math.min(...xs) + 0.001, xb = Math.max(...xs) - 0.001;
    const pts = [[xa, 0], [xb, 0]];
    for (let k = 1; k < 64; k++) { const x = xb - (k / 64) * (xb - xa); pts.push([x, Math.max(0.002, top(x))]); }
    const sh = polyShape(pts);
    const cb = [-w, -h * 0.2, w, h * 2];
    const ctex = printTexture(cb, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, h * 1.3); gr.addColorStop(0, pal.cloudShade || C.cloudShade); gr.addColorStop(0.45, pal.cloud || C.cloud); gr.addColorStop(1, '#FFFFFF');
      g.fillStyle = gr; g.fillRect(cb[0], cb[1], cb[2] - cb[0], cb[3] - cb[1]);
    }, 600, 512);
    const cmat = paperMaterial('#fff', { map: ctex, emissiveMap: ctex, emissive: '#ffffff', noCache: true }); cloudMats.push(cmat);
    const m = card(sh, { material: cmat, edgeColor: pal.cloud || C.cloud, depth: 0.003, uvBox: cb, curveSegments: 10, castShadow: false });
    const g = new THREE.Group(); g.add(m); g.position.set(c.x, c.y, c.z ?? 0.004); g.userData.moving = true;
    clouds.push({ g, m, x: c.x, y: c.y, z: c.z, d: c.drift ?? 0.04, sp: c.speed ?? 0.11, ph: i * 2.1 + cr() * 3, puff: -1, hover: 0 });
    parts.push(halfPart(noAO(new THREE.Group().add(g)), frames, c.x < 0 ? 'left' : 'right', { noFit: true }));
    yield;
  }

  // the succulent wheel
  const wheel = s.wheel ? yield* makeWheel(ctx, s.wheel) : null;
  if (wheel) { parts.push(halfPart(wheel.holder, frames, s.wheel.x < 0 ? 'left' : 'right')); if (wheel.tabPart) parts.push(wheel.tabPart); }
  yield;
  const flies = s.butterflies?.length ? makeButterflies(s.butterflies, frames, parts) : null;
  yield;

  ctx.lamp((k) => { for (const cm of cloudMats) cm.emissiveIntensity = 0.5 * (1 - k) + 0.08 * k; if (lit) mat.emissiveIntensity = (s.lightStrength ?? 1.4) * k; for (const gl of glows) gl.material.opacity = 0.8 * k; });
  const drift = (t) => { for (const c of clouds) c.g.position.x = c.x + c.d * Math.sin(t * c.sp + c.ph); };
  drift(0);
  // tap a cloud: it puffs up and bobs (under reduced motion too: it answers a touch)
  const pose = (c) => { const p = c.puff < 0 ? 0 : c.puff, k = Math.sin(Math.PI * p) * (1 - 0.4 * p); c.g.scale.setScalar(1 + 0.16 * k); c.g.position.y = c.y + 0.03 * k; c.g.position.z = (c.z ?? 0.004) + 0.003 * c.hover; };
  const cloudPokes = s.tapClouds === false ? [] : clouds.map((c) => ({ targets: [c.m], run() { c.puff = 0; }, hover(on) { c.hover = on ? 1 : 0; pose(c); } }));
  const out = {
    parts, targets,
    tick(t, dt, loops) {
      const w = (wheel ? wheel.tick(dt, loops) : false) | (flies ? flies.tick(t, dt, loops) : false);
      if (loops && clouds.length) drift(t);
      let puffing = false;
      for (const c of clouds) if (c.puff >= 0) { c.puff += dt / 1.1; if (c.puff >= 1) c.puff = -1; pose(c); puffing = true; }
      return w || puffing ? 'fast' : loops && (clouds.length || flies) ? 'draw' : false;
    },
    mount: { frames, x0: s.x0, theta, gamma },
  };
  if (wheel) Object.assign(out, { proxies: wheel.proxies, drag: wheel.drag, nudge: wheel.nudge, actions: { ...wheel.actions } });
  const pokes = [...(wheel ? wheel.pokes : []), ...cloudPokes];
  if (pokes.length) out.pokes = pokes;
  if (cloudPokes.length) out.actions = { ...(out.actions || {}), puff(i = 0) { if (clouds[i]) clouds[i].puff = 0; } };
  return out;
}

// ---------------------------------------------------------------- butterflies on wires, lifted by a pull-tab
// One right wing drawn in unit coordinates (the body at the origin, the wing tip near x 1); the left wing is its mirror.
const FORE = [[0.04, 0.06], [0.3, 0.42], [0.72, 0.64], [1.0, 0.6], [0.92, 0.36], [0.62, 0.16], [0.1, -0.02]];
const HIND = [[0.06, 0.0], [0.5, 0.08], [0.74, -0.08], [0.66, -0.38], [0.4, -0.6], [0.14, -0.42], [0.03, -0.12]];
const TAIL = [[0.5, -0.52], [0.44, -0.92], [0.36, -0.58]];
function smooth(pts) { // a closed curve through the midpoints, the points as controls
  const sh = new THREE.Shape(), n = pts.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], m0 = mid(pts[n - 1], pts[0]);
  sh.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) { const m = mid(pts[i], pts[(i + 1) % n]); sh.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); }
  return sh;
}
const smoothPath = (g, pts, fresh = true) => { const n = pts.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], m0 = mid(pts[n - 1], pts[0]); if (fresh) g.beginPath(); g.moveTo(m0[0], m0[1]); for (let i = 0; i < n; i++) { const m = mid(pts[i], pts[(i + 1) % n]); g.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); } g.closePath(); };
// the butterflies on the garden's sign: colours and marks, printed on both wings
const WINGS = {
  sulphur: { base: '#F2D23C', hind: '#F5DE6A', marks(g) { g.fillStyle = '#B98A1E'; g.beginPath(); g.arc(0.42, 0.34, 0.035, 0, 7); g.fill(); } },
  orangeSulphur: { base: '#F4C83A', marks(g) { g.fillStyle = '#EE8A2A'; g.beginPath(); g.ellipse(0.42, 0.3, 0.2, 0.08, 0.5, 0, 7); g.fill(); g.fillStyle = 'rgba(238,138,42,0.6)'; g.beginPath(); g.ellipse(0.5, -0.3, 0.2, 0.14, 0, 0, 7); g.fill(); } },
  queen: { base: '#B4552C', border: '#2A1A14', dots: '#F4EBDD', veins: 'rgba(40,20,10,0.55)' },
  gulf: { base: '#E9772E', border: '#3A2416', veins: 'rgba(60,25,10,0.5)', marks(g) { g.fillStyle = '#2A1A12'; for (const [x, y] of [[0.3, 0.3], [0.45, 0.22], [0.36, 0.12], [0.58, 0.4]]) { g.beginPath(); g.arc(x, y, 0.028, 0, 7); g.fill(); } } },
  painted: { base: '#E58A3A', border: '#2A1A14', dots: '#F6EEE2', marks(g) { g.fillStyle = '#231712'; g.beginPath(); g.moveTo(0.55, 0.62); g.lineTo(1.0, 0.62); g.lineTo(0.95, 0.3); g.lineTo(0.6, 0.38); g.closePath(); g.fill(); g.fillStyle = '#F6EEE2'; for (const [x, y] of [[0.8, 0.52], [0.88, 0.44], [0.7, 0.48]]) { g.beginPath(); g.arc(x, y, 0.03, 0, 7); g.fill(); } } },
  zebra: { base: '#1E1A18', marks(g) { g.strokeStyle = '#F2D96A'; g.lineCap = 'round'; g.lineWidth = 0.075; for (const [a, b] of [[[0.15, 0.12], [0.85, 0.52]], [[0.25, 0.32], [0.62, 0.55]], [[0.12, -0.1], [0.62, -0.18]]]) { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } g.fillStyle = '#F2D96A'; for (let x = 0.2; x < 0.65; x += 0.09) { g.beginPath(); g.arc(x, -0.44 + x * 0.3, 0.018, 0, 7); g.fill(); } } },
  pipevine: { base: '#1C1C24', tail: true, marks(g) { const gr = g.createLinearGradient(0.1, -0.1, 0.6, -0.55); gr.addColorStop(0, '#2B5FA8'); gr.addColorStop(1, '#5E9AE0'); g.fillStyle = gr; smoothPath(g, HIND.map(([x, y]) => [x * 0.9 + 0.03, y * 0.85 - 0.04])); g.fill(); g.fillStyle = '#F2F0E8'; for (let x = 0.22; x < 0.66; x += 0.1) { g.beginPath(); g.arc(x, -0.48 + x * 0.25, 0.02, 0, 7); g.fill(); } } },
  malachite: { base: '#1E2218', marks(g) { g.fillStyle = '#A6E08E'; for (const [x, y, rx, ry] of [[0.3, 0.2, 0.14, 0.09], [0.6, 0.42, 0.1, 0.06], [0.82, 0.5, 0.05, 0.04], [0.32, -0.2, 0.18, 0.14], [0.55, -0.34, 0.08, 0.06]]) { g.beginPath(); g.ellipse(x, y, rx, ry, 0.4, 0, 7); g.fill(); } } },
  giant: { base: '#1E1A16', tail: true, marks(g) { g.strokeStyle = '#EFD46A'; g.lineWidth = 0.08; g.lineCap = 'round'; g.beginPath(); g.moveTo(0.92, 0.5); g.lineTo(0.2, 0.08); g.lineTo(0.5, -0.4); g.stroke(); } },
};
function wingPrint(kind) {
  const W2 = WINGS[kind] || WINGS.sulphur, box = [0, -1, 1.06, 0.7];
  const tex = printTexture(box, (g) => {
    const shapes = [FORE, HIND, ...(W2.tail ? [TAIL] : [])];
    g.save(); g.beginPath(); for (const pts of shapes) smoothPath(g, pts, false); g.clip();
    g.fillStyle = W2.base; g.fillRect(box[0], box[1], box[2], box[3] - box[1]);
    if (W2.hind) { g.fillStyle = W2.hind; smoothPath(g, HIND); g.fill(); }
    if (W2.veins) { g.strokeStyle = W2.veins; g.lineWidth = 0.012; for (const [x, y] of [[0.95, 0.55], [0.8, 0.62], [0.9, 0.35], [0.6, -0.5], [0.72, -0.2], [0.35, -0.6]]) { g.beginPath(); g.moveTo(0.04, 0); g.quadraticCurveTo(x * 0.5, y * 0.4, x, y); g.stroke(); } }
    W2.marks?.(g);
    if (W2.border) { g.strokeStyle = W2.border; g.lineWidth = 0.16; for (const pts of [FORE, HIND]) { smoothPath(g, pts); g.stroke(); } if (W2.dots) { g.fillStyle = W2.dots; for (const [x, y] of [[0.94, 0.5], [0.86, 0.6], [0.7, 0.6], [0.68, -0.12], [0.6, -0.36], [0.42, -0.54]]) { g.beginPath(); g.arc(x, y, 0.022, 0, 7); g.fill(); } } }
    g.restore();
    g.strokeStyle = 'rgba(20,16,12,0.5)'; g.lineWidth = 0.012; for (const pts of shapes) { smoothPath(g, pts); g.stroke(); }
  }, 260, 512);
  return { tex, box, tail: !!W2.tail, edge: W2.base };
}
function makeButterfly(kind, size) {
  const P = wingPrint(kind), mat = paperMaterial('#fff', { map: P.tex, noCache: true }), wings = [], g = new THREE.Group();
  for (const sg of [1, -1]) {
    const hinge = new THREE.Group(), mirror = new THREE.Group(); mirror.scale.x = sg; hinge.add(mirror);
    for (const pts of [FORE, HIND, ...(P.tail ? [TAIL] : [])]) mirror.add(card(smooth(pts), { material: mat, edgeColor: P.edge, depth: 0.05, uvBox: P.box, curveSegments: 6, castShadow: false }));
    g.add(hinge); wings.push({ hinge, sg });
  }
  const body = card(capsule(0, 0.32, 0, -0.5, 0.1), { color: '#2A2420', depth: 0.08 }); body.position.z = 0.03; g.add(body);
  for (const sg of [-1, 1]) { const an = card(capsule(0, 0.3, sg * 0.18, 0.72, 0.022), { color: '#2A2420', depth: 0.03 }); an.position.z = 0.03; g.add(an); }
  g.scale.set(size, size, size);
  return { g, wings };
}
function makeButterflies(list, frames, parts) {
  const flies = list.map((b, i) => {
    const size = b.size ?? 0.022, f = makeButterfly(b.kind, size);
    const g = new THREE.Group(); g.position.set(b.x, b.y, b.z ?? 0.02); g.add(f.g);
    parts.push(halfPart(noAO(new THREE.Group().add(g)), frames, b.x < 0 ? 'left' : 'right'));
    return { b, f, g, ph: i * 2.3 + 0.4, period: b.period ?? 15 + i * 3 };
  });
  // each one wanders a slow figure-eight about its spot, flapping in bursts and gliding between them
  function place(t) {
    for (const fl of flies) {
      const b = fl.b, a = (t / fl.period) * Math.PI * 2 + fl.ph, rx = b.rx ?? 0.05, ry = b.ry ?? 0.03;
      fl.g.position.x = b.x + rx * Math.sin(a);
      fl.g.position.y = b.y + ry * Math.sin(2 * a) + 0.004 * Math.sin(t * 5 + fl.ph);
      fl.g.rotation.z = 0.35 * Math.cos(a) * Math.sign(rx) + 0.1 * Math.sin(t * 2 + fl.ph);
      const burst = Math.sin(t * 1.7 + fl.ph * 3) > -0.3, beat = burst ? 0.25 + 0.9 * Math.abs(Math.sin(t * 13 + fl.ph)) : 0.35 + 0.05 * Math.sin(t * 3);
      for (const w of fl.f.wings) w.hinge.rotation.y = -w.sg * beat;
    }
  }
  place(0);
  return { tick(t, dt, loops) { if (loops) place(t); return false; } };
}

// ---------------------------------------------------------------- a living succulent wheel on a post
// Rings of rosettes printed on one disc, each ring cut free and turning at its own rate about the hub.
function rosette(g, x, y, rad, a0, cOut, cIn, tip) {
  for (let L = 3; L >= 1; L--) {
    const n = 5 + L * 3, rr = rad * (L / 3), pc = mix(cIn, cOut, (L - 1) / 2);
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI * 2 + L * 0.4;
      g.save(); g.translate(x + Math.cos(a) * rr * 0.45, y + Math.sin(a) * rr * 0.45); g.rotate(a);
      g.fillStyle = pc; g.beginPath(); g.ellipse(0, 0, rr * 0.55, rr * 0.3, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(40,50,60,0.25)'; g.lineWidth = rad * 0.03; g.stroke();
      if (tip) { g.fillStyle = tip; g.beginPath(); g.arc(rr * 0.5, 0, rr * 0.06, 0, 7); g.fill(); }
      g.restore();
    }
  }
  g.fillStyle = mix(cIn, '#FFFFF4', 0.5); g.beginPath(); g.arc(x, y, rad * 0.14, 0, 7); g.fill();
}
function star(g, x, y, rad, a0, n, c, spots, tipC) {
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * Math.PI * 2, tx = x + Math.cos(a) * rad, ty = y + Math.sin(a) * rad, nx = -Math.sin(a) * rad * 0.22, ny = Math.cos(a) * rad * 0.22;
    g.fillStyle = mix(c, '#1E2A1A', 0.18 * (i % 2)); g.beginPath(); g.moveTo(x + nx, y + ny); g.lineTo(tx, ty); g.lineTo(x - nx, y - ny); g.closePath(); g.fill();
    if (tipC) { g.strokeStyle = tipC; g.lineWidth = rad * 0.06; g.beginPath(); g.moveTo(x + Math.cos(a) * rad * 0.75, y + Math.sin(a) * rad * 0.75); g.lineTo(tx, ty); g.stroke(); }
    if (spots) { g.fillStyle = spots; for (let k = 0.3; k < 0.8; k += 0.16) { g.beginPath(); g.arc(x + Math.cos(a) * rad * k, y + Math.sin(a) * rad * k, rad * 0.035, 0, 7); g.fill(); } }
  }
}
function* makeWheel(ctx, w) {
  const pal = ctx.palette, C = colors(pal), R = w.r ?? 0.1, cx = w.x, cy = w.y ?? 0.18;
  const blue = pal.echeveria || '#8EA2B4', pale = pal.echeveriaLight || '#D9E3E2', blush = pal.echeveriaTip || '#D9A4A0';
  const aloe = pal.aloe || '#7F9A63', plum = pal.plum || '#5E3E5C', sedum = pal.sedum || '#BCC55E', needle = pal.needle || '#3F5A3A';
  const B = [-R * 1.2, -R * 1.2, R * 1.2, R * 1.2];
  const tex = printTexture(B, (g) => {
    // the fringe: long pine needles, radiating
    g.fillStyle = mix(needle, '#10180F', 0.2); g.beginPath(); g.arc(0, 0, R * 1.1, 0, 7); g.fill();
    for (let i = 0; i < 260; i++) { const a = (i / 260) * Math.PI * 2 + Math.sin(i) * 0.05, a2 = a + 0.06 * Math.sin(i * 3.1); g.strokeStyle = i % 3 ? needle : mix(needle, '#C8D6A8', 0.35); g.lineWidth = R * 0.012; g.beginPath(); g.moveTo(Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9); g.lineTo(Math.cos(a2) * R * 1.17, Math.sin(a2) * R * 1.17); g.stroke(); }
    // the outer ring: big blue echeveria rosettes
    g.fillStyle = mix(blue, '#2A3440', 0.35); g.beginPath(); g.arc(0, 0, R * 0.99, 0, 7); g.fill();
    for (let i = 0; i < 15; i++) { const a = (i / 15) * Math.PI * 2; rosette(g, Math.cos(a) * R * 0.83, Math.sin(a) * R * 0.83, R * 0.155, a, blue, pale, blush); }
    // spotted aloe stars
    g.fillStyle = mix(aloe, '#1E2A1A', 0.45); g.beginPath(); g.arc(0, 0, R * 0.66, 0, 7); g.fill();
    // spotted aloe stars, every other one a dark purple rosette (as on the real wheel)
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.2, x = Math.cos(a) * R * 0.545, y = Math.sin(a) * R * 0.545; if (i % 2) rosette(g, x, y, R * 0.1, a, plum, mix(plum, '#E8C8D8', 0.45)); else star(g, x, y, R * 0.11, a, 6, aloe, 'rgba(240,240,220,0.75)', blush); }
    // yellow-green stars
    g.fillStyle = mix(sedum, '#2A3418', 0.5); g.beginPath(); g.arc(0, 0, R * 0.42, 0, 7); g.fill();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; star(g, Math.cos(a) * R * 0.31, Math.sin(a) * R * 0.31, R * 0.09, a + 0.3, 7, sedum); }
    // the heart: small blue rosettes
    g.fillStyle = mix(blue, '#2A3440', 0.45); g.beginPath(); g.arc(0, 0, R * 0.2, 0, 7); g.fill();
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.5; rosette(g, Math.cos(a) * R * 0.09, Math.sin(a) * R * 0.09, R * 0.075, a, blue, pale); }
  }, 2600, 1024);
  yield;
  const mat = paperMaterial('#fff', { map: tex, noCache: true });
  const ann = (r0, r1, n = 64) => { const sh = new THREE.Shape(); sh.absarc(0, 0, r1, 0, Math.PI * 2, false); if (r0 > 0) { const h = new THREE.Path(); h.absarc(0, 0, r0, 0, Math.PI * 2, true); sh.holes.push(h); } return sh; };
  // the fringe's outline: needle tips all round
  const fr = new THREE.Shape();
  for (let i = 0; i <= 120; i++) { const a = (i / 120) * Math.PI * 2, rr = R * (i % 2 ? 1.06 : 1.16 - 0.02 * Math.sin(i * 1.7)); i ? fr.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : fr.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  const ringsDef = [[fr, 0, 0.4, needle], [ann(R * 0.66, R * 0.995), 0.003, 1, blue], [ann(R * 0.42, R * 0.66), 0.0055, -1.55, aloe], [ann(R * 0.2, R * 0.42), 0.008, 2.3, sedum], [ann(0, R * 0.2), 0.0105, -0.8, blue]];
  const disc = new THREE.Group(), rings = [];
  for (const [shape, z, rate, edge] of ringsDef) {
    const m = card(shape, { material: mat, edgeColor: edge, depth: 0.003, uvBox: B, curveSegments: 48 });
    const g = new THREE.Group(); g.position.z = z; g.add(m); disc.add(g); rings.push({ g, rate });
    yield;
  }
  // the post and the dolly it stands on, rust
  const rust = pal.rust || C.rust, holder = new THREE.Group(), stand = new THREE.Group();
  stand.add(card(polyShape([[cx - R * 0.09, -0.003], [cx + R * 0.09, -0.003], [cx + R * 0.09, cy], [cx - R * 0.09, cy]]), { color: rust, depth: 0.006, curveSegments: 1 }));
  const dolly = card(polyShape([[cx - R * 0.62, R * 0.05], [cx + R * 0.62, R * 0.05], [cx + R * 0.62, R * 0.16], [cx - R * 0.62, R * 0.16]]), { color: mix(rust, '#C77B4E', 0.25), depth: 0.006, curveSegments: 1 }); dolly.position.z = 0.006; stand.add(dolly);
  for (const dx of [-0.48, 0.48]) { const wl = card(ellipse(cx + dx * R, R * 0.045, R * 0.05, R * 0.05), { color: '#2A2A2C', depth: 0.004 }); wl.position.z = 0.01; stand.add(wl); }
  stand.position.z = -0.008; mergeStatic(stand); holder.add(stand);
  const hub = new THREE.Group(); hub.position.set(cx, cy, 0.004); hub.add(disc); holder.add(hub);
  const proxy = new THREE.Mesh(new THREE.CircleGeometry(R * 1.18, 24), new THREE.MeshBasicMaterial({ visible: false })); proxy.userData.hitProxy = true;
  const ph = new THREE.Group(); ph.position.z = 0.024; ph.add(proxy); hub.add(ph);
  const st = { phi: 0, want: 0, held: false, last: 0, moved: 0, spin: -1, s0: 0, nudge: -1, hover: 0, hoverT: 0 };
  // optional pull-tab at the reader's edge: a rack on the wheel's gear, so pulling it turns the rings; it springs back and turns them back
  const tab = w.tab ? makePullTab(ctx, { ...w.tab, page: w.tab.page || (cx < 0 ? 'far' : 'near'), color: w.tab.color || pal.wheelTab || mix(pal.rust || C.rust, '#D9814F', 0.35), backTime: w.tab.backTime ?? 1.1 }) : null;
  const TURN = (w.tab?.turn ?? 1.2) * Math.PI;
  const apply = () => {
    const nud = st.nudge < 0 ? 0 : 0.4 * Math.sin(st.nudge * Math.PI * 2) * (1 - st.nudge);
    for (const rg of rings) rg.g.rotation.z = (st.phi + nud + (tab ? tab.k * TURN : 0)) * rg.rate;
    disc.position.z = 0.003 * st.hover;
  };
  const spin = (loops = true) => { st.s0 = st.phi; st.nudge = -1; if (loops) st.spin = 0; else { st.phi = st.want = st.phi + Math.PI / 3; apply(); } };
  let loopsNow = true;
  apply();
  const wheelDrag = {
      label: w.dragLabel || (w.tab ? 'Succulent wheel, turn it by hand' : undefined),
      targets: [proxy], obj: hub, axis: 2, local: true,
      hover(on) { st.hoverT = on ? 1 : 0; },
      begin(p) { st.held = true; st.spin = -1; st.nudge = -1; st.last = Math.atan2(p.y, p.x); st.moved = 0; st.want = st.phi; },
      move(p) {
        const a = Math.atan2(p.y, p.x); let d = a - st.last; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
        st.last = a; st.moved += Math.abs(d); st.want += d;
      },
      end() { st.held = false; if (st.moved < 0.04) spin(loopsNow); }, // a press that never moved is a tap: it spins once
      step(dir) { if (!dir) spin(loopsNow); else st.want += dir * (Math.PI / 5); },
      get active() { return st.held; },
  };
  return {
    holder, tabPart: tab?.part,
    proxies: [{ mesh: ph, size: R * 2.2 }, ...(tab ? tab.proxies : [])],
    pokes: [{ targets: [proxy], run() { spin(loopsNow); }, hover(on) { st.hoverT = on ? 1 : 0; } }],
    // the tab first: the piece's key button pulls it, as on every page with a tab; the wheel's own turn gets the second
    nudge() { if (tab) { tab.nudge(); return; } if (!st.held && st.spin < 0) st.nudge = 0; },
    drag: tab ? [tab.drag, wheelDrag] : wheelDrag,
    actions: { spin() { spin(loopsNow); }, turn(a = 1) { st.phi = st.want = a; apply(); }, pull(k = 1) { tab?.set(k); apply(); } },
    tick(dt, loops) {
      loopsNow = loops;
      const p0 = st.phi, h0 = st.hover, tb = tab ? tab.tick(dt) : false;
      if (st.spin >= 0) {
        st.spin = Math.min(1, st.spin + dt / 1.8);
        const e = 1 - (1 - st.spin) ** 3; st.phi = st.s0 + Math.PI * 2 * e;
        if (st.spin >= 1) { st.spin = -1; st.phi = st.want = st.s0 + Math.PI * 2; }
      } else st.phi += (st.want - st.phi) * Math.min(1, dt * 12);
      if (st.nudge >= 0) { st.nudge += dt / 1.4; if (st.nudge > 1) st.nudge = -1; }
      st.hover += (st.hoverT - st.hover) * Math.min(1, dt * 10);
      const busy = tb || st.held || st.spin >= 0 || st.nudge >= 0 || Math.abs(st.phi - p0) > 1e-4 || Math.abs(st.hover - h0) > 1e-4;
      if (busy) apply();
      return busy;
    },
  };
}

// ---------------------------------------------------------------- ground: red gravel, a concrete path down the gutter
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
export const desertSidePrint = sidePrinter((g, { W, D, pal, ground, page }) => {
  const r = rng(page === 'near' ? 41 : 42), gravel = pal.gravel || '#B98F74', path = pal.path || '#DCCDBD';
  g.fillStyle = gravel; g.fillRect(-W / 2, 0, W, D);
  for (let i = 0; i < 70; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,240,225,0.14)' : 'rgba(90,50,30,0.08)'; g.beginPath(); g.ellipse(-W / 2 + r() * W, r() * D, 0.03 + r() * 0.08, 0.02 + r() * 0.05, r() * 3, 0, 7); g.fill(); }
  // gravel: small stones, light and dark
  for (let i = 0; i < 2600; i++) { const x = -W / 2 + r() * W, u = r() * D, s = 0.002 + r() * 0.004; g.fillStyle = r() < 0.5 ? (pal.gravelDark || '#8E6650') : (pal.gravelLight || '#D9BCA4'); g.globalAlpha = 0.5 + r() * 0.4; g.beginPath(); g.ellipse(x, u, s, s * 0.7, r() * 3, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  for (let i = 0; i < 30; i++) { const x = -W / 2 + r() * W, u = 0.15 + r() * (D - 0.15), s = 0.008 + r() * 0.012; g.fillStyle = pal.rock || '#C29A7C'; g.beginPath(); g.ellipse(x, u, s, s * 0.7, r() * 3, 0, 7); g.fill(); g.fillStyle = 'rgba(60,30,20,0.25)'; g.beginPath(); g.ellipse(x + s * 0.2, u + s * 0.3, s * 0.9, s * 0.35, 0, 0, 7); g.fill(); }
  // the path: concrete with scored joints, a gentle bow, straddling the gutter
  const pw = ground.path ?? 0.1, bend = ground.bend ?? 0.02, edge = (x) => pw + bend * Math.sin(((x + W / 2) / W) * Math.PI * 1.2) * (page === 'near' ? 1 : -1);
  g.fillStyle = path; g.beginPath(); g.moveTo(-W / 2, 0); for (let x = -W / 2; x <= W / 2 + 1e-6; x += 0.02) g.lineTo(x, edge(x)); g.lineTo(W / 2, 0); g.closePath(); g.fill();
  for (let i = 0; i < 40; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,250,240,0.25)' : 'rgba(120,90,70,0.07)'; g.beginPath(); g.ellipse(-W / 2 + r() * W, r() * pw, 0.03 + r() * 0.05, 0.01 + r() * 0.02, 0, 0, 7); g.fill(); }
  g.strokeStyle = pal.pathLine || 'rgba(110,80,60,0.28)'; g.lineWidth = 0.0025;
  for (let x = -W / 2 + 0.16; x < W / 2; x += 0.16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, edge(x)); g.stroke(); }
  g.strokeStyle = 'rgba(110,70,50,0.25)'; g.lineWidth = 0.004; g.beginPath(); for (let x = -W / 2; x <= W / 2 + 1e-6; x += 0.02) g.lineTo(x, edge(x)); g.stroke();
});

export const declares5 = { cactusGarden: gardenDeclare };
