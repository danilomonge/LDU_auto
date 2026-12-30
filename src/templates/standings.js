// "Tabla de posiciones" poster (1080x1350), third of the matchday series and
// set in the LigaPro letterpress. The number of this poster is LDU's place: its
// row opens up to three times the height of the others and runs off both edges.

import { at, cleanName, crest, esc, fit, foot, ink, page, strip, STRIP_TOP } from './base.js';
import { TEAM_ID } from '../config.js';

const STAGE_NAMES = [
  [/first/i, 'Primera etapa'],
  [/second/i, 'Segunda etapa'],
];

// ESPN also names stages "Group 1" and the like, which mean nothing to a fan.
function stageLabel(name) {
  for (const [re, label] of STAGE_NAMES) if (re.test(name || '')) return label;
  return '';
}

/**
 * Pick which rows to show: the top 8 when LDU is among them, otherwise the
 * top 6 plus LDU with its immediate neighbors (a `gap: true` marker row is
 * inserted only where rows are actually left out: in a 9-team table the two
 * blocks touch and all nine rows show without it).
 */
export function selectRows(entries, teamId = TEAM_ID) {
  const idx = entries.findIndex((e) => e.team.id === teamId);
  if (idx < 8) return entries.slice(0, 8);
  const top = entries.slice(0, 6);
  const from = Math.min(Math.max(idx - 1, 6), entries.length - 3);
  const tail = entries.slice(from, from + 3);
  return from > top.length ? [...top, { gap: true }, ...tail] : [...top, ...tail];
}

const HEAD_TOP = 122;
const ROWS_TOP = 170;
const MIN_LDU_HEIGHT = 246;
const GAP_HEIGHT = 34;

function rowHtml(entry, logoUri) {
  if (entry.gap) return '<div class="gap-row"></div>';
  const isLdu = entry.team.id === TEAM_ID;
  const cells = `
      ${isLdu ? ink('pos', entry.rank, { ax: 0, sx: 1.1 }) : `<div class="pos">${esc(entry.rank)}</div>`}
      ${crest(entry.team, logoUri)}
      ${fit('club', esc(cleanName(entry.team.shortName)))}
      <div class="num">${esc(entry.played)}</div>
      <div class="num">${esc(entry.goalDiff)}</div>
      <div class="pts">${esc(entry.points)}</div>`;
  return `<div class="row ${isLdu ? 'row-ldu' : ''}">${cells}</div>`;
}

/**
 * Build the standings poster HTML.
 * @param {object} p
 * @param {object} p.standings   normalized standings (fetchStandings)
 * @param {object} p.logos       map team id → logo data URI
 * @param {string} p.dayLine     e.g. "LUN 7 · JULIO"
 */
export function renderStandingsHtml({ standings, logos, dayLine }) {
  const rows = selectRows(standings.entries);
  const ldu = standings.entries.find((e) => e.team.id === TEAM_ID);
  const round = ldu?.played ?? Math.max(...standings.entries.map((e) => e.played));

  // LDU's row takes at least MIN_LDU_HEIGHT, and the slack of a short table.
  const plain = rows.filter((r) => !r.gap && r.team.id !== TEAM_ID).length;
  const free = STRIP_TOP - ROWS_TOP - 14 - (rows.some((r) => r.gap) ? GAP_HEIGHT : 0);
  const rowHeight = Math.min(118, Math.floor((free - (ldu ? MIN_LDU_HEIGHT : 0)) / plain));
  const lduHeight = free - rowHeight * plain;

  const css = `
    .poster { background: #c9182b; color: #fff; --strip: #1b3f9e; --strip-ink: #fff; }
    ${at('.title', 60, 40, 560, 72, "font: 400 76px/1 'League Gothic'; text-transform: uppercase;")}
    ${at('.table', 0, HEAD_TOP, 1080, STRIP_TOP - HEAD_TOP)}
    .thead, .row {
      display: grid; align-items: center; column-gap: 14px; padding: 0 60px;
      grid-template-columns: 62px 70px 1fr 88px 104px 118px;
    }
    .thead { height: ${ROWS_TOP - HEAD_TOP}px; font-weight: 800; font-size: 30px; }
    .thead div { text-align: right; } .thead .wide { grid-column: 1 / 4; }
    .row { height: ${rowHeight}px; font: 400 ${Math.min(66, rowHeight - 14)}px/1 'League Gothic'; }
    .row:not(.row-ldu) { box-shadow: inset 0 -2px 0 rgba(255, 255, 255, 0.34); }
    .gap-row { height: ${GAP_HEIGHT}px; background: radial-gradient(circle, #fff 5px, transparent 5.5px) 0 50% / 26px 26px repeat-x; width: 78px; margin-left: 52px; }
    .crest { width: 58px; height: 58px; }
    .row .crest img { filter: drop-shadow(1.5px 0 0 #fff) drop-shadow(-1.5px 0 0 #fff) drop-shadow(0 1.5px 0 #fff) drop-shadow(0 -1.5px 0 #fff); }
    .row .crest-fallback { width: 58px; font: 900 22px/1 'Archivo'; border-width: 2px; outline: 0; }
    .club { height: 100%; text-transform: uppercase; font-size: inherit; }
    .num { text-align: right; } .pts { text-align: right; }
    .row-ldu {
      height: ${lduHeight}px; background: #fbfaf6; color: #1b3f9e;
      grid-template-rows: 100%; grid-template-columns: 196px 150px 1fr 88px 104px 118px;
      box-shadow: none; overflow: hidden;
    }
    .row-ldu .pos { width: 196px; height: ${lduHeight + 22}px; }
    .row-ldu .crest { width: 150px; height: 150px; }
    .row-ldu .crest-fallback { width: 130px; font-size: 44px; }
    .row-ldu .club { font-size: 130px; }
    .row-ldu .num { font-size: 62px; }
    .row-ldu .pts { font-size: 130px; color: #c9182b; }`;

  const body = `
    <svg class="art" viewBox="0 0 1080 1350" xmlns="http://www.w3.org/2000/svg"><polygon points="560,0 1300,0 930,690" fill="#b01022"/></svg>
    ${fit('title', 'Tabla de posiciones')}
    <div class="table">
      <div class="thead"><div class="wide"></div><div>PJ</div><div>DG</div><div>PTS</div></div>
      ${rows.map((r) => rowHtml(r, r.gap ? null : logos[r.team.id])).join('')}
    </div>
    ${strip(`FECHA ${esc(round)}`, esc(dayLine).replace(/\s*·\s*/g, ' '))}
    ${foot('LigaPro Ecuador', stageLabel(standings.stageName))}`;

  return page({ fonts: ['League Gothic'], css, body, cls: 't-ligapro k-standings' });
}
