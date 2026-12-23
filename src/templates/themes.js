// One print tradition per competition. Each theme decides its own typeface,
// colours, geometry and reading path; they only share the slot names below, the
// strip and the idea of the series: ONE giant number per poster (the day of the
// match, the score, LDU's place in the table).
//
// A theme is { tag, fonts, widen?, flaps?, fixture(), result(ctx) }. Both
// functions return { css, art, twin? } where css places the slots with at() and
// art is SVG drawn under the content.
//
// ctx for results: { mood: 'win'|'draw'|'loss', home, away } where home/away are
// { size: 'big'|'small'|'even', ldu: boolean }. The mood (always LDU's) changes
// the inks; the sizes follow the scoreline, so the poster itself says who won.

import { at, STRIP_TOP as Y } from './base.js';

const svg = (inner) => `<svg class="art" viewBox="0 0 1080 1350" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
const poly = (points, attrs) => `<polygon points="${points}" ${attrs}/>`;
const bySize = (side, values) => values[side.size];

// LigaPro: two-ink street letterpress. LDU's blue, red and white, and the
// inverted triangle of its geometry pushed through the paper.
const ligapro = {
  tag: 'LigaPro Serie A',
  fonts: ['League Gothic'],
  widen: 1.4, // wood type came in wider cuts of the same face
  fixture() {
    return {
      art: svg(`<rect width="1080" height="1350" fill="#1b3f9e"/>${poly('300,0 1200,0 750,700', 'fill="#d01c2e"')}`),
      css: `
        .poster { color: #fff; --under: #1b3f9e; }
        ${at('.num', -26, -24, 740, 716)}
        ${at('.tag', 736, 62, 284, 130, "font: 400 64px/.95 'League Gothic'; justify-content: flex-end; text-align: right;")}
        ${at('.hour', 736, 214, 284, 260, "font: 400 156px/.86 'League Gothic'; justify-content: flex-end; text-align: right; align-items: flex-start;")}
        ${at('.home .crest', 60, 716, 172, 172)} ${at('.away .crest', 60, 910, 172, 172)}
        ${at('.home .name', 262, 712, 490, 180, "font: 400 170px/.84 'League Gothic';")}
        ${at('.away .name', 262, 906, 490, 180, "font: 400 170px/.84 'League Gothic';")}
        ${at('.home .form', 786, 776, 240, 54)} ${at('.away .form', 786, 970, 240, 54)}`,
    };
  },
  result({ mood, home }) {
    const cut = 90 + { big: 636, small: 372, even: 504 }[home.size]; // where the two rows meet
    const row = (side, top, h, big) => `
      ${at(`.${side} .digit`, -14, top + 14, 520, h - 28)}
      ${at(`.${side} .crest`, 560, top + 34, big ? 190 : 140, big ? 190 : 140)}
      ${at(`.${side} .name`, big ? 560 : 726, top + (big ? 236 : 34), big ? 460 : 294, big ? 138 : 140, "font: 400 164px/.84 'League Gothic';")}
      ${at(`.${side} .scor`, 560, top + (big ? 388 : 192), 460, h - (big ? 400 : 204), 'align-items: flex-start;')}`;
    const top = home.ldu ? 90 : Math.min(cut - 60, 420); // the triangle marks LDU's row
    const triangle = (attrs) => poly(`-230,${top} 660,${top} 215,${top + 800}`, attrs);
    const inks = {
      win: { bg: '#fbfaf6', ink: '#1b3f9e', strip: '#1b3f9e', art: triangle('fill="#d01c2e"') },
      draw: { bg: '#1b3f9e', ink: '#fff', strip: '#fff', art: poly(`0,${cut} 1080,${cut} 1080,1350 0,1350`, 'fill="#d01c2e"') },
      loss: { bg: '#141b2f', ink: '#aab3c9', strip: '#aab3c9', art: triangle('fill="#1f2944"') },
    }[mood];
    return {
      art: svg(`<rect width="1080" height="1350" fill="${inks.bg}"/>${inks.art}<rect y="${cut - 3}" width="1080" height="6" fill="${inks.ink}"/>`),
      css: `
        .poster { color: ${inks.ink}; --strip: ${inks.strip}; --strip-ink: ${mood === 'win' ? '#fff' : '#141b2f'}; }
        ${mood === 'win' ? '.name, .scor { color: #101a3c; } .digit { mix-blend-mode: multiply; }' : ''}
        ${mood === 'loss' ? '.name, .scor, .ldu .digit { color: #e6e9f1; }' : ''}
        ${at('.tag', 60, 34, 960, 50, "font: 400 48px/1 'League Gothic';")}
        ${row('home', 90, cut - 90, cut - 90 > 450)}
        ${row('away', cut, Y - cut, Y - cut > 450)}`,
    };
  },
};

// Libertadores: a cup night seen from above. Black and gold, the tiers of the
// stadium as engraved rings, a fat didone.
const rings = (cx, cy, color, from = 0) =>
  [260, 330, 392, 446, 494, 560, 640, 736, 850, 984, 1140, 1320]
    .slice(from)
    .map((r, i) => `<ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${r * 0.82}" fill="none" stroke="${color}" stroke-width="${3 + ((i + from) % 4) * 5}"/>`)
    .join('');
const libertadores = {
  tag: 'Conmebol Libertadores',
  fonts: ['Abril Fatface'],
  fixture() {
    return {
      art: svg(`<rect width="1080" height="1350" fill="#0d0b0a"/><g opacity=".5">${rings(1080, 420, '#9a7430')}</g>`),
      css: `
        .poster { color: #f5ecd8; --under: #0d0b0a; --strip: #e3b550; --strip-ink: #0d0b0a; }
        ${at('.num', 330, 150, 790, 500, 'color: #e3b550;')}
        ${at('.tag', 60, 62, 760, 60, "font: 400 48px/1 'Abril Fatface'; text-transform: none;")}
        ${at('.hour', 60, 520, 300, 130, "font: 400 104px/.95 'Abril Fatface'; align-items: flex-end;")}
        ${at('.home .crest', 60, 690, 180, 180)} ${at('.away .crest', 560, 690, 180, 180)}
        ${at('.home .name', 60, 890, 450, 110, "font: 400 86px/.95 'Abril Fatface'; text-transform: none;")}
        ${at('.away .name', 560, 890, 460, 110, "font: 400 86px/.95 'Abril Fatface'; text-transform: none;")}
        ${at('.home .form', 60, 1022, 300, 50)} ${at('.away .form', 560, 1022, 300, 50)}`,
    };
  },
  result({ mood, home, away }) {
    const split = { big: 640, small: 440, even: 540 }[home.size];
    const inks = {
      win: { bg: '#e3b550', ring: '#c4932f', ink: '#120e08', dim: '#120e08', strip: '#120e08', on: '#e3b550' },
      draw: { bg: '#0d0b0a', ring: '#4b3a1b', ink: '#e3b550', dim: '#e3b550', strip: '#f5ecd8', on: '#0d0b0a' },
      loss: { bg: '#100f0f', ring: '#2c2824', ink: '#e9e1d1', dim: '#8d8069', strip: '#8d8069', on: '#0d0b0a' },
    }[mood];
    const col = (side, info, x, w, edge) => `
      ${at(`.${side} .digit`, x, bySize(info, { big: 140, small: 380, even: 200 }), w, bySize(info, { big: 560, small: 320, even: 500 }), `color: ${info.ldu ? inks.ink : inks.dim};`)}
      ${at(`.${side} .crest`, edge, 740, 130, 130)}
      ${at(`.${side} .name`, edge + (info.size === 'small' ? 0 : 154), info.size === 'small' ? 880 : 740, w - (info.size === 'small' ? 20 : 174), info.size === 'small' ? 90 : 130, "font: 400 88px/.94 'Abril Fatface'; text-transform: none;")}
      ${at(`.${side} .scor`, edge, info.size === 'small' ? 976 : 890, w - 20, info.size === 'small' ? 118 : 196, 'align-items: flex-start;')}`;
    return {
      art: svg(`<rect width="1080" height="1350" fill="${inks.bg}"/>${rings(home.size === 'small' ? 1080 : home.size === 'big' ? 0 : 540, 420, inks.ring)}${
        mood === 'draw' ? '<rect x="538" y="150" width="4" height="940" fill="#e3b550"/>' : ''}`),
      css: `
        .poster { color: ${mood === 'win' ? '#120e08' : '#f5ecd8'}; --strip: ${inks.strip}; --strip-ink: ${inks.on}; }
        ${at('.tag', 60, 56, 960, 56, "font: 400 48px/1 'Abril Fatface'; text-transform: none;")}
        ${col('home', home, 40, split - 60, 60)}
        ${col('away', away, split + 20, 1010 - split, split + 30)}`,
    };
  },
};

// Sudamericana: the continental trip. Everything rides on one diagonal.
const slant = 'transform: skewX(-9deg);';
const sudamericana = {
  tag: 'Conmebol Sudamericana',
  fonts: ['Archivo Expanded'],
  fixture() {
    const lanes = [0, 1, 2, 3, 4].map((i) => poly(`0,${800 + i * 40} 1080,${430 + i * 40} 1080,${436 + i * 46} 0,${806 + i * 46}`, 'fill="#ffe2d3"')).join('');
    return {
      art: svg(`<rect width="1080" height="1350" fill="#ff5a3d"/>${poly('0,0 1080,0 1080,400 0,770', 'fill="#0c2440"')}${lanes}`),
      css: `
        .poster { color: #fff; --strip: #0c2440; --strip-ink: #fff; }
        ${at('.num', 40, 336, 1010, 460, 'transform: rotate(-18.9deg) skewX(-9deg); color: #fff; paint-order: stroke;')}
        .num text { stroke: #0c2440; stroke-width: 26; paint-order: stroke; }
        .foot { color: #0c2440; }
        ${at('.tag', 60, 52, 620, 50, `font: 800 40px/1 'Archivo'; ${slant}`)}
        ${at('.home .crest', 60, 122, 176, 176)}
        ${at('.home .name', 262, 122, 560, 118, `font: 900 84px/.95 'Archivo Expanded'; ${slant}`)}
        ${at('.home .form', 262, 250, 300, 48)}
        ${at('.away .crest', 844, 850, 176, 176)}
        ${at('.away .name', 370, 912, 450, 118, `font: 900 84px/.95 'Archivo Expanded'; ${slant} justify-content: flex-end; text-align: right; color: #0c2440;`)}
        ${at('.away .form', 520, 1040, 300, 48, 'justify-content: flex-end; color: #0c2440;')}
        .home { --under: #0c2440; } .away { --under: #ff5a3d; }
        ${at('.hour', 60, 994, 300, 98, `font: 900 106px/.95 'Archivo'; ${slant} color: #0c2440;`)}`,
    };
  },
  result({ mood, home, away }) {
    const right = { big: 560, small: 250, even: 400 }[home.size];
    const left = right + 310;
    const inks = {
      win: { ldu: '#ff5a3d', rival: '#0c2440', on: '#0c2440', off: '#ffe2d3', strip: '#fff', sink: '#0c2440' },
      draw: { ldu: '#ffe2d3', rival: '#0c2440', on: '#0c2440', off: '#ffe2d3', strip: '#ff5a3d', sink: '#0c2440' },
      loss: { ldu: '#0c2440', rival: '#8a98a9', on: '#ffe2d3', off: '#0c1a2b', strip: '#c9d0d8', sink: '#0c2440' },
    }[mood];
    const paint = (info) => (info.ldu ? inks.ldu : inks.rival);
    const text = (info) => (info.ldu ? inks.on : inks.off);
    const hs = home.size;
    const as = away.size;
    const nameFont = `font: 900 84px/.95 'Archivo Expanded'; ${slant}`;
    return {
      art: svg(`<rect width="1080" height="1350" fill="${paint(away)}"/>${poly(`0,0 1080,0 1080,${right} 0,${left}`, `fill="${paint(home)}"`)}`),
      css: `
        .poster { --strip: ${inks.strip}; --strip-ink: ${inks.sink}; }
        .home, .tag { color: ${text(home)}; } .away, .foot { color: ${text(away)}; }
        ${at('.tag', 60, 40, 700, 48, `font: 800 38px/1 'Archivo'; ${slant}`)}
        ${at('.home .digit', 34, 108, bySize(home, { big: 600, small: 300, even: 440 }), bySize(home, { big: 620, small: 270, even: 420 }), slant)}
        ${at('.home .crest', bySize(home, { big: 680, small: 370, even: 520 }), 108, bySize(home, { big: 170, small: 110, even: 150 }), bySize(home, { big: 170, small: 110, even: 150 }))}
        ${hs === 'small'
          ? at('.home .name', 500, 108, 520, 104, nameFont) + at('.home .scor', 370, 230, 420, 130, 'align-items: flex-start;')
          : at('.home .name', hs === 'big' ? 680 : 520, hs === 'big' ? 300 : 272, hs === 'big' ? 340 : 480, 100, nameFont) +
            at('.home .scor', hs === 'big' ? 680 : 520, hs === 'big' ? 412 : 384, hs === 'big' ? 340 : 330, hs === 'big' ? 190 : 110, 'align-items: flex-start; font-size: 34px;')}
        ${at('.away .digit', bySize(away, { big: 446, small: 746, even: 606 }), bySize(away, { big: 460, small: 816, even: 660 }), bySize(away, { big: 600, small: 300, even: 440 }), bySize(away, { big: 620, small: 264, even: 420 }), slant)}
        ${as === 'small'
          ? at('.away .crest', 60, 930, 110, 110) + at('.away .name', 190, 930, 520, 104, nameFont) + at('.away .scor', 340, 830, 380, 90, 'align-items: flex-end; justify-content: flex-end; text-align: right; font-size: 34px;')
          : at('.away .crest', 60, as === 'big' ? 660 : 760, 160, 160) +
            at('.away .name', 60, as === 'big' ? 836 : 932, as === 'big' ? 360 : 500, 90, nameFont) +
            at('.away .scor', 60, as === 'big' ? 934 : 1026, as === 'big' ? 360 : 520, as === 'big' ? 160 : 70, 'align-items: flex-start; font-size: 34px;')}`,
    };
  },
};

// Copa Ecuador: a fight-night bill in the proportions of the flag, set in slab.
const copaecuador = {
  tag: 'Copa Ecuador',
  fonts: ['Alfa Slab One'],
  fixture() {
    const slab = (size) => `font: 400 ${size}px/.92 'Alfa Slab One';`;
    return {
      art: svg('<rect width="1080" height="1350" fill="#ffd000"/><rect y="604" width="1080" height="250" fill="#12389a"/><rect y="854" width="1080" height="250" fill="#d3202f"/>'),
      css: `
        .poster { color: #101a3c; --strip: #101a3c; --strip-ink: #fff; }
        ${at('.num', 40, 142, 700, 462)}
        ${at('.tag', 60, 46, 960, 70, slab(66))}
        ${at('.hour', 770, 142, 250, 420, slab(108) + 'align-items: flex-start; justify-content: flex-end; text-align: right;')}
        .home, .away { color: #fff; } .home { --under: #12389a; } .away { --under: #d3202f; }
        ${at('.home .crest', 60, 642, 176, 176)} ${at('.away .crest', 60, 892, 176, 176)}
        ${at('.home .name', 270, 634, 750, 128, slab(112))} ${at('.away .name', 270, 884, 750, 128, slab(112))}
        ${at('.home .form', 270, 776, 300, 48)} ${at('.away .form', 270, 1026, 300, 48)}`,
    };
  },
  result({ mood, home, away }) {
    const cut = { big: 744, small: 480, even: 612 }[home.size];
    const slab = (size) => `font: 400 ${size}px/.92 'Alfa Slab One';`;
    const hues = {
      win: { ldu: '#ffd000', rival: '#12389a' },
      draw: { ldu: '#ffd000', rival: '#d3202f' },
      loss: { ldu: '#3d4663', rival: '#101a3c' },
    }[mood];
    const paint = (i) => (i.ldu ? hues.ldu : hues.rival);
    const text = (i) => (paint(i) === '#ffd000' ? '#101a3c' : mood === 'loss' && !i.ldu ? '#ffd000' : '#fff');
    const band = (side, info, top, h) => {
      const small = info.size === 'small';
      return `
      .${side} { color: ${text(info)}; }
      ${at(`.${side} .digit`, small ? 740 : 560, top + 28, small ? 300 : 520, h - (small ? 60 : 56))}
      ${at(`.${side} .crest`, 60, top + 30, small ? 130 : 200, small ? 130 : 200)}
      ${at(`.${side} .name`, small ? 214 : 60, top + (small ? 30 : 250), small ? 500 : 480, small ? 130 : 140, slab(100))}
      ${at(`.${side} .scor`, 60, top + (small ? 180 : 404), small ? 640 : 480, h - (small ? 200 : 420), 'align-items: flex-start;')}`;
    };
    return {
      art: svg(`<rect width="1080" height="1350" fill="${paint(home)}"/><rect y="${cut}" width="1080" height="${1350 - cut}" fill="${paint(away)}"/>`),
      css: `
        .poster { --strip: ${mood === 'draw' ? '#12389a' : '#fff'}; --strip-ink: ${mood === 'draw' ? '#fff' : '#101a3c'}; }
        .tag { color: ${text(home)}; } .foot { color: ${text(away)}; }
        ${at('.tag', 60, 36, 960, 60, slab(52))}
        ${band('home', home, 104, cut - 104)} ${band('away', away, cut, Y - cut)}`,
    };
  },
};

// Supercopa: one night, two halves. The number straddles the seam and swaps ink.
const supercopa = {
  tag: 'Supercopa Ecuador',
  fonts: ['Big Shoulders Display'],
  fixture() {
    const d = (size) => `font: 900 ${size}px/.9 'Big Shoulders Display';`;
    return {
      art: svg('<rect width="1080" height="1350" fill="#e4e0ee"/><rect x="540" width="540" height="1350" fill="#2b1161"/>'),
      twin: true, // draw .num and .hour twice, one ink per half
      css: `
        .poster { color: #2b1161; --strip: #ff7a45; --strip-ink: #1b0a40; }
        .away, .seam-r { color: #e4e0ee; } .home { --under: #e4e0ee; } .away { --under: #2b1161; }
        .seam-l, .seam-r { position: absolute; top: 0; width: 540px; height: ${Y}px; overflow: hidden; }
        .seam-l { left: 0; } .seam-r { left: 540px; }
        .seam-r > * { margin-left: -540px; }
        ${at('.num', 186, 128, 708, 580)}
        ${at('.hour', 240, 966, 600, 118, d(136) + 'justify-content: center; white-space: nowrap;')}
        ${at('.tag', 60, 40, 440, 60, d(54))}
        ${at('.home .name', -205, 358, 640, 110, d(130) + 'transform: rotate(-90deg); justify-content: center;')}
        ${at('.away .name', 645, 358, 640, 110, d(130) + 'transform: rotate(90deg); justify-content: center;')}
        ${at('.home .crest', 262, 738, 160, 160)} ${at('.away .crest', 658, 738, 160, 160)}
        ${at('.home .form', 222, 910, 240, 46)} ${at('.away .form', 618, 910, 240, 46)}
        .foot { left: 0; width: 1080px; }
        .foot .venue { width: 450px; height: 96px; margin-left: 60px; } .foot .venue > span { white-space: normal; max-width: 100%; }
        .foot .city { position: absolute; left: 580px; top: 0; width: 460px; height: 96px; color: #e4e0ee; font-size: 40px; }`,
    };
  },
  result({ mood, home, away }) {
    const seam = { big: 640, small: 440, even: 540 }[home.size];
    const d = (size) => `font: 900 ${size}px/.9 'Big Shoulders Display';`;
    const hues = {
      win: { ldu: ['#ff7a45', '#1b0a40'], rival: ['#2b1161', '#e4e0ee'] },
      draw: { ldu: ['#e4e0ee', '#2b1161'], rival: ['#2b1161', '#e4e0ee'] },
      loss: { ldu: ['#8d86a3', '#150c2a'], rival: ['#1c1430', '#cfc8e0'] },
    }[mood];
    const paint = (i) => (i.ldu ? hues.ldu : hues.rival);
    const half = (side, info, x, w) => {
      const outer = side === 'home' ? x + 46 : x + w - 146;
      const inner = side === 'home' ? x + 164 : x + 30;
      const iw = w - 194;
      return `
        .${side} { color: ${paint(info)[1]}; }
        ${at(`.${side} .name`, outer - 270, 400, 640, 100, d(116) + `transform: rotate(${side === 'home' ? -90 : 90}deg); justify-content: center;`)}
        ${at(`.${side} .digit`, inner, bySize(info, { big: 124, small: 400, even: 180 }), iw, bySize(info, { big: 620, small: 330, even: 540 }))}
        ${at(`.${side} .crest`, inner + iw / 2 - 80, 756, 160, 160)}
        ${at(`.${side} .scor`, side === 'home' ? x + 50 : x + 30, 926, w - 80, 168, 'align-items: flex-start; justify-content: center; text-align: center;')}`;
    };
    return {
      art: svg(`<rect width="1080" height="1350" fill="${paint(home)[0]}"/><rect x="${seam}" width="${1080 - seam}" height="1350" fill="${paint(away)[0]}"/>`),
      css: `
        .poster { --strip: ${mood === 'draw' ? '#ff7a45' : mood === 'win' ? '#e4e0ee' : '#cfc8e0'}; --strip-ink: #1b0a40; }
        .tag { color: ${paint(home)[1]}; }
        ${at('.tag', 60, 40, seam - 90, 60, d(54))}
        ${half('home', home, 0, seam)} ${half('away', away, seam, 1080 - seam)}
        .foot { left: 0; width: 1080px; }
        .foot .fit { position: absolute; top: 0; height: 100px; font-size: 40px; } .foot .venue > span { white-space: normal; max-width: 100%; }
        .foot .${seam >= 540 ? 'venue' : 'city'} { left: 60px; width: ${seam - 90}px; color: ${paint(home)[1]}; }
        .foot .${seam >= 540 ? 'city' : 'venue'} { left: ${seam + 40}px; width: ${980 - seam}px; color: ${paint(away)[1]}; }`,
    };
  },
};

// Friendly: a sunny seventies print, all balls and a script-like fat italic.
const ball = (cx, cy, r, fill, seam) => `
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>
  <g fill="none" stroke="${seam}" stroke-width="${r * 0.05}">
    <path d="M${cx - r * 0.94},${cy - r * 0.34} Q${cx},${cy - r * 0.62} ${cx + r * 0.94},${cy - r * 0.34}"/>
    <path d="M${cx - r * 0.94},${cy + r * 0.34} Q${cx},${cy + r * 0.62} ${cx + r * 0.94},${cy + r * 0.34}"/>
  </g>`;
const amistoso = {
  tag: 'Partido amistoso',
  fonts: ['Shrikhand'],
  fixture() {
    const s = (size) => `font: 400 ${size}px/.95 'Shrikhand'; text-transform: none;`;
    return {
      art: svg(`<rect width="1080" height="1350" fill="#0b7d74"/>${ball(690, 372, 440, '#f7b733', '#ef9f1c')}<circle cx="196" cy="642" r="172" fill="#f0573f"/>`),
      css: `
        .poster { color: #fff4dd; --under: #0b7d74; --strip: #fff4dd; --strip-ink: #123b3a; }
        ${at('.num', 340, 120, 690, 490, 'color: #123b3a;')}
        ${at('.tag', 60, 50, 236, 130, s(60))}
        ${at('.hour', 52, 560, 288, 164, s(110) + 'justify-content: center; text-align: center;')}
        ${at('.home .crest', 60, 836, 116, 116)} ${at('.away .crest', 60, 968, 116, 116)}
        ${at('.home .name', 206, 836, 560, 116, s(100))} ${at('.away .name', 206, 968, 560, 116, s(100))}
        ${at('.home .form', 782, 870, 240, 48)} ${at('.away .form', 782, 1002, 240, 48)}
        .form i { border-radius: 50%; }`,
    };
  },
  result({ mood, home, away }) {
    const s = (size) => `font: 400 ${size}px/.95 'Shrikhand'; text-transform: none;`;
    const inks = {
      win: { bg: '#f7b733', ink: '#123b3a', ldu: '#f0573f', rival: '#0b7d74', num: '#fff4dd', seam: '#d9452f', seam2: '#096a62', strip: '#0b7d74', on: '#fff4dd' },
      draw: { bg: '#fff4dd', ink: '#123b3a', ldu: '#f7b733', rival: '#0b7d74', num: '#123b3a', seam: '#ef9f1c', seam2: '#0a7068', strip: '#f0573f', on: '#2a0b06' },
      loss: { bg: '#123b3a', ink: '#e9e2cf', ldu: '#0f2f2f', rival: '#5f7f78', num: '#fff4dd', seam: '#1c4a49', seam2: '#567570', strip: '#b9c9bd', on: '#123b3a' },
    }[mood];
    const geo = { big: [340, 400, 366], small: [200, 580, 176], even: [270, 420, 262] };
    const place = (info, right) => { const [x, y, r] = geo[info.size]; return [right ? 1080 - x : x, y, r]; };
    const [hx, hy, hr] = place(home, false);
    const [ax, ay, ar] = place(away, true);
    const draw = (info, x, y, r) => ball(x, y, r, info.ldu ? inks.ldu : inks.rival, info.ldu ? inks.seam : inks.seam2);
    const split = { big: 640, small: 440, even: 540 }[home.size];
    const col = (side, x, w) => `
      ${at(`.${side} .crest`, x, 794, 120, 120)}
      ${at(`.${side} .name`, x + 136, 794, w - 136, 120, s(76))}
      ${at(`.${side} .scor`, x, 928, w, 164, 'align-items: flex-start; font-size: 36px;')}`;
    return {
      art: svg(`<rect width="1080" height="1350" fill="${inks.bg}"/>${draw(home, hx, hy, hr)}${draw(away, ax, ay, ar)}`),
      css: `
        .poster { color: ${inks.ink}; --strip: ${inks.strip}; --strip-ink: ${inks.on}; }
        .digit { color: ${inks.num}; } ${mood === 'draw' ? `.home:not(.ldu) .digit, .away:not(.ldu) .digit { color: #fff4dd; }` : ''}
        ${at('.home .digit', hx - hr * 0.76, hy - hr * 0.66, hr * 1.5, hr * 1.32)}
        ${at('.away .digit', ax - ar * 0.76, ay - ar * 0.66, ar * 1.5, ar * 1.32)}
        ${home.size === 'big' ? at('.tag', 740, 56, 280, 130, s(56) + 'justify-content: flex-end; text-align: right;') : home.size === 'small' ? at('.tag', 60, 56, 270, 130, s(56)) : at('.tag', 60, 50, 960, 70, s(56))}
        ${col('home', 60, split - 80)} ${col('away', split + 30, 990 - split)}`,
    };
  },
};

// Anything else (Recopa, club cups abroad): the departures board. Names are set
// one flap per letter; the winner's flaps light up.
const otra = {
  tag: 'Competición internacional',
  fonts: ['Rubik Mono One'],
  flaps: true,
  fixture() {
    return {
      art: svg('<rect width="1080" height="1350" fill="#0f1116"/>'),
      css: `
        .poster { color: #f3f1ea; --strip: #b9beff; --strip-ink: #0f1116; --flap: #262a35; --under: #0f1116; }
        ${flapCss}
        ${at('.num', 60, 130, 670, 560)}
        ${at('.tag', 60, 44, 960, 50, "font: 700 40px/1 'Archivo'; text-transform: none;")}
        ${at('.hour', 760, 130, 260, 560, "font: 900 100px/1.05 'Archivo'; border-radius: 14px; background: #b9beff; color: #0f1116; padding: 0 16px; justify-content: center; text-align: center;")}
        ${at('.home .crest', 60, 716, 120, 120)} ${at('.away .crest', 60, 910, 120, 120)}
        ${at('.home .flaps', 204, 716, 816, 120)} ${at('.away .flaps', 204, 910, 816, 120)}
        ${at('.home .form', 204, 846, 300, 48)} ${at('.away .form', 204, 1040, 300, 48)}`,
    };
  },
  result({ mood, home, away }) {
    const on = { win: '#b9beff', draw: '#f3f1ea', loss: '#5a6072' }[mood];
    const row = (side, info, x) => {
      const lit = info.ldu ? mood !== 'loss' : mood !== 'win';
      const face = lit ? (info.ldu ? on : mood === 'draw' ? '#f3f1ea' : '#5a6072') : '#262a35';
      const inkc = face === '#5a6072' || face === '#262a35' ? '#f3f1ea' : '#0f1116';
      const top = side === 'home' ? 640 : 872;
      return `
        .${side} { --flap: ${face}; } .${side} .flap, .${side} .digit { color: ${inkc}; }
        ${at(`.${side} .digit`, x, 120, 470, 490)}
        ${at(`.${side} .crest`, 60, top, 110, 110)}
        ${at(`.${side} .flaps`, 194, top, 826, 110)}
        ${at(`.${side} .scor`, 194, top + 124, 826, 92, 'align-items: flex-start;')}`;
    };
    return {
      art: svg('<rect width="1080" height="1350" fill="#0f1116"/>'),
      css: `
        .poster { color: #f3f1ea; --strip: ${mood === 'loss' ? '#9aa0b3' : '#b9beff'}; --strip-ink: #0f1116; }
        ${flapCss}
        ${at('.tag', 60, 40, 960, 50, "font: 700 40px/1 'Archivo'; text-transform: none;")}
        ${row('home', home, 60)} ${row('away', away, 550)}`,
    };
  },
};
const flapCss = `
  .num, .digit { background: linear-gradient(#0f1116, #0f1116) 0 50% / 100% 8px no-repeat, var(--flap); border-radius: 14px; }
  .num, .digit { --inset: 46px; }
  .flaps { display: flex; flex-direction: column; gap: 6px; }
  .flap-row { display: flex; gap: 6px; flex: 1; min-height: 0; }
  .flap {
    flex: 1 1 0; max-width: 100px; height: 100%; border-radius: 8px; background: var(--flap);
    display: flex; align-items: center; justify-content: center; position: relative;
    font: 400 var(--letter, 64px)/1 'Rubik Mono One'; text-transform: uppercase;
  }
  .flap.gap { flex-grow: .45; background: transparent; }
  .flap:not(.gap)::after, .num::after { content: ''; position: absolute; left: 0; right: 0; top: calc(50% - 1px); height: 3px; background: #0f1116; }`;

export const THEMES = { ligapro, libertadores, sudamericana, copaecuador, supercopa, amistoso, otra };
