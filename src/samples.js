// Fabricated matches for design previews: one fixture and a win, a draw and a
// defeat for every competition type, using real ESPN logos, plus the ugly cases
// (long names, long stadiums, goal feasts, shootouts, missing crests and a
// sixteen-team table).

const LOGO = (id) => `https://a.espncdn.com/i/teamlogos/soccer/500/${id}.png`;
const LOGO_DARK = (id) => `https://a.espncdn.com/i/teamlogos/soccer/500-dark/${id}.png`;

const team = (id, name, shortName, abbrev) => ({
  id, name, shortName, abbrev,
  logo: LOGO(id), logoDark: LOGO_DARK(id),
  winner: false, score: null,
});

const LDU = () => team('4816', 'Liga de Quito', 'LDU', 'LDU');
const RIVALS = {
  ligapro: () => team('2686', 'Barcelona SC', 'Barcelona SC', 'BAR'),
  libertadores: () => team('16', 'River Plate', 'River Plate', 'RIV'),
  sudamericana: () => team('874', 'Corinthians', 'Corinthians', 'COR'),
  copaecuador: () => team('2668', 'Emelec', 'Emelec', 'EME'),
  supercopa: () => team('17086', 'Independiente del Valle', 'Ind. del Valle', 'IDV'),
  amistoso: () => team('20232', 'Inter Miami CF', 'Inter Miami', 'MIA'),
  otra: () => team('819', 'Flamengo', 'Flamengo', 'FLA'),
};

const VENUES = {
  ligapro: { venue: 'Estadio Rodrigo Paz Delgado', city: 'Quito', country: 'Ecuador' },
  libertadores: { venue: 'Estadio Monumental de Núñez', city: 'Buenos Aires', country: 'Argentina' },
  sudamericana: { venue: 'Estadio Rodrigo Paz Delgado', city: 'Quito', country: 'Ecuador' },
  copaecuador: { venue: 'Estadio George Capwell', city: 'Guayaquil', country: 'Ecuador' },
  supercopa: { venue: 'Estadio Olímpico Atahualpa', city: 'Quito', country: 'Ecuador' },
  amistoso: { venue: 'Chase Stadium', city: 'Fort Lauderdale', country: 'Estados Unidos' },
  otra: { venue: 'Estadio Maracaná', city: 'Río de Janeiro', country: 'Brasil' },
};

// Fabricated extras so samples preview the scorers strip (results) and the
// last-five form pills (fixtures). The 'otra' samples get none, to preview
// the plain layout too.
const sampleForm = (lduHome) => ({
  scorers: null,
  form: {
    home: lduHome ? ['W', 'W', 'D', 'W', 'W'] : ['L', 'D', 'W', 'L', 'D'],
    away: lduHome ? ['L', 'D', 'W', 'L', 'D'] : ['W', 'W', 'D', 'W', 'W'],
  },
});
const sampleScorers = (lduHome, outcome) => {
  const ldu =
    outcome === 'win'
      ? [{ name: 'Estrada', minutes: ["23'"], og: false, pen: false },
         { name: 'Villamil', minutes: ["58'", "90'+2'"], og: false, pen: false }]
      : [{ name: 'Medina', minutes: ["71'"], og: false, pen: true }];
  const rival = outcome === 'win' ? [] : outcome === 'draw'
    ? [{ name: 'Viera', minutes: ["20'"], og: false, pen: false }]
    : [{ name: 'Cano', minutes: ["12'", "44'"], og: false, pen: false },
       { name: 'Rojas', minutes: ["79'"], og: true, pen: false }];
  return {
    scorers: { home: lduHome ? ldu : rival, away: lduHome ? rival : ldu },
    form: null,
  };
};

export function buildSampleMatches() {
  const out = [];
  let day = 10;
  for (const [type, rivalFn] of Object.entries(RIVALS)) {
    const { venue, city, country } = VENUES[type];
    const lduHome = ['ligapro', 'sudamericana', 'supercopa', 'copaecuador'].includes(type);

    // Fixture sample
    {
      const home = lduHome ? LDU() : rivalFn();
      const away = lduHome ? rivalFn() : LDU();
      out.push({
        type: 'fixture',
        extras: type === 'otra' ? null : sampleForm(lduHome),
        match: {
          id: `sample-${type}-fix`,
          date: `2026-08-${String(day).padStart(2, '0')}T00:30Z`, // 19:30 Ecuador
          competitionType: type,
          state: 'pre', completed: false,
          venue, city, country, home, away, lduIsHome: lduHome,
        },
      });
    }
    // Result samples: every outcome changes the temper of the poster.
    for (const outcome of ['win', 'draw', 'loss']) {
      const home = lduHome ? LDU() : rivalFn();
      const away = lduHome ? rivalFn() : LDU();
      const ldu = lduHome ? home : away;
      const rival = lduHome ? away : home;
      if (outcome === 'win') { ldu.score = '3'; ldu.winner = true; rival.score = '0'; }
      else if (outcome === 'draw') { ldu.score = '1'; rival.score = '1'; }
      else { ldu.score = '1'; rival.score = '3'; rival.winner = true; }
      out.push({
        type: 'result',
        extras: type === 'otra' ? null : sampleScorers(lduHome, outcome),
        match: {
          id: `sample-${type}-${outcome}`,
          date: `2026-08-${String(day).padStart(2, '0')}T00:30Z`,
          competitionType: type,
          state: 'post', completed: true,
          venue, city, country, home, away, lduIsHome: lduHome,
        },
      });
    }
    day += 1;
  }

  // Edge cases: unconfirmed kickoff time + unknown venue, and long names.
  out.push({
    type: 'fixture',
    match: {
      id: 'sample-edge-tbd',
      date: '2026-08-20T00:00Z',
      timeValid: false,
      competitionType: 'ligapro',
      state: 'pre', completed: false,
      venue: null, city: null, country: null,
      home: team('9283', 'Universidad Católica (Quito)', 'Universidad Católica (Quito)', 'UCA'),
      away: LDU(),
      lduIsHome: false,
    },
  });
  out.push({
    type: 'result',
    match: {
      id: 'sample-edge-long',
      date: '2026-08-21T00:30Z',
      competitionType: 'libertadores',
      state: 'post', completed: true,
      venue: 'Estadio Banco del Austro Alejandro Serrano Aguilar', city: 'Cuenca', country: 'Ecuador',
      home: { ...team('17086', 'Independiente del Valle', 'Independiente del Valle', 'IDV'), score: '2', winner: false },
      away: { ...LDU(), score: '2', winner: false },
      lduIsHome: false,
    },
  });

  // The worst realistic case, in every competition: two long names without a
  // crest on file, a long stadium and nine goals. Then the same as a shootout.
  const goals = (names) => names.map(([name, ...minutes]) => ({ name, minutes, og: false, pen: false }));
  Object.keys(RIVALS).forEach((type, i) => {
    const lduHome = i % 2 === 0;
    const rival = {
      ...team(null, 'Universidad Católica del Ecuador', 'Universidad Católica del Ecuador', 'UCE'),
      logo: null, logoDark: null,
    };
    const venue = { venue: 'Estadio Banco del Austro Alejandro Serrano Aguilar', city: 'Santo Domingo de los Tsáchilas', country: 'Ecuador' };
    const lduGoals = goals([['Estrada', "4'", "45'+2'", "87'"], ['Villamil', "58'"], ['González Suárez', "90'+7'"]]);
    const rivalGoals = [
      ...goals([['Rodríguez Santander', "12'"], ['Cano', "33'", "61'"]]),
      { name: 'Etchebarne', minutes: ["76'"], og: true, pen: false },
    ];
    const sides = (l, r) => (lduHome ? { home: l, away: r } : { home: r, away: l });
    const base = { competitionType: type, ...venue, lduIsHome: lduHome };
    out.push({
      type: 'fixture',
      extras: sampleForm(lduHome),
      match: { ...base, id: `sample-ugly-${type}`, date: '2026-09-04T00:00Z', timeValid: false, state: 'pre', completed: false, ...sides(LDU(), rival) },
    });
    out.push({
      type: 'result',
      extras: { scorers: sides(lduGoals, rivalGoals), form: null },
      match: { ...base, id: `sample-ugly-${type}`, date: '2026-09-24T00:30Z', state: 'post', completed: true, ...sides({ ...LDU(), score: '5' }, { ...rival, score: '4' }) },
    });
    out.push({
      type: 'result',
      extras: { scorers: sides(lduGoals.slice(0, 1), rivalGoals.slice(0, 2)), form: null },
      match: {
        ...base, id: `sample-penales-${type}`, date: '2026-09-25T00:30Z', state: 'post', completed: true,
        penalties: sides(5, 4), ...sides({ ...LDU(), score: '3' }, { ...rival, score: '3' }),
      },
    });
  });
  return out;
}

// Fabricated sixteen-team tables: LDU high up and LDU near the bottom.
const CLUBS = [
  'Ind. del Valle', 'Macará', 'Aucas', 'U. Católica', 'Barcelona', 'Emelec', 'Orense', 'Delfín',
  'Mushuc Runa', 'Libertad', 'Técnico Universitario', 'Guayaquil City', 'Manta F.C.', 'Dep. Cuenca', 'Leones del Norte',
];
export function buildSampleStandings(lduRank) {
  const names = [...CLUBS];
  names.splice(lduRank - 1, 0, 'LDU');
  return {
    seasonName: 'LigaPro',
    stageName: 'First Stage',
    entries: names.map((name, i) => ({
      rank: i + 1,
      team: { ...(name === 'LDU' ? LDU() : team(`sample-${i}`, name, name, name.slice(0, 3).toUpperCase())), ...(name === 'LDU' ? {} : { logo: null, logoDark: null }) },
      played: 30, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0,
      goalDiff: i < 8 ? `+${24 - i * 3}` : `${6 - i}`,
      points: 68 - i * 3,
    })),
  };
}
