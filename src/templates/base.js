// Shared pieces of the matchday-poster series: bundled fonts, text helpers, the
// strip every poster carries at the same height (it lines up across the profile
// grid) and the in-page fitting script.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Fonts are bundled (assets/fonts, all SIL OFL) and inlined as data URIs so
// rendering never depends on the network or on what the runner has installed.
const FONTS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'fonts');
const FONT_FILES = {
  Archivo: 'archivo.woff2',
  'Archivo Expanded': 'archivo-expanded.woff2',
  'League Gothic': 'league-gothic.woff2',
  'Abril Fatface': 'abril-fatface.woff2',
  'Alfa Slab One': 'alfa-slab-one.woff2',
  'Big Shoulders Display': 'big-shoulders-display.woff2',
  Shrikhand: 'shrikhand.woff2',
  'Rubik Mono One': 'rubik-mono-one.woff2',
};

export const fontCss = (...families) =>
  [...new Set(families)]
    .map((family) => {
      const data = fs.readFileSync(path.join(FONTS_DIR, FONT_FILES[family])).toString('base64');
      return `@font-face { font-family: '${family}'; font-weight: 100 1000; src: url(data:font/woff2;base64,${data}) format('woff2'); }`;
    })
    .join('\n');

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ESPN disambiguates names like "Libertad (Ecuador)" — drop the parenthetical.
export const cleanName = (s) => String(s ?? '').replace(/\s*\([^)]*\)\s*$/, '');

// Absolute box as a CSS rule: at('.crest', x, y, w, h, 'extra: declarations').
export const at = (selector, x, y, w, h, extra = '') =>
  `${selector} { position: absolute; left: ${x}px; top: ${y}px; width: ${w}px; height: ${h}px; ${extra} }`;

// Text that shrinks from its CSS font-size until it fits its box, wrapping only
// between words. Nothing is ever cut or replaced by an ellipsis.
export const fit = (cls, html) => `<div class="fit ${cls}" data-fit><span>${html}</span></div>`;

// Numeral whose INK (not its line box) fills the box, so each typeface can be
// aligned and cropped to the pixel. ax/ay: 0 start, 0.5 centre, 1 end; sx: the
// most it may be widened to fill the box.
export const ink = (cls, text, { textCls = 's', ax = 0.5, ay = 0.5, sx = 1 } = {}) =>
  `<svg class="ink ${cls}" data-ink data-ax="${ax}" data-ay="${ay}" data-sx="${sx}"><text class="${textCls}">${esc(text)}</text></svg>`;

// A crest is the club's image or, when there is none, its initials in a disc.
// The disc also goes in under every image: CSS hides it while the image is
// there, and settleCrests() drops an image the browser cannot draw (a corrupt
// file, an SVG it refuses), so the disc shows instead of an empty hole.
export function crest(team, logoUri) {
  const label = team.abbrev || cleanName(team.shortName) || '?';
  const fallback = `<div class="crest-fallback" data-fit><span>${esc(label)}</span></div>`;
  return `<div class="crest">${logoUri ? `<img src="${logoUri}" alt=""/>` : ''}${fallback}</div>`;
}

// The strip sits at the same height on every poster and bleeds off both sides.
export const STRIP_TOP = 1104;
export const strip = (left, right) => `
    <div class="strip">
      ${fit('kind', left)}
      ${fit('when', right)}
    </div>`;

export const foot = (main, sub) => `
    <footer class="foot">
      ${fit('venue', esc(main))}
      ${sub ? fit('city', esc(sub)) : ''}
    </footer>`;

// ESPN's LDU crest carries a stray row of pixels along its bottom edge, and the
// keyline turned it into three hairlines on the poster. Clears, in place, up to
// 3 outer rows or columns that span the image while the crest just inside them
// does not. A crest that really is flat at the edge is as wide inside: it stays.
export function clearStrayEdges(data, w, h) {
  const at = {
    top: (d, i) => d * w + i, bottom: (d, i) => (h - 1 - d) * w + i,
    left: (d, i) => i * w + d, right: (d, i) => i * w + w - 1 - d,
  };
  let cleared = 0;
  for (const [side, pixel] of Object.entries(at)) {
    const length = side === 'top' || side === 'bottom' ? w : h;
    const cover = (d) => {
      let n = 0;
      for (let i = 0; i < length; i++) if (data[pixel(d, i) * 4 + 3] > 8) n++;
      return n / length;
    };
    let depth = 0;
    while (depth < 4 && cover(depth) > 0.5) depth++;
    if (!depth || depth > 3 || cover(depth) > 0.25) continue;
    for (let d = 0; d < depth; d++) for (let i = 0; i < length; i++) data[pixel(d, i) * 4 + 3] = 0;
    cleared += depth;
  }
  return cleared;
}

// Runs in the page before the screenshot (see render.js).
async function cleanCrests() {
  for (const img of document.querySelectorAll('.crest img')) {
    try {
      await img.decode();
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (w < 16 || h < 16) continue;
      const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const pixels = ctx.getImageData(0, 0, w, h);
      if (!clearStrayEdges(pixels.data, w, h)) continue;
      ctx.putImageData(pixels, 0, 0);
      img.src = canvas.toDataURL('image/png');
      await img.decode();
    } catch {
      // A crest that cannot be read is drawn as it came.
    }
  }
}

// Runs in the page before fitPoster (see render.js). decode() rejects for an
// image that cannot be drawn; removing it uncovers the crest's fallback disc.
export async function settleCrests(doc = document) {
  await Promise.all(
    [...doc.querySelectorAll('.crest img')].map((img) => img.decode().catch(() => img.remove()))
  );
}

// Runs in the page first (see render.js): loads every bundled face, swaps any
// crest the browser cannot draw for its initials, fits the type to its boxes
// and clears stray crest edges. Resolves true when all of that is done; false
// if it takes longer than `cap` ms, so a face or crest that never settles can
// never hold the run. On false the steps still pending are skipped, and the
// type is fitted anyway if it was not yet, so the poster is still laid out.
export async function preparePoster(cap, win = window) {
  const doc = win.document;
  let late = false;
  let fitted = false;
  const fit = () => {
    fitted = true;
    win.fitPoster?.();
  };
  const steps = (async () => {
    await Promise.all([...doc.fonts].map((f) => f.load()));
    await doc.fonts.ready;
    if (late) return false;
    await win.settleCrests?.(doc);
    if (late) return false;
    fit();
    await win.cleanCrests?.();
    return true;
  })();
  let timer;
  const capped = new Promise((done) => { timer = win.setTimeout(() => done(false), cap); });
  try {
    const done = await Promise.race([steps, capped]);
    if (!done) {
      late = true;
      if (!fitted) fit();
    }
    return done;
  } finally {
    win.clearTimeout(timer);
  }
}

// Runs in the page right before the screenshot (see render.js), in place of a
// fixed pause: resolves true once every font face has loaded, every crest image
// still on the poster is decoded and a frame with all of them has been painted;
// false if that takes longer than `cap` ms, so a stuck face or image can never
// hold the run.
export async function posterReady(cap, win = window) {
  const doc = win.document;
  const settled = (async () => {
    await doc.fonts.ready;
    const imgs = [...doc.querySelectorAll('.crest img')];
    await Promise.all(imgs.map((img) => img.decode()));
    // Two frames: the first runs before the paint of the last layout change,
    // the second after it.
    await new Promise((done) => win.requestAnimationFrame(() => win.requestAnimationFrame(done)));
    return doc.fonts.status === 'loaded' && imgs.every((img) => img.complete && img.naturalWidth > 0);
  })().catch(() => false);
  let timer;
  const late = new Promise((done) => { timer = win.setTimeout(() => done(false), cap); });
  try {
    return await Promise.race([settled, late]);
  } finally {
    win.clearTimeout(timer);
  }
}

// Runs in the page once fonts are loaded (see render.js).
function fitPoster() {
  const ctx = document.createElement('canvas').getContext('2d');
  for (const svg of document.querySelectorAll('[data-ink]')) {
    const text = svg.querySelector('text');
    const css = getComputedStyle(text);
    const inset = parseFloat(css.getPropertyValue('--inset')) || 0;
    const W = svg.clientWidth - inset * 2;
    const H = svg.clientHeight - inset * 2;
    ctx.font = `${css.fontWeight} 1000px ${css.fontFamily}`;
    const m = ctx.measureText(text.textContent);
    const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
    const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    // A lone dash or a "1" must not grow past what a "0" would measure.
    const zero = ctx.measureText('0');
    const s = Math.min(W / w, H / Math.max(h, zero.actualBoundingBoxAscent));
    const sx = Math.min(Number(svg.dataset.sx), Math.max(1, W / (w * s)));
    const x = inset + (W - w * s * sx) * Number(svg.dataset.ax) + m.actualBoundingBoxLeft * s * sx;
    const y = inset + (H - h * s) * Number(svg.dataset.ay) + m.actualBoundingBoxAscent * s;
    text.setAttribute('font-size', '1000');
    text.setAttribute('transform', `matrix(${s * sx} 0 0 ${s} ${x} ${y})`);
  }
  for (const box of document.querySelectorAll('[data-fit]')) {
    if (!box.getClientRects().length) continue; // hidden, e.g. the disc under a crest image
    const span = box.firstElementChild;
    const css = getComputedStyle(box);
    const W = box.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
    let size = parseFloat(css.fontSize);
    // scrollWidth, not offsetWidth: it also counts a single word that sticks out.
    while (size > 14 && (span.scrollWidth > W || span.offsetHeight > box.clientHeight)) {
      size -= 1;
      box.style.fontSize = `${size}px`;
    }
  }
}

export const BASE_CSS = `
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: 1080px; height: 1350px; }
  .poster { position: relative; width: 1080px; height: 1350px; overflow: hidden; font-family: 'Archivo', sans-serif; }
  .art { position: absolute; inset: 0; width: 1080px; height: 1350px; }
  .fit { display: flex; align-items: center; }
  .fit > span, .crest-fallback > span { display: inline-block; flex: none; max-width: 100%; text-wrap: balance; }
  .fit, .crest-fallback { line-height: 1; }
  .ink { overflow: visible; }
  .ink text { fill: currentColor; }
  .side, .team { display: contents; }

  /* Crests are die-cut: white keyline plus a hair of shadow, so any club's
     colours hold on any ground. */
  .crest { display: flex; align-items: center; justify-content: center; }
  .crest img {
    width: 100%; height: 100%; object-fit: contain;
    filter: drop-shadow(3px 0 0 #fff) drop-shadow(-3px 0 0 #fff) drop-shadow(0 3px 0 #fff) drop-shadow(0 -3px 0 #fff)
      drop-shadow(0 0 1px rgba(0, 0, 0, 0.7));
  }
  .crest img + .crest-fallback { display: none; }
  .crest-fallback {
    width: 84%; aspect-ratio: 1; padding: 8%; border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    background: #fff; color: #101a3c; border: 5px solid #101a3c; outline: 5px solid #fff;
    font-weight: 900; font-size: 80px;
  }

  .name, .tag, .hour { text-transform: uppercase; }
  .form { display: flex; align-items: center; gap: 7px; }
  .form i {
    font-style: normal; font-weight: 800; font-size: 29px; line-height: 1;
    width: 42px; height: 42px; display: flex; align-items: center; justify-content: center;
    border: 3px solid currentColor;
  }
  .form .f-w { background: currentColor; }
  .form .f-w b { color: var(--under); font-weight: 900; }
  .form .f-l { border-color: transparent; }
  .scor { font-weight: 700; font-size: 38px; line-height: 1.18; }
  .scor em { font-style: normal; white-space: nowrap; display: inline-block; margin-right: 0.7em; }
  .scor em:last-child { margin-right: 0; }

  .strip {
    position: absolute; left: 0; top: ${STRIP_TOP}px; width: 1080px; height: 100px;
    background: var(--strip, #fff); color: var(--strip-ink, #101a3c);
    display: flex; justify-content: space-between; padding: 0 60px;
    font-weight: 900; font-size: 50px;
  }
  .strip .fit { height: 100px; width: 440px; font-size: 50px; }
  .strip .fit > span { white-space: nowrap; max-width: none; }
  .strip .when { width: 490px; justify-content: flex-end; text-align: right; }
  .foot { position: absolute; left: 60px; top: 1222px; width: 960px; }
  .foot .venue { height: 56px; font-size: 46px; font-weight: 800; }
  .foot .venue > span { white-space: nowrap; max-width: none; }
  .foot .city { height: 42px; font-size: 32px; font-weight: 500; }
`;

export const page = ({ fonts, css, body, cls = '' }) => `<!doctype html>
<html lang="es"><head><meta charset="utf-8"/>
<style>
  ${fontCss('Archivo', ...fonts)}
  ${BASE_CSS}
  .ink { font-family: '${fonts[0]}'; font-weight: ${fonts[0] === 'Archivo Expanded' || fonts[0] === 'Big Shoulders Display' ? 900 : 400}; }
  ${css}
</style>
<script>${clearStrayEdges.toString()}
window.settleCrests = ${settleCrests.toString()};
window.cleanCrests = ${cleanCrests.toString()};
window.preparePoster = ${preparePoster.toString()};
window.posterReady = ${posterReady.toString()};
window.fitPoster = ${fitPoster.toString()};</script>
</head>
<body><div class="poster ${cls}">${body}</div></body></html>`;
