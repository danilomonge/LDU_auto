// The rendered poster image must agree with the scoreline, not with ESPN's
// laggy `winner` booleans. At full time ESPN briefly reports a completed match
// with real scores but both winner flags false; the poster used to print
// "EMPATE" and dim both scores for what was actually a decided game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderPostHtml, THEMES } from '../src/templates/post.js';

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
