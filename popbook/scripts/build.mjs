#!/usr/bin/env node
// node scripts/build.mjs <moment.json> [more.json ...] --out book.html [--title "A pop-up book"] [--author "Name"] [--theme day|night] [--credit <url for the Made with Popbook link>] [--start oldest|newest]
//
// Builds ONE self-contained HTML file: the pop-up book engine, three.js, the fonts and your moment files, all inlined.
// No server, no network, no install: double-click the file. Several moments become pages you turn (oldest first,
// by date). The page shows the open book, the caption and the place under it, a day / night switch, and arrows and
// date tabs when there is more than one page.
//
// URL options for the built page: ?theme=day|night picks the theme, ?embed=1 drops the page chrome for an iframe (the
// host can drive the theme with postMessage), ?open=1 shows the book already open on its page from the first frame (no
// closed cover, no opening animation; use it when the book sits right above other content), ?page=<n> starts on page n
// (0 = the oldest; default the newest).
//
// How it fits in one file: every ES module is inlined as a data: URL behind one import map, and every relative import
// is rewritten to a bare name the map resolves ('popbook/engine/sky.js', 'three/addons/...'). Fonts are base64 too.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); // the skill folder
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const flags = new Set(['--out', '--title', '--author', '--theme', '--credit', '--start']);
const inputs = args.filter((a, i) => !a.startsWith('--') && !flags.has(args[i - 1]));
const out = opt('out');
if (!inputs.length || !out) { console.error('usage: build.mjs <moment.json> [more.json ...] --out book.html [--title "..."] [--author "..."] [--theme day|night]'); process.exit(2); }

// ---- the moments, oldest first
const moments = inputs.map((f) => {
  let m;
  try { m = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { console.error(`${f}: not valid JSON (${e.message})`); process.exit(1); }
  if (!m.id) m.id = path.basename(f, '.json');
  return m;
}).sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));

// ---- modules: walk the import graph from book.js and three's addons
const mods = new Map(); // name -> source with rewritten specifiers
const b64 = (s) => Buffer.from(s).toString('base64');
function fileOf(name) {
  if (name === 'three') return path.join(ROOT, 'vendor/three/build/three.module.min.js');
  if (name.startsWith('three/addons/')) return path.join(ROOT, 'vendor/three/examples/jsm', name.slice('three/addons/'.length));
  if (name.startsWith('popbook/')) return path.join(ROOT, 'book', name.slice('popbook/'.length));
  throw new Error(`cannot place module '${name}'`);
}
function load(name) {
  if (mods.has(name)) return;
  mods.set(name, null);
  let src = fs.readFileSync(fileOf(name), 'utf8');
  const base = name.slice(0, name.lastIndexOf('/') + 1); // 'popbook/engine/' or 'three/addons/postprocessing/'
  const deps = [];
  src = src.replace(/(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])([^'"\n]+)\2/g, (all, kw, q, sp) => {
    let target = sp;
    if (sp.startsWith('./') || sp.startsWith('../')) target = path.posix.normalize(base + sp);
    else if (sp !== 'three' && !sp.startsWith('three/addons/')) return all; // not a module specifier we own
    deps.push(target);
    return kw + q + target + q;
  });
  mods.set(name, src);
  for (const d of deps) load(d);
}
load('popbook/book.js');

// ---- fonts: the faces as data URLs, behind the selector the book looks for (link[data-popbook-fonts])
let fontsCss = fs.readFileSync(path.join(ROOT, 'fonts/fonts.css'), 'utf8')
  .replace(/url\("([^"]+\.woff2)"\)/g, (_, f) => `url("data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, 'fonts', f)).toString('base64')}")`);

const title = opt('title', 'A pop-up book');
const author = opt('author', '');
const theme = opt('theme', 'auto');
const credit = opt('credit', 'https://jiao-design.vercel.app/playground/#popbook');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const importmap = { imports: Object.fromEntries([...mods].map(([n, s]) => [n, 'data:text/javascript;base64,' + b64(s)])) };
const startOldest = opt('start', 'newest') === 'oldest'; // --start oldest: open on the first page (a story book), default the newest (a diary)
const first = startOldest ? moments[0] : moments[moments.length - 1];

const html = `<!doctype html>
<html lang="en" data-theme="day">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${esc(title)}</title>
<meta name="description" content="${esc(first.caption || first.place || title)}">
<meta name="generator" content="popbook">
<link rel="stylesheet" data-popbook-fonts href="data:text/css;base64,${b64(fontsCss)}">
<style>
:root{--paper:#EDEBE0;--ink:#141413;--muted:#5F5D54;--line:#D5D2C4;--edge:#C4C0AF;--card:#E6E2D4;--tab:#E1DCCC;--accent:#9A7428;
  --shadow:0 1px 1px rgb(20 20 19/.06),0 10px 18px -12px rgb(20 20 19/.42);
  --sans:"Alegreya Sans",system-ui,sans-serif;--mono:"Martian Mono",ui-monospace,monospace;--ease:cubic-bezier(.2,.7,.2,1);--pop:cubic-bezier(.34,1.56,.64,1)}
html[data-theme=night]{--paper:#141413;--ink:#EDEBE0;--muted:#A3A094;--line:#2D2C28;--edge:#3A3934;--card:#1D1C19;--tab:#22211E;--accent:#D6B464;
  --shadow:0 1px 1px rgb(0 0 0/.35),0 12px 20px -12px rgb(0 0 0/.85)}
html.embed,html.embed body{background:transparent}
html.embed main{min-height:0;padding:0 0 8px}
html.embed .corner{display:none}
*{box-sizing:border-box}
html,body{margin:0;background:var(--paper);color:var(--ink);font:400 18px/1.45 var(--sans);transition:background .6s var(--ease),color .6s var(--ease)}
main{min-height:100svh;display:flex;flex-direction:column;align-items:center;padding:56px 16px 20px;gap:0}
/* the book is the hero: as large as the screen allows; her line, the place and the date sit at the foot of the page */
.stage{flex:1 1 auto;width:100%;display:flex;align-items:center;justify-content:center;min-height:0}
.book{width:min(100%,1500px,calc((100svh - 190px) * 1.9));aspect-ratio:19/10;position:relative;touch-action:pan-y}
@media (max-width:640px){.book{width:100%;aspect-ratio:5/6}main{padding-top:64px}}
/* the corner: the theme switch and the credit, set small like the site's header labels */
.corner{position:fixed;top:14px;left:16px;right:16px;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:12px;pointer-events:none}
.corner>*{pointer-events:auto}
.credit{font:500 12px/1 var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--muted);text-decoration:none;display:inline-flex;align-items:center;gap:10px;padding:4px 4px 4px 0;transition:color .2s}
.credit:hover,.credit:focus-visible{color:var(--ink);outline:none}
.credit:focus-visible .logo{box-shadow:0 0 0 2px var(--accent)}
/* the Popbook app icon: a sunrise of pages over the book's gutter, white on a near-black tile */
.logo{display:block;width:30px;height:30px;border-radius:8px;overflow:hidden;background:#0C0B11;color:#fff;box-shadow:0 0 0 1px var(--line),0 2px 6px -2px rgb(0 0 0/.3);transition:transform .2s var(--ease)}
.credit:hover .logo{transform:translateY(-1px)}
.logo svg{display:block;width:100%;height:100%}
.logo :is(path,rect){fill:currentColor}
.seg{display:flex;border:1px solid var(--edge);border-radius:999px;padding:2px;background:var(--card)}
.seg button{width:32px;height:28px;display:grid;place-items:center;border:0;border-radius:999px;background:none;color:var(--muted);cursor:pointer;transition:color .2s,background .2s}
.seg button[aria-pressed=true]{background:var(--paper);color:var(--ink);box-shadow:0 1px 2px rgb(0 0 0/.12)}
.seg button:hover{color:var(--ink)}
.seg button:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.seg svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
/* the caption card, with one dated folder tab per page standing on its top edge (only when the book has pages to turn).
   The tabs are the site's divider tabs (system.css 1 and 8): flat top, sloped shoulders, rounded top corners, a foot that
   flares into the card's edge in a soft curve. The open day's tab is cut from the card itself (same paper, no line under
   it); the others stand behind, their feet tucked under the card, and rise a little when you reach for one. */
.cap{width:min(100%,640px);display:flex;flex-direction:column;align-items:center;flex:0 0 auto}
.days{display:flex;justify-content:center;width:100%;margin:0 0 -1px;position:relative;z-index:1}
.days[hidden]{display:none}
.days ol{list-style:none;margin:0;padding:8px 14px 0;display:flex;align-items:flex-end;gap:3px;max-width:100%;scrollbar-width:none}
.days ol::-webkit-scrollbar{display:none}
.days ol.scroll{overflow-x:auto}
.days li{flex:none;display:flex}
.tab{--sink:4px;--foot:-12px;--fill:var(--tab);--flare:10px;--slope:9px;--round:9px;
  position:relative;isolation:isolate;display:block;min-width:84px;height:38px;padding:0 22px;margin:0;border:0;background:none;cursor:pointer;
  font:400 13px/38px var(--mono);font-stretch:87.5%;letter-spacing:.05em;text-transform:uppercase;white-space:nowrap;color:var(--muted);
  transform:translateY(var(--sink));clip-path:inset(-20px -40px calc(var(--sink) + 1px) -40px); /* the card in front hides a back tab's foot; 1px more keeps the card's top line */
  -webkit-tap-highlight-color:transparent;transition:transform .32s var(--pop),color .2s ease}
/* without CSS shapes: two skewed halves */
.tab::before,.tab::after{content:"";position:absolute;z-index:-1;top:0;bottom:var(--foot);width:calc(50% + 2px);background:var(--fill);border:1px solid var(--edge);border-bottom:0;transition:background-color .6s var(--ease),border-color .6s var(--ease)}
.tab::before{left:0;border-right:0;border-top-left-radius:7px;transform:skewX(-13deg);transform-origin:0 100%}
.tab::after{right:0;border-left:0;border-top-right-radius:7px;transform:skewX(13deg);transform-origin:100% 100%}
@supports (clip-path: shape(from 0 0, line to 100% 0)) {
  /* one piece cut like a real folder's: ::after is the hairline (the outline, under), ::before the paper 1px inside it */
  .tab::before,.tab::after{width:auto;left:calc(-1 * var(--flare));right:calc(-1 * var(--flare));transform:none;border:0;border-radius:0}
  .tab::after{z-index:-2;background:var(--edge);
    clip-path:shape(from 0 calc(100% - 1px),
      curve to calc(var(--flare) * 1.225) calc(100% - 1px - var(--flare) * .974) with var(--flare) calc(100% - 1px),
      line to calc(var(--flare) + var(--slope) - var(--round) * .225) calc(var(--round) * .974),
      curve to calc(var(--flare) + var(--slope) + var(--round)) 0 with calc(var(--flare) + var(--slope)) 0,
      hline to calc(100% - var(--flare) - var(--slope) - var(--round)),
      curve to calc(100% - var(--flare) - var(--slope) + var(--round) * .225) calc(var(--round) * .974) with calc(100% - var(--flare) - var(--slope)) 0,
      line to calc(100% - var(--flare) * 1.225) calc(100% - 1px - var(--flare) * .974),
      curve to 100% calc(100% - 1px) with calc(100% - var(--flare)) calc(100% - 1px),
      vline to 100%, hline to 0, close)}
  .tab::before{clip-path:shape(from 0 100%,
      curve to calc(var(--flare) * 1.225 + 1px) calc(100% - var(--flare) * .974) with calc(var(--flare) + 1px) 100%,
      line to calc(var(--flare) + var(--slope) - var(--round) * .225 + 1px) calc(var(--round) * .974 + 1px),
      curve to calc(var(--flare) + var(--slope) + var(--round)) 1px with calc(var(--flare) + var(--slope) + 1px) 1px,
      hline to calc(100% - var(--flare) - var(--slope) - var(--round)),
      curve to calc(100% - var(--flare) - var(--slope) + var(--round) * .225 - 1px) calc(var(--round) * .974 + 1px) with calc(100% - var(--flare) - var(--slope) - 1px) 1px,
      line to calc(100% - var(--flare) * 1.225 - 1px) calc(100% - var(--flare) * .974),
      curve to 100% 100% with calc(100% - var(--flare) - 1px) 100%,
      close)}
}
.tab[aria-current]{--sink:0px;--foot:0px;--fill:var(--card);color:var(--ink);clip-path:none;z-index:2;cursor:default}
.tab:not([aria-current]):is(:hover,:focus-visible){--sink:-3px;color:var(--ink)}
.tab:not([aria-current]):active{--sink:0px;transition-duration:.12s}
.tab:focus-visible{outline:2px solid var(--accent);outline-offset:-7px;border-radius:9px}
.days.busy .tab{cursor:progress}
/* a strip too wide for the card: the tabs behind show only their day, the open one keeps its month; still too wide, it scrolls */
.days.tight .tab:not([aria-current]) .mo{display:none}
.card{width:100%;background:var(--card);border:1px solid var(--edge);border-radius:3px;box-shadow:var(--shadow);padding:14px 24px 16px;text-align:center;transition:background .6s var(--ease),border-color .6s var(--ease)}
.line{margin:0;font:italic 400 clamp(20px,.5vw + 16px,23px)/1.4 var(--sans);text-wrap:balance}
.line[hidden]{display:none}
.place{margin:8px 0 0;font:400 12px/1.4 var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
@media (max-width:640px){.card{padding:12px 16px 14px}.days ol{padding:8px 8px 0;gap:2px}.tab{--flare:8px;--slope:7px;--round:8px;min-width:0;height:44px;line-height:44px;padding:0 10px;font-stretch:75%;letter-spacing:.03em}.days.tight .tab{min-width:44px;padding:0 12px}}
.errors{width:min(100%,800px);white-space:pre-wrap;font:400 13px/1.5 var(--mono);color:#B3261E;border:1px solid currentColor;padding:12px}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
@media (prefers-reduced-motion:reduce){html,body,.tab{transition:none}.tab:not([aria-current]):is(:hover,:focus-visible){--sink:4px}}
</style>
<script type="importmap">${JSON.stringify(importmap)}</script>
</head>
<body>
<header class="corner">
  <a class="credit" href="${esc(credit)}" target="_blank" rel="noopener"><span class="logo" aria-hidden="true"><svg viewBox="0 0 64 64"><defs><clipPath id="pb-logo"><circle cx="32" cy="41" r="25"/></clipPath></defs><g clip-path="url(#pb-logo)"><rect x="29" y="14" width="6" height="27" transform="rotate(-60 32 41)"/><rect x="29" y="14" width="6" height="27" transform="rotate(-30 32 41)"/><rect x="29" y="14" width="6" height="27"/><rect x="29" y="14" width="6" height="27" transform="rotate(30 32 41)"/><rect x="29" y="14" width="6" height="27" transform="rotate(60 32 41)"/><path d="M0 36.5 32 41 64 36.5V43L32 47.5 0 43Z"/></g></svg></span>Made with Popbook</a>
  <div class="seg" role="group" aria-label="Day or night">
    <button id="day" aria-label="Day" aria-pressed="true"><svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="3.4"/><path d="M10 2.5v1.8M10 15.7v1.8M2.5 10h1.8M15.7 10h1.8M4.7 4.7l1.3 1.3M14 14l1.3 1.3M4.7 15.3 6 14M14 6l1.3-1.3"/></svg></button>
    <button id="night" aria-label="Night" aria-pressed="false"><svg viewBox="0 0 20 20"><path d="M15.5 12.6A6.2 6.2 0 0 1 7.4 4.5a6.2 6.2 0 1 0 8.1 8.1z"/></svg></button>
  </div>
</header>
<main>
  <h1 class="sr">${esc(title)}</h1>
  <div class="stage"><div id="book" class="book" role="img" aria-label="${esc(title)}: a paper pop-up book"></div></div>
  <div class="cap">
    <nav class="days" id="tabs-nav" aria-label="Pages" hidden><ol id="tabs"></ol></nav>
    <section class="card" aria-live="polite"><p class="line" id="line"></p><p class="place" id="place"></p></section>
  </div>
</main>
<script type="application/json" id="moments">${JSON.stringify(moments).replace(/</g, '\\u003c')}</script>
<script type="module">
import { mountBook, validateMoment } from 'popbook/book.js';
const $ = (id) => document.getElementById(id);
const html = document.documentElement;
const list = JSON.parse($('moments').textContent);
const bad = [];
const pages = list.filter((m) => { const e = validateMoment(m); if (e.length) { bad.push(m.id + ':\\n  - ' + e.join('\\n  - ')); console.error('[popbook] ' + m.id + ' skipped: ' + e.join(' | ')); } return !e.length; });
if (bad.length) { const p = document.createElement('pre'); p.className = 'errors'; p.textContent = 'These pages have errors and were skipped:\\n' + bad.join('\\n'); $('book').after(p); }
let idx = ${startOldest ? 0 : 'pages.length - 1'}, turning = false, book;
const q = new URLSearchParams(location.search);
{ const n = parseInt(q.get('page'), 10); if (n >= 0 && n < pages.length) idx = n; } // ?page=<n>: start on that page (0 = the oldest)
if (q.has('embed')) html.classList.add('embed');
const wanted = q.get('theme') || ${JSON.stringify(theme)};
let theme = wanted === 'day' || wanted === 'night' ? wanted : (matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day');
const short = (m) => { const d = new Date(String(m.date).length === 7 ? m.date + '-01T12:00' : m.date + 'T12:00'); return isNaN(d) ? m.date : d.toLocaleDateString('en-US', String(m.date).length === 7 ? { month: 'short', year: 'numeric' } : { month: 'short', day: 'numeric' }); };
function paint() {
  const m = pages[idx]; if (!m) return;
  $('line').textContent = (m.caption || '').trim(); $('line').hidden = !$('line').textContent;
  // the date once: on the open tab when the book has tabs (as the site does), else in the place line
  $('place').textContent = (pages.length > 1 ? [m.place] : [m.place, short(m).replace(/ /g, '\\u00a0')]).filter(Boolean).join('\\u00a0\\u00b7 '); // the date never breaks across lines on a phone
  [...$('tabs').querySelectorAll('.tab')].forEach((b, i) => i === idx ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  $('tabs-nav').classList.toggle('busy', turning);
  fitTabs();
  book?.setCorners?.({ prev: !turning && idx > 0, next: !turning && idx < pages.length - 1 });
  // the pages either side are built ahead while the reader looks at this one: the turn starts at once, and a corner can be pulled by hand
  if (!turning) book?.prepare?.({ prev: pages[idx - 1] || null, next: pages[idx + 1] || null });
}
// the date tabs fit the card: full dates, else the open tab's month and the others' days, else a strip that scrolls
function fitTabs() {
  const nav = $('tabs-nav'), ol = $('tabs');
  if (nav.hidden) return;
  nav.classList.remove('tight'); ol.classList.remove('scroll');
  const over = () => ol.scrollWidth > ol.clientWidth + 1;
  if (over()) nav.classList.add('tight');
  if (over()) { ol.classList.add('scroll'); const b = ol.querySelector('[aria-current]'); if (b) ol.scrollLeft = b.offsetLeft - (ol.clientWidth - b.offsetWidth) / 2; }
}
const long = (m) => { const d = new Date(String(m.date).length === 7 ? m.date + '-01T12:00' : m.date + 'T12:00'); return isNaN(d) ? m.date : d.toLocaleDateString('en-US', String(m.date).length === 7 ? { month: 'long', year: 'numeric' } : { month: 'long', day: 'numeric', year: 'numeric' }); };
function setTheme(t, fromBook) {
  theme = t; html.dataset.theme = t;
  $('day').setAttribute('aria-pressed', String(t === 'day')); $('night').setAttribute('aria-pressed', String(t === 'night'));
  if (!fromBook) book?.setTheme(t);
}
function go(i) {
  if (!book || turning || i < 0 || i >= pages.length || i === idx) return;
  const direction = i > idx ? 'next' : 'prev'; idx = i; turning = true; paint();
  book.setMoment(pages[idx], { direction }).finally(() => { turning = false; paint(); });
}
if (pages.length > 1) {
  $('tabs-nav').hidden = false;
  pages.forEach((m, i) => {
    const li = document.createElement('li'), b = document.createElement('button'), t = short(m), sp = String(m.date).length > 7 ? t.indexOf(' ') : -1;
    b.type = 'button'; b.className = 'tab';
    if (sp > 0) { const mo = document.createElement('span'); mo.className = 'mo'; mo.textContent = t.slice(0, sp + 1); b.append(mo, t.slice(sp + 1)); } else b.textContent = t;
    b.setAttribute('aria-label', [long(m), m.place].filter(Boolean).join(', '));
    b.addEventListener('click', () => go(i)); li.append(b); $('tabs').append(li);
  });
  new ResizeObserver(fitTabs).observe(document.querySelector('.cap'));
  document.fonts?.ready.then(fitTabs);
  addEventListener('keydown', (e) => { if (e.target.closest?.('button') && e.target.closest('#book')) return; if (e.key === 'ArrowLeft' && !e.target.closest?.('#book')) go(idx - 1); if (e.key === 'ArrowRight' && !e.target.closest?.('#book')) go(idx + 1); });
}
$('day').addEventListener('click', () => setTheme('day')); $('night').addEventListener('click', () => setTheme('night'));
// a host page can drive the theme: postMessage({ popbook: 'theme', theme: 'day' | 'night' }); the dial tells the host back
addEventListener('message', (e) => { if (e.source === parent && e.data?.popbook === 'theme' && /^(day|night)$/.test(e.data.theme)) setTheme(e.data.theme); });
if (parent !== window) new ResizeObserver(() => parent.postMessage({ popbook: 'size', height: Math.ceil(document.querySelector('main').getBoundingClientRect().height) }, '*')).observe(document.querySelector('main'));
const tellHost = (t) => { if (parent !== window) parent.postMessage({ popbook: 'theme', theme: t }, location.origin === 'null' ? '*' : location.origin); };
setTheme(theme, true);
paint();
if (pages.length) {
  try {
    book = await mountBook($('book'), {
      moment: pages[idx], theme, mode: 'detail', caption: false, label: ${JSON.stringify(title)}, startOpen: q.get('open') === '1',
      coverTitle: ${JSON.stringify(title)}, coverAuthor: ${JSON.stringify(author)},
      onTurn: (dir) => go(idx + (dir === 'next' ? 1 : -1)),
      onThemeChange: (t) => { setTheme(t, true); tellHost(t); }, // the sky dial in the book is a theme switch too
    });
    window.__book = book; window.__setTheme = setTheme; // for scripts/check.mjs
    paint();
  } catch (e) {
    console.error('[popbook] the book could not start:', e);
    const p = document.createElement('pre'); p.className = 'errors'; const msg = String(e && e.message || e); p.textContent = 'The book could not start: ' + msg + (/webgl|context/i.test(msg) ? ' (it needs WebGL and a recent browser)' : ''); $('book').replaceWith(p);
  }
}
</script>
</body>
</html>
`;
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
fs.writeFileSync(out, html);
console.log(`${out}: ${moments.length} page${moments.length === 1 ? '' : 's'}, ${mods.size} modules, ${(html.length / 1024 / 1024).toFixed(2)} MB`);
