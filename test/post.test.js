// The rendered poster image must agree with the scoreline, not with ESPN's
// laggy `winner` booleans. At full time ESPN briefly reports a completed match
// with real scores but both winner flags false; the poster used to print
// "EMPATE" and dim both scores for what was actually a decided game.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { renderPostHtml, THEMES } from '../src/templates/post.js';
import { BASE_CSS, crest, posterReady, preparePoster, settleCrests } from '../src/templates/base.js';

function poster({ hs, as, hWin = false, aWin = false, penalties, lduIsHome = true }) {
  return renderPostHtml({
    postType: 'result',
    match: {
      competitionType: 'ligapro',
      home: { shortName: 'LDU', abbrev: 'LDU', score: hs, winner: hWin },
      away: { shortName: 'Leones', abbrev: 'LEO', score: as, winner: aWin },
      lduIsHome, venue: 'Estadio Rodrigo Paz Delgado', city: 'Quito', country: 'Ecuador',
      penalties,
    },
    homeLogo: null, awayLogo: null, dayLine: 'SÁB 18 · JULIO', timeLine: null,
  });
}

test('poster never shows EMPATE for a decided game when winner flags lag', () => {
  // Leones incident: LDU 0-1, both winner flags still false.
  const html = poster({ hs: '0', as: '1' });
  assert.doesNotMatch(html, />\s*EMPATE\s*</);
  assert.match(html, /RESULTADO FINAL/);
  // The scoring side's number carries the "won" highlight class.
  assert.match(html, /class="s won">1</);
  assert.doesNotMatch(html, /class="s won">0</);
});

test('poster still shows EMPATE for a genuine draw', () => {
  const html = poster({ hs: '1', as: '1' });
  assert.match(html, />\s*EMPATE\s*</);
});

test('poster shows the penalties tag, not EMPATE, for a shootout', () => {
  const html = poster({ hs: '1', as: '1', penalties: { home: 4, away: 2 } });
  assert.doesNotMatch(html, />\s*EMPATE\s*</);
  assert.match(html, /PENALES 4 - 2/);
});

// --- The poster series -----------------------------------------------------

const TYPES = Object.keys(THEMES);
const match = (over = {}) => ({
  competitionType: 'ligapro',
  home: { shortName: 'LDU', abbrev: 'LDU', score: '5' },
  away: { shortName: 'Universidad Católica (Quito)', abbrev: 'UCA', score: '4' },
  lduIsHome: true, venue: 'Estadio Rodrigo Paz Delgado', city: 'Quito', country: 'Ecuador',
  ...over,
});
const render = (postType, over, extras) =>
  renderPostHtml({ postType, match: match(over), homeLogo: null, awayLogo: null, dayLine: 'SÁB 5 · DICIEMBRE', timeLine: null, extras });

test('every competition has its own typeface', () => {
  const faces = TYPES.map((t) => THEMES[t].fonts[0]);
  assert.equal(new Set(faces).size, TYPES.length);
});

test('no goalscorer is ever dropped, in any competition', () => {
  const names = ['Uno', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete'];
  const home = names.map((name) => ({ name, minutes: ["9'"], og: false, pen: false }));
  for (const competitionType of TYPES) {
    const html = render('result', { competitionType }, { scorers: { home, away: [] } });
    for (const n of names) assert.match(html, new RegExp(`<em>${n} 9'</em>`), `${competitionType}: ${n}`);
  }
});

test('the temper of the result is always LDU\'s', () => {
  const result = (hs, as, lduIsHome) =>
    render('result', { lduIsHome, home: { shortName: 'A', score: hs }, away: { shortName: 'B', score: as } });
  assert.match(result('2', '0', true), /m-win/);
  assert.match(result('2', '0', false), /m-loss/);
  assert.match(result('1', '1', false), /m-draw/);
});

test('a shootout keeps both numbers the same size', () => {
  const html = render('result', {
    home: { shortName: 'LDU', score: '1' }, away: { shortName: 'B', score: '1' }, penalties: { home: 4, away: 2 },
  });
  assert.match(html, /side home even ldu/);
  assert.match(html, /side away even rival/);
  assert.match(html, /m-win/);
});

test('fixture shows the day as the number, the pending hour and the crest fallback', () => {
  for (const competitionType of TYPES) {
    const html = render('fixture', { competitionType });
    assert.match(html, /<text class="s">5<\/text>/);
    assert.match(html, /Hora por confirmar/);
    assert.match(html, /crest-fallback" data-fit><span>UCA</);
  }
});

test('the bundled fonts are the only source of type', () => {
  for (const competitionType of TYPES) {
    assert.doesNotMatch(render('fixture', { competitionType }), /https?:\/\/(?!www\.w3\.org)/);
  }
});

// Markup outside the inlined fonts, so a base64 run can't fake a match.
const markup = (html) => html.replace(/base64,[A-Za-z0-9+/=]+/g, 'base64,…');

test('every competition renders a complete result poster for every LDU outcome, home or away', () => {
  const scores = { win: ['3', '1'], draw: ['2', '2'], loss: ['0', '1'] };
  for (const competitionType of TYPES) {
    for (const lduIsHome of [true, false]) {
      for (const [mood, [ldu, rival]] of Object.entries(scores)) {
        const [hs, as] = lduIsHome ? [ldu, rival] : [rival, ldu];
        const html = markup(render('result', { competitionType, lduIsHome, home: { shortName: 'LDU', abbrev: 'LDU', score: hs }, away: { shortName: 'Rival', abbrev: 'RIV', score: as } }));
        const where = `${competitionType} ${mood} ${lduIsHome ? 'home' : 'away'}`;
        assert.doesNotMatch(html, /undefined|NaN|Infinity|\[object/, where);
        assert.match(html, new RegExp(`k-result m-${mood}`), where);
        assert.ok(html.includes(`<span>${THEMES[competitionType].tag}</span>`), where);
        for (const s of new Set([hs, as])) assert.match(html, new RegExp(`<text class="s( won)?">${s}</text>`), where);
      }
    }
  }
});

test('every competition renders a complete fixture poster, with and without crests', () => {
  const logo = 'data:image/png;base64,iVBORw0KGgo=';
  for (const competitionType of TYPES) {
    const html = renderPostHtml({
      postType: 'fixture', match: match({ competitionType }), homeLogo: logo, awayLogo: null,
      dayLine: 'DOM 12 · JULIO', timeLine: '17:00', extras: { form: { home: ['W', 'D', 'L'], away: [] } },
    });
    assert.doesNotMatch(markup(html), /undefined|NaN|Infinity|\[object/, competitionType);
    assert.ok(html.includes(`<img src="${logo}"`), competitionType);
    assert.match(html, /<text class="s">12<\/text>/, competitionType);
    assert.match(html, /<span>17:00<\/span>/, competitionType);
    assert.match(html, /<i class="f-w"><b>G<\/b><\/i><i class="f-d"><b>E<\/b><\/i><i class="f-l"><b>P<\/b><\/i>/, competitionType);
  }
});

test('an unknown competition falls back to the generic poster', () => {
  const html = render('fixture', { competitionType: 'nueva-copa' });
  assert.ok(html.includes(`<span>${THEMES.otra.tag}</span>`));
  assert.match(html, /class="flaps"/);
});

test('a score that is not in yet shows a dash, not an empty number', () => {
  const html = render('result', { home: { shortName: 'LDU', score: null }, away: { shortName: 'B', score: undefined } });
  assert.equal(html.match(/<text class="s">-<\/text>/g)?.length, 2);
});

test('names from the feed are escaped on the poster', () => {
  const html = render('fixture', { away: { shortName: 'A&B <i>', abbrev: 'A<B' } });
  assert.ok(html.includes('A&amp;B &lt;i&gt;'));
  assert.ok(!html.includes('<i>'));
});

test('departure-board names: a long name breaks at its most even space', () => {
  const html = render('fixture', { competitionType: 'otra', away: { shortName: 'Independiente del Valle', abbrev: 'IDV' } });
  const rows = [...html.matchAll(/<div class="flap-row">(.*?)<\/div>/g)].map((m) =>
    [...m[1].matchAll(/<span class="flap(?: gap)?">([^<]*)<\/span>/g)].map((f) => f[1] || ' ').join('')
  );
  assert.ok(rows.includes('INDEPENDIENTE'));
  assert.ok(rows.includes('DEL VALLE'));
});

// A crest that arrives but cannot be drawn must not leave a hole: the initials
// disc goes in under every image and settleCrests() uncovers it.
test('a crest image always carries the initials disc underneath it', () => {
  const html = crest({ abbrev: 'UCA', shortName: 'U. Católica' }, 'data:image/png;base64,AAAA');
  assert.equal(
    html,
    '<div class="crest"><img src="data:image/png;base64,AAAA" alt=""/><div class="crest-fallback" data-fit><span>UCA</span></div></div>'
  );
  assert.match(BASE_CSS, /\.crest img \+ \.crest-fallback \{ display: none; \}/);
});

test('the crest disc uses the short name when the feed has no initials', () => {
  assert.match(crest({ abbrev: '', shortName: 'Libertad (Ecuador)' }, null), /<span>Libertad<\/span>/);
  assert.match(crest({}, null), /<span>\?<\/span>/);
});

test('settleCrests drops only the crest images the browser cannot decode', async () => {
  const img = (ok) => ({
    removed: false,
    decode: () => (ok ? Promise.resolve() : Promise.reject(new Error('EncodingError'))),
    remove() { this.removed = true; },
  });
  const imgs = [img(true), img(false), img(true), img(false)];
  const doc = { querySelectorAll: (sel) => (sel === '.crest img' ? imgs : []) };
  await settleCrests(doc);
  assert.deepEqual(imgs.map((i) => i.removed), [false, true, false, true]);
});

test('the poster page exposes settleCrests to the renderer', () => {
  assert.match(render('fixture', {}), /window\.settleCrests = async function settleCrests/);
});

// posterReady() replaces the renderer's fixed 150 ms pause before the
// screenshot: it waits for fonts, crests and a painted frame, within a cap.
function fakeWindow({ fonts = 'loaded', imgs = [] } = {}) {
  return {
    document: {
      fonts: { ready: Promise.resolve(), status: fonts },
      querySelectorAll: (sel) => (sel === '.crest img' ? imgs : []),
    },
    requestAnimationFrame: (fn) => setTimeout(fn, 0),
    setTimeout,
    clearTimeout,
  };
}
const fakeImg = (decode, naturalWidth = 500) => ({ decode, complete: true, naturalWidth });

test('posterReady resolves true once fonts and crests are settled', async () => {
  const imgs = [fakeImg(() => Promise.resolve()), fakeImg(() => new Promise((r) => setTimeout(r, 20)))];
  assert.equal(await posterReady(1000, fakeWindow({ imgs })), true);
});

test('posterReady gives up at the cap instead of hanging on a crest that never decodes', async () => {
  const imgs = [fakeImg(() => new Promise(() => {}))];
  const start = Date.now();
  assert.equal(await posterReady(50, fakeWindow({ imgs })), false);
  assert.ok(Date.now() - start < 1000);
});

test('posterReady reports false for a crest that fails or a face that did not load', async () => {
  assert.equal(await posterReady(1000, fakeWindow({ imgs: [fakeImg(() => Promise.reject(new Error('EncodingError')))] })), false);
  assert.equal(await posterReady(1000, fakeWindow({ fonts: 'loading' })), false);
});

test('the poster page exposes posterReady to the renderer', () => {
  assert.match(render('fixture', {}), /window\.posterReady = async function posterReady/);
});

// preparePoster() gives the renderer's preparation (fonts, crest checks, type
// fitting) its own cap, so a face or crest that never settles cannot hang it.
function prepWindow({ load = () => Promise.resolve(), settle = async () => {}, clean = async () => {} } = {}) {
  const calls = [];
  const fonts = Object.assign([{ load }, { load }], { ready: Promise.resolve() });
  const win = {
    document: { fonts },
    settleCrests: async (doc) => { calls.push('settle'); assert.equal(doc, win.document); await settle(); },
    fitPoster: () => { calls.push('fit'); },
    cleanCrests: async () => { calls.push('clean'); await clean(); },
    setTimeout,
    clearTimeout,
  };
  return { win, calls };
}
const tick = (ms) => new Promise((r) => setTimeout(r, ms));

test('preparePoster runs fonts, crest check, fitting and cleanup in order, then resolves true', async () => {
  const { win, calls } = prepWindow();
  assert.equal(await preparePoster(1000, win), true);
  assert.deepEqual(calls, ['settle', 'fit', 'clean']);
});

test('preparePoster gives up at the cap on a face that never loads, and still fits the type once', async () => {
  const { win, calls } = prepWindow({ load: () => new Promise(() => {}) });
  const start = Date.now();
  assert.equal(await preparePoster(50, win), false);
  assert.ok(Date.now() - start < 1000);
  assert.deepEqual(calls, ['fit']);
});

test('preparePoster skips the steps still pending once it has given up', async () => {
  let release;
  const { win, calls } = prepWindow({ settle: () => new Promise((r) => { release = r; }) });
  assert.equal(await preparePoster(50, win), false);
  release();
  await tick(20);
  // The late crest check finishing must not refit the poster or touch the
  // crests while the screenshot is being taken.
  assert.deepEqual(calls, ['settle', 'fit']);
});

test('preparePoster does not fit the type twice when the crest cleanup is the step that hangs', async () => {
  const { win, calls } = prepWindow({ clean: () => new Promise(() => {}) });
  assert.equal(await preparePoster(50, win), false);
  assert.deepEqual(calls, ['settle', 'fit', 'clean']);
});

test('preparePoster still reports a face that fails to load as an error', async () => {
  const { win } = prepWindow({ load: () => Promise.reject(new Error('bad font')) });
  await assert.rejects(preparePoster(1000, win), /bad font/);
});

test('the poster page exposes preparePoster and the renderer calls it with its cap', () => {
  assert.match(render('fixture', {}), /window\.preparePoster = async function preparePoster/);
  const renderer = fs.readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  assert.match(renderer, /window\.preparePoster\?\.\(cap\)[^\n]*PREPARE_TIMEOUT_MS/);
});
