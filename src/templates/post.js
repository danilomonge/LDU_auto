// Matchday posters (1080x1350): the next fixture and the final score. One giant
// number per poster — the day, then the score — set in the print tradition of
// each competition (see themes.js).

import { matchWinners, lduOutcome, toScore } from '../outcome.js';
import { crest, cleanName, esc, fit, foot, ink, page, strip } from './base.js';
import { THEMES } from './themes.js';

export { THEMES };

// Goalscorers, all of them: "Estrada 12' 45'", "(ag)" own goal, "(p)" penalty.
// The box shrinks the type instead of dropping names. ESPN already sends the
// minutes with their apostrophe.
function scorersHtml(scorers) {
  if (!scorers?.length) return '';
  const items = scorers
    .map((s) => `<em>${esc(s.name)}${s.og ? ' (ag)' : s.pen ? ' (p)' : ''} ${s.minutes.map(esc).join(' ')}</em>`)
    .join(' ');
  return fit('scor', items);
}

// Last-five form, oldest → newest: G solid, E outlined, P plain.
const FORM_LETTER = { W: 'G', D: 'E', L: 'P' };
function formHtml(form) {
  if (!form?.length) return '';
  return `<div class="form">${form.map((r) => `<i class="f-${r.toLowerCase()}"><b>${FORM_LETTER[r]}</b></i>`).join('')}</div>`;
}

// Departure-board names: one flap per letter. A long name breaks into two rows
// at the space that leaves them most even.
function flapsHtml(name) {
  const text = name.toUpperCase();
  let rows = [text];
  if (text.length > 14) {
    const breaks = [...text].flatMap((c, i) => (c === ' ' ? [[text.slice(0, i), text.slice(i + 1)]] : []));
    const longest = (pair) => Math.max(...pair.map((r) => r.length));
    if (breaks.length) rows = breaks.sort((a, b) => longest(a) - longest(b))[0];
  }
  const widest = Math.max(...rows.map((r) => r.length));
  const letter = Math.min(rows.length > 1 ? 44 : 74, Math.floor((816 / widest - 6) * 1.05));
  const flap = (c) => (c === ' ' ? '<span class="flap gap"></span>' : `<span class="flap">${esc(c)}</span>`);
  return `<div class="flaps" style="--letter:${letter}px">${rows
    .map((r) => `<div class="flap-row">${[...r].map(flap).join('')}</div>`)
    .join('')}</div>`;
}

const nameHtml = (theme, team) => {
  const name = cleanName(team.shortName);
  return theme.flaps ? flapsHtml(name) : fit('name', esc(name));
};

/**
 * Build the poster HTML.
 * @param {object} p
 * @param {'fixture'|'result'} p.postType
 * @param {object} p.match          normalized match
 * @param {string} p.homeLogo       data URI
 * @param {string} p.awayLogo       data URI
 * @param {string} p.dayLine        e.g. "DOM 12 · JULIO"
 * @param {string} p.timeLine       e.g. "17:00"; null when not confirmed
 * @param {object} [p.extras]       { scorers: {home,away}, form: {home,away} }
 */
export function renderPostHtml({ postType, match, homeLogo, awayLogo, dayLine, timeLine, extras }) {
  const theme = THEMES[match.competitionType] || THEMES.otra;
  const when = esc(dayLine).replace(/\s*·\s*/g, ' ');
  const venue = foot(
    match.venue || 'Estadio por confirmar',
    [match.city, match.country].filter(Boolean).join(', ')
  );
  const render = ({ css, art }, cls, content, kind) =>
    page({
      fonts: theme.fonts,
      css,
      cls: `t-${match.competitionType} ${cls}`,
      body: `${art}${fit('tag', esc(theme.tag))}${content}${strip(kind, when)}${venue}`,
    });

  if (postType !== 'result') {
    const look = theme.fixture();
    const day = String(dayLine).match(/\d+/)?.[0] ?? '';
    const lead =
      ink('num', day, { sx: theme.widen ?? 1.18, ax: 0 }) + fit('hour', esc(timeLine ?? 'Hora por confirmar'));
    const team = (side, logo) =>
      `<section class="team ${side}">${crest(match[side], logo)}${nameHtml(theme, match[side])}${formHtml(extras?.form?.[side])}</section>`;
    return render(
      look,
      'k-fixture',
      `${look.twin ? `<div class="seam-l">${lead}</div><div class="seam-r" aria-hidden="true">${lead}</div>` : lead}
       ${team('home', homeLogo)}${team('away', awayLogo)}`,
      'PRÓXIMO PARTIDO'
    );
  }

  // Outcome comes from the scoreline (see src/outcome.js), never straight from
  // ESPN's laggy winner flags, so the image can't print "EMPATE" on a game the
  // scoreline already decided.
  const { homeWon, awayWon, draw } = matchWinners(match);
  const hs = toScore(match.home.score);
  const as = toScore(match.away.score);
  // Size follows the score itself: a shootout win keeps both numbers equal.
  const level = hs === as;
  const side = (key, won) => ({
    size: level ? 'even' : won ? 'big' : 'small',
    ldu: (key === 'home') === Boolean(match.lduIsHome),
  });
  const home = side('home', homeWon);
  const away = side('away', awayWon);
  const mood = lduOutcome(match);

  const sideHtml = (key, info, won, logo) => `
    <section class="side ${key} ${info.size} ${info.ldu ? 'ldu' : 'rival'}">
      ${ink('digit', match[key].score ?? '-', { textCls: won ? 's won' : 's', sx: theme.widen ?? 1.2 })}
      ${crest(match[key], logo)}${nameHtml(theme, match[key])}${scorersHtml(extras?.scorers?.[key])}
    </section>`;
  const kind = match.penalties
    ? `PENALES ${esc(match.penalties.home)} - ${esc(match.penalties.away)}`
    : draw
      ? 'EMPATE'
      : 'RESULTADO FINAL';
  return render(
    theme.result({ mood, home, away }),
    `k-result m-${mood}`,
    sideHtml('home', home, homeWon, homeLogo) + sideHtml('away', away, awayWon, awayLogo),
    kind
  );
}
