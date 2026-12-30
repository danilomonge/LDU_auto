import test from 'node:test';
import assert from 'node:assert/strict';
import { extractScorers, extractForm, normalizeStandings, selectStandingsStage } from '../src/espn.js';
import { planStandingsPost, standingsFingerprint } from '../src/state.js';
import { selectRows, renderStandingsHtml } from '../src/templates/standings.js';
import { buildStandingsCaption } from '../src/captions.js';

const HOME = '4816';
const AWAY = '2686';

const goal = (teamId, name, clock, typeText = 'Goal') => ({
  type: { text: typeText },
  clock: { displayValue: clock },
  team: { id: teamId },
  participants: [{ athlete: { displayName: name } }],
});

test('extractScorers groups repeat scorers and keeps both sides apart', () => {
  const { home, away } = extractScorers(
    [
      goal(HOME, 'Michael Estrada', "12'"),
      goal(HOME, 'Michael Estrada', "45'+2'"),
      goal(AWAY, 'Janner Corozo', "70'"),
    ],
    HOME,
    AWAY
  );
  assert.deepEqual(home, [{ name: 'Estrada', minutes: ["12'", "45'+2'"], og: false, pen: false }]);
  assert.equal(away.length, 1);
  assert.equal(away[0].name, 'Corozo');
});

test('extractScorers keeps penalties separate from open-play goals', () => {
  const { home } = extractScorers(
    [
      goal(HOME, 'Michael Estrada', "12'"),
      goal(HOME, 'Michael Estrada', "55'", 'Penalty - Scored'),
    ],
    HOME,
    AWAY
  );
  assert.deepEqual(home, [
    { name: 'Estrada', minutes: ["12'"], og: false, pen: false },
    { name: 'Estrada', minutes: ["55'"], og: false, pen: true },
  ]);
});

test('extractScorers ignores non-scoring events, misses and shootouts', () => {
  const { home, away } = extractScorers(
    [
      { type: { text: 'Substitution' }, team: { id: HOME }, participants: [] },
      { type: { text: 'Yellow Card' }, team: { id: AWAY }, participants: [] },
      goal(HOME, 'A B', "88'", 'Penalty - Missed'),
      goal(HOME, 'A B', "120'", 'Penalty - Shootout'),
      goal(AWAY, 'C D', "90'", 'Penalty - Scored'),
    ],
    HOME,
    AWAY
  );
  assert.equal(home.length, 0);
  assert.deepEqual(away, [{ name: 'D', minutes: ["90'"], og: false, pen: true }]);
});

test('extractScorers flags own goals', () => {
  const { home } = extractScorers([goal(HOME, 'X Y', "15'", 'Own Goal')], HOME, AWAY);
  assert.equal(home[0].og, true);
});

test('extractForm reverses to oldest-first and drops junk', () => {
  const { home, away } = extractForm(
    [
      { team: { id: HOME }, events: [{ gameResult: 'W' }, { gameResult: 'L' }, { gameResult: 'D' }] },
      { team: { id: AWAY }, events: [{ gameResult: 'w' }, { gameResult: '?' }] },
      { team: { id: '999' }, events: [{ gameResult: 'W' }] },
    ],
    HOME,
    AWAY
  );
  assert.deepEqual(home, ['D', 'L', 'W']);
  assert.deepEqual(away, ['W']);
});

const entry = (rank, id, points = 30 - rank, played = 17) => ({
  rank,
  team: { id: String(id), name: `Team ${id}`, shortName: `T${id}`, abbrev: `T${id}`, logo: null },
  played, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, goalDiff: '+1',
  points,
});

const tableWithLduAt = (rank, size = 16) => ({
  seasonName: '2026 LigaPro',
  stageName: 'First Stage',
  entries: Array.from({ length: size }, (_, i) =>
    entry(i + 1, i + 1 === rank ? HOME : 100 + i)
  ),
});

test('selectRows: top 8 straight when LDU is inside it', () => {
  const rows = selectRows(tableWithLduAt(3).entries);
  assert.equal(rows.length, 8);
  assert.ok(rows.every((r) => !r.gap));
  assert.equal(rows[2].team.id, HOME);
});

test('selectRows: top 6 + gap + LDU neighborhood when LDU is lower', () => {
  const rows = selectRows(tableWithLduAt(12).entries);
  assert.equal(rows.length, 10); // 6 + gap + 3
  assert.equal(rows[6].gap, true);
  assert.deepEqual(rows.slice(7).map((r) => r.rank), [11, 12, 13]);
});

test('selectRows: LDU last — neighborhood clamps to table end', () => {
  const rows = selectRows(tableWithLduAt(16).entries);
  assert.deepEqual(rows.slice(7).map((r) => r.rank), [14, 15, 16]);
});

test('selectRows: no cut marker when no row is left out (9-team table)', () => {
  for (const rank of [9, 8]) {
    const rows = selectRows(tableWithLduAt(rank, 9).entries);
    assert.ok(rows.every((r) => !r.gap), `rank ${rank}`);
  }
  const rows = selectRows(tableWithLduAt(9, 9).entries);
  assert.deepEqual(rows.map((r) => r.rank), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test('selectRows: the cut marker appears only where ranks actually jump', () => {
  for (const size of [9, 10, 11, 16]) {
    for (let rank = 1; rank <= size; rank++) {
      const rows = selectRows(tableWithLduAt(rank, size).entries);
      const at = rows.findIndex((r) => r.gap);
      const ranks = rows.filter((r) => !r.gap).map((r) => r.rank);
      const jumps = ranks.slice(1).filter((r, i) => r !== ranks[i] + 1).length;
      assert.equal(at === -1 ? 0 : 1, jumps, `size ${size}, rank ${rank}`);
      if (at !== -1) assert.ok(rows[at + 1].rank > rows[at - 1].rank + 1, `size ${size}, rank ${rank}`);
      assert.ok(ranks.includes(rank), `size ${size}, rank ${rank}`);
    }
  }
});

// --- Standings normalization: stage selection + freshness ------------------

const rawStage = (name, rows) => ({
  name,
  standings: {
    seasonDisplayName: '2026 LigaPro Ecuador',
    entries: rows.map(([rank, id, points, played]) => ({
      team: {
        id: String(id), displayName: `Team ${id}`,
        shortDisplayName: `T${id}`, abbreviation: `T${id}`, logos: [],
      },
      stats: [
        { name: 'rank', value: rank },
        { name: 'points', value: points },
        { name: 'gamesPlayed', value: played },
        { name: 'wins', value: 0 }, { name: 'ties', value: 0 }, { name: 'losses', value: 0 },
        { name: 'pointsFor', value: 0 }, { name: 'pointsAgainst', value: 0 },
        { name: 'pointDifferential', displayValue: '+0' },
      ],
    })),
  },
});

test('normalizeStandings reads a single-stage LigaPro table', () => {
  const data = { children: [rawStage('First Stage', [[1, 17086, 49, 20], [6, HOME, 28, 20]])] };
  const s = normalizeStandings(data);
  assert.equal(s.stageName, 'First Stage');
  assert.equal(s.entries[0].team.id, '17086');
  assert.equal(s.entries.find((e) => e.team.id === HOME).played, 20);
});

test('normalizeStandings picks the stage that actually contains LDU', () => {
  // An unrelated group is listed first; the real LigaPro table (with LDU) is
  // second. Blindly taking the first stage would show the wrong table.
  const data = { children: [
    rawStage('Some Other Group', [[1, 900, 30, 12], [2, 901, 20, 12]]),
    rawStage('First Stage', [[1, 17086, 49, 20], [6, HOME, 28, 20]]),
  ] };
  const s = normalizeStandings(data);
  assert.equal(s.stageName, 'First Stage');
  assert.ok(s.entries.some((e) => e.team.id === HOME));
  assert.equal(selectStandingsStage(data.children).name, 'First Stage');
});

test('normalizeStandings returns null when no stage has entries', () => {
  assert.equal(normalizeStandings({ children: [] }), null);
  assert.equal(normalizeStandings({}), null);
  assert.equal(selectStandingsStage([]), null);
});

test('planStandingsPost defers while the ESPN table still lags the posted result', () => {
  const state = {};
  const table = tableWithLduAt(6);
  table.entries.forEach((e) => { e.played = 19; }); // table not yet caught up
  // We have seen 20 completed LigaPro matches, table only shows 19 → stale.
  assert.equal(planStandingsPost(table, state, true, 20), false);
  assert.equal(state.standings, undefined, 'must not record a deferred (stale) table');
  // Table catches up to the 20th match → now it may post.
  table.entries.forEach((e) => { e.played = 20; });
  assert.equal(planStandingsPost(table, state, true, 20), true);
});

// In production the run that posts the result is the only one that calls
// with resultJustPosted=true — a deferral must be remembered in state, or the
// "tabla tras la fecha" is silently lost whenever ESPN's table lags.
test('a deferred table stays owed and posts on a later run without a new result', () => {
  const t0 = new Date('2026-11-09T00:00Z');
  const t1 = new Date('2026-11-09T00:30Z');
  const state = {};
  const table = tableWithLduAt(6);
  table.entries.forEach((e) => { e.played = 19; });
  assert.equal(planStandingsPost(table, state, true, 20, t0), false);
  assert.equal(state.standingsOwedSince, t0.toISOString());
  // Still lagging on the next run: still owed, state untouched.
  assert.equal(planStandingsPost(table, state, false, 20, t1), false);
  assert.equal(state.standingsOwedSince, t0.toISOString());
  // ESPN catches up: the owed table goes out and the debt is cleared.
  table.entries.forEach((e) => { e.played = 20; });
  assert.equal(planStandingsPost(table, state, false, 20, t1), true);
  assert.equal(state.standingsOwedSince, undefined);
  assert.equal(state.standings.fingerprint, standingsFingerprint(table));
});

test('an unavailable table (ESPN down) is owed too', () => {
  const now = new Date('2026-11-09T00:00Z');
  const state = {};
  assert.equal(planStandingsPost(null, state, true, 20, now), false);
  assert.equal(state.standingsOwedSince, now.toISOString());
  assert.equal(planStandingsPost(tableWithLduAt(4), state, false, null, now), true);
});

test('an owed table expires instead of posting days late', () => {
  const state = { standingsOwedSince: '2026-11-01T00:00:00.000Z' };
  assert.equal(planStandingsPost(tableWithLduAt(4), state, false, null, new Date('2026-11-05T00:00Z')), false);
  assert.equal(state.standingsOwedSince, undefined);
  assert.equal(state.standings, undefined);
});

test('planStandingsPost posts once per table state, only after a result', () => {
  const standings = tableWithLduAt(3);
  const state = {};
  assert.equal(planStandingsPost(standings, state, false), false);
  assert.equal(planStandingsPost(null, state, true), false);
  assert.equal(planStandingsPost(standings, state, true), true);
  // Same table again (re-run, rescheduled result) → no duplicate.
  assert.equal(planStandingsPost(standings, state, true), false);
  // Table moved → posts again.
  const moved = tableWithLduAt(3);
  moved.entries[0].points += 3;
  moved.entries[0].played += 1;
  assert.notEqual(standingsFingerprint(moved), standingsFingerprint(standings));
  assert.equal(planStandingsPost(moved, state, true), true);
});

test('buildStandingsCaption states LDU position, points and the leader', () => {
  const caption = buildStandingsCaption(tableWithLduAt(3));
  assert.match(caption, /fecha 17/);
  assert.match(caption, /LDU: 3\.º con 27 puntos/);
  assert.match(caption, /Líder: T100/);
  assert.match(caption, /#TablaDePosiciones/);
  // Deterministic: same table → byte-identical caption.
  assert.equal(caption, buildStandingsCaption(tableWithLduAt(3)));
});

test('buildStandingsCaption omits the leader line when LDU leads', () => {
  const caption = buildStandingsCaption(tableWithLduAt(1));
  assert.match(caption, /LDU: 1\.º/);
  assert.doesNotMatch(caption, /Líder:/);
});

// --- Standings poster --------------------------------------------------------

const px = (html, selector) => Number(html.match(new RegExp(`\\${selector} \\{\\s*height: (\\d+)px`))?.[1]);
const standingsPoster = (standings) => renderStandingsHtml({ standings, logos: {}, dayLine: 'LUN 7 · JULIO' });

test('standings poster: the rows fill the space above the strip exactly, wherever LDU sits', () => {
  // 1104 strip top - 170 rows top - 14 margin, minus the dotted gap row when the table is cut.
  for (const [rank, size] of [[1, 16], [3, 16], [8, 16], [9, 16], [12, 16], [16, 16], [9, 9], [10, 10]]) {
    const table = tableWithLduAt(rank, size);
    const rows = selectRows(table.entries);
    const html = standingsPoster(table);
    const plain = rows.filter((r) => !r.gap && r.team.id !== HOME).length;
    const free = 920 - (rows.some((r) => r.gap) ? 34 : 0);
    const row = px(html, '.row');
    const ldu = px(html, '.row-ldu');
    assert.ok(row > 0 && row <= 118, `rank ${rank}: row ${row}`);
    assert.ok(ldu >= 246, `rank ${rank}: LDU row ${ldu}`);
    assert.equal(ldu + row * plain, free, `rank ${rank}`);
    assert.equal(html.includes('class="gap-row"'), rows.some((r) => r.gap), `rank ${rank} of ${size}`);
    assert.equal(html.match(/class="row row-ldu"/g)?.length, 1, `rank ${rank}`);
    assert.match(html, new RegExp(`<text class="s">${rank}</text>`), `rank ${rank}`);
  }
});

test('standings poster: round and stage come from the table', () => {
  const html = standingsPoster(tableWithLduAt(4));
  assert.match(html, /<span>FECHA 17<\/span>/);
  assert.match(html, /<span>Primera etapa<\/span>/);
  assert.match(html, /<span>LUN 7 JULIO<\/span>/);
});

test('standings poster still renders when LDU is missing from the table', () => {
  const table = tableWithLduAt(99);
  const html = standingsPoster(table).replace(/base64,[A-Za-z0-9+/=]+/g, '');
  assert.doesNotMatch(html, /undefined|NaN|Infinity/);
  assert.doesNotMatch(html, /class="row row-ldu"/);
  assert.equal(html.match(/class="row "/g)?.length, 8);
  assert.match(html, /<span>FECHA 17<\/span>/);
});
