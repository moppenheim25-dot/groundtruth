/**
 * StatLine dataset builder — NBA + NFL + MLB.
 * Resolves each curated player via ESPN's public search API, fetches their real
 * per-season stats and profile (jersey, position), and writes
 * data/statlines/index.ts. No stat is ever hand-typed — entries that can't be
 * fetched are dropped with a warning.
 *
 * Usage: npx tsx scripts/build-statlines.ts
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Difficulty, Sport } from '../shared/types.js';

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'statlines');
const ESPN = 'https://site.web.api.espn.com/apis';
const FETCH_TIMEOUT_MS = 12_000;

/** Which ESPN stats category + labels to surface, per player archetype. */
type Archetype = 'nba' | 'nfl-qb' | 'nfl-rb' | 'nfl-wr' | 'mlb-bat';

const ARCHETYPES: Record<
  Archetype,
  { sport: Sport; espnSport: string; league: string; category: string; cells: Array<[string, string]> }
> = {
  nba: {
    sport: 'nba',
    espnSport: 'basketball',
    league: 'nba',
    category: 'averages',
    cells: [
      ['PPG', 'avgPoints'],
      ['RPG', 'avgRebounds'],
      ['APG', 'avgAssists'],
      ['FG%', 'fieldGoalPct'],
      ['3P%', 'threePointFieldGoalPct'],
      ['GP', 'gamesPlayed'],
    ],
  },
  'nfl-qb': {
    sport: 'nfl',
    espnSport: 'football',
    league: 'nfl',
    category: 'passing',
    cells: [
      ['PASS YDS', 'passingYards'],
      ['PASS TD', 'passingTouchdowns'],
      ['INT', 'interceptions'],
      ['CMP%', 'completionPct'],
      ['GP', 'gamesPlayed'],
    ],
  },
  'nfl-rb': {
    sport: 'nfl',
    espnSport: 'football',
    league: 'nfl',
    category: 'rushing',
    cells: [
      ['RUSH YDS', 'rushingYards'],
      ['RUSH TD', 'rushingTouchdowns'],
      ['YPC', 'yardsPerRushAttempt'],
      ['GP', 'gamesPlayed'],
    ],
  },
  'nfl-wr': {
    sport: 'nfl',
    espnSport: 'football',
    league: 'nfl',
    category: 'receiving',
    cells: [
      ['REC', 'receptions'],
      ['REC YDS', 'receivingYards'],
      ['REC TD', 'receivingTouchdowns'],
      ['YPR', 'yardsPerReception'],
      ['GP', 'gamesPlayed'],
    ],
  },
  'mlb-bat': {
    sport: 'mlb',
    espnSport: 'baseball',
    league: 'mlb',
    category: 'career-batting', // ESPN's name for the per-season batting table
    cells: [
      ['HR', 'homeRuns'],
      ['AVG', 'avg'],
      ['RBI', 'RBIs'],
      ['SB', 'stolenBases'],
      ['OPS', 'OPS'],
      ['GP', 'gamesPlayed'],
    ],
  },
};

interface RosterEntry {
  name: string;
  season: string;
  archetype: Archetype;
  difficulty: Difficulty;
  aliases?: string[];
}

const ROSTER: RosterEntry[] = [
  /* ------------------------------- NBA — easy ------------------------------ */
  { name: 'Michael Jordan', season: '1995-96', archetype: 'nba', difficulty: 'easy', aliases: ['mj', 'jordan'] },
  { name: 'Kobe Bryant', season: '2005-06', archetype: 'nba', difficulty: 'easy', aliases: ['kobe'] },
  { name: "Shaquille O'Neal", season: '1999-00', archetype: 'nba', difficulty: 'easy', aliases: ['shaq', 'shaquille oneal'] },
  { name: 'LeBron James', season: '2012-13', archetype: 'nba', difficulty: 'easy', aliases: ['lebron'] },
  { name: 'Stephen Curry', season: '2015-16', archetype: 'nba', difficulty: 'easy', aliases: ['steph', 'steph curry'] },
  { name: 'Kevin Durant', season: '2013-14', archetype: 'nba', difficulty: 'easy', aliases: ['kd'] },
  { name: 'Giannis Antetokounmpo', season: '2019-20', archetype: 'nba', difficulty: 'easy', aliases: ['giannis'] },
  { name: 'Nikola Jokic', season: '2023-24', archetype: 'nba', difficulty: 'easy', aliases: ['jokic', 'joker'] },
  { name: 'Luka Doncic', season: '2023-24', archetype: 'nba', difficulty: 'easy', aliases: ['luka'] },
  { name: 'Victor Wembanyama', season: '2023-24', archetype: 'nba', difficulty: 'easy', aliases: ['wemby', 'wembanyama'] },
  /* ------------------------------- NBA — hard ------------------------------ */
  { name: 'Tim Duncan', season: '2002-03', archetype: 'nba', difficulty: 'hard' },
  { name: 'Allen Iverson', season: '2000-01', archetype: 'nba', difficulty: 'hard', aliases: ['ai'] },
  { name: 'Steve Nash', season: '2005-06', archetype: 'nba', difficulty: 'hard' },
  { name: 'Kevin Garnett', season: '2003-04', archetype: 'nba', difficulty: 'hard', aliases: ['kg'] },
  { name: 'Dirk Nowitzki', season: '2010-11', archetype: 'nba', difficulty: 'hard', aliases: ['dirk'] },
  { name: 'Dwyane Wade', season: '2008-09', archetype: 'nba', difficulty: 'hard', aliases: ['dwayne wade', 'wade'] },
  { name: 'Russell Westbrook', season: '2016-17', archetype: 'nba', difficulty: 'hard', aliases: ['westbrook', 'russ'] },
  { name: 'James Harden', season: '2017-18', archetype: 'nba', difficulty: 'hard', aliases: ['harden'] },
  { name: 'Kawhi Leonard', season: '2018-19', archetype: 'nba', difficulty: 'hard', aliases: ['kawhi'] },
  { name: 'Tracy McGrady', season: '2002-03', archetype: 'nba', difficulty: 'hard', aliases: ['tmac', 't-mac'] },
  { name: 'Joel Embiid', season: '2022-23', archetype: 'nba', difficulty: 'hard', aliases: ['embiid'] },
  { name: 'Shai Gilgeous-Alexander', season: '2023-24', archetype: 'nba', difficulty: 'hard', aliases: ['sga', 'shai'] },
  /* ------------------------------ NBA — expert ----------------------------- */
  { name: 'Gilbert Arenas', season: '2005-06', archetype: 'nba', difficulty: 'expert', aliases: ['agent zero'] },
  { name: 'Brandon Roy', season: '2008-09', archetype: 'nba', difficulty: 'expert' },
  { name: 'Isaiah Thomas', season: '2016-17', archetype: 'nba', difficulty: 'expert', aliases: ['it'] },
  { name: 'Michael Redd', season: '2006-07', archetype: 'nba', difficulty: 'expert' },
  { name: 'Deron Williams', season: '2007-08', archetype: 'nba', difficulty: 'expert' },
  { name: 'David Lee', season: '2009-10', archetype: 'nba', difficulty: 'expert' },
  { name: 'Goran Dragic', season: '2013-14', archetype: 'nba', difficulty: 'expert', aliases: ['dragic'] },
  { name: 'Zach Randolph', season: '2010-11', archetype: 'nba', difficulty: 'expert', aliases: ['zbo', 'z-bo'] },
  /* ------------------------------- NFL — easy ------------------------------ */
  { name: 'Patrick Mahomes', season: '2018', archetype: 'nfl-qb', difficulty: 'easy', aliases: ['mahomes'] },
  { name: 'Tom Brady', season: '2007', archetype: 'nfl-qb', difficulty: 'easy', aliases: ['brady'] },
  { name: 'Peyton Manning', season: '2013', archetype: 'nfl-qb', difficulty: 'easy', aliases: ['peyton'] },
  { name: 'Lamar Jackson', season: '2019', archetype: 'nfl-qb', difficulty: 'easy', aliases: ['lamar'] },
  { name: 'Saquon Barkley', season: '2024', archetype: 'nfl-rb', difficulty: 'easy', aliases: ['saquon'] },
  { name: 'Derrick Henry', season: '2020', archetype: 'nfl-rb', difficulty: 'easy', aliases: ['king henry'] },
  { name: 'Justin Jefferson', season: '2022', archetype: 'nfl-wr', difficulty: 'easy', aliases: ['jjettas'] },
  { name: 'Tyreek Hill', season: '2023', archetype: 'nfl-wr', difficulty: 'easy', aliases: ['cheetah'] },
  /* ------------------------------- NFL — hard ------------------------------ */
  { name: 'Aaron Rodgers', season: '2011', archetype: 'nfl-qb', difficulty: 'hard', aliases: ['rodgers'] },
  { name: 'Drew Brees', season: '2011', archetype: 'nfl-qb', difficulty: 'hard', aliases: ['brees'] },
  { name: 'Joe Burrow', season: '2021', archetype: 'nfl-qb', difficulty: 'hard', aliases: ['burrow'] },
  { name: 'Adrian Peterson', season: '2012', archetype: 'nfl-rb', difficulty: 'hard', aliases: ['ap', 'all day'] },
  { name: 'Christian McCaffrey', season: '2023', archetype: 'nfl-rb', difficulty: 'hard', aliases: ['cmc'] },
  { name: 'Calvin Johnson', season: '2012', archetype: 'nfl-wr', difficulty: 'hard', aliases: ['megatron'] },
  { name: 'Cooper Kupp', season: '2021', archetype: 'nfl-wr', difficulty: 'hard', aliases: ['kupp'] },
  { name: 'Randy Moss', season: '2007', archetype: 'nfl-wr', difficulty: 'hard', aliases: ['moss'] },
  /* ------------------------------ NFL — expert ----------------------------- */
  { name: 'Chris Johnson', season: '2009', archetype: 'nfl-rb', difficulty: 'expert', aliases: ['cj2k'] },
  { name: 'Ryan Fitzpatrick', season: '2015', archetype: 'nfl-qb', difficulty: 'expert', aliases: ['fitzmagic'] },
  { name: 'Kirk Cousins', season: '2016', archetype: 'nfl-qb', difficulty: 'expert', aliases: ['cousins'] },
  { name: 'Doug Martin', season: '2015', archetype: 'nfl-rb', difficulty: 'expert', aliases: ['muscle hamster'] },
  { name: 'Jordan Howard', season: '2016', archetype: 'nfl-rb', difficulty: 'expert' },
  { name: 'Brandin Cooks', season: '2016', archetype: 'nfl-wr', difficulty: 'expert' },
  { name: 'Robert Woods', season: '2019', archetype: 'nfl-wr', difficulty: 'expert' },
  /* ------------------------------- MLB — easy ------------------------------ */
  { name: 'Aaron Judge', season: '2022', archetype: 'mlb-bat', difficulty: 'easy', aliases: ['judge'] },
  { name: 'Shohei Ohtani', season: '2024', archetype: 'mlb-bat', difficulty: 'easy', aliases: ['ohtani', 'shotime'] },
  { name: 'Mike Trout', season: '2012', archetype: 'mlb-bat', difficulty: 'easy', aliases: ['trout'] },
  { name: 'Mookie Betts', season: '2018', archetype: 'mlb-bat', difficulty: 'easy', aliases: ['mookie'] },
  { name: 'Bryce Harper', season: '2015', archetype: 'mlb-bat', difficulty: 'easy', aliases: ['harper'] },
  { name: 'Ichiro Suzuki', season: '2004', archetype: 'mlb-bat', difficulty: 'easy', aliases: ['ichiro'] },
  /* ------------------------------- MLB — hard ------------------------------ */
  { name: 'Miguel Cabrera', season: '2012', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['miggy'] },
  { name: 'Giancarlo Stanton', season: '2017', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['stanton'] },
  { name: 'Jose Altuve', season: '2017', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['altuve'] },
  { name: 'Freddie Freeman', season: '2020', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['freeman'] },
  { name: 'Jose Bautista', season: '2010', archetype: 'mlb-bat', difficulty: 'hard', aliases: ['joey bats'] },
  { name: 'Josh Hamilton', season: '2010', archetype: 'mlb-bat', difficulty: 'hard' },
  /* ------------------------------ MLB — expert ----------------------------- */
  { name: 'Chris Davis', season: '2013', archetype: 'mlb-bat', difficulty: 'expert', aliases: ['crush davis'] },
  { name: 'Michael Brantley', season: '2014', archetype: 'mlb-bat', difficulty: 'expert' },
  { name: 'Ben Zobrist', season: '2009', archetype: 'mlb-bat', difficulty: 'expert', aliases: ['zobrist'] },
  { name: 'Matt Carpenter', season: '2018', archetype: 'mlb-bat', difficulty: 'expert' },
  { name: 'Jacoby Ellsbury', season: '2011', archetype: 'mlb-bat', difficulty: 'expert' },
  { name: 'Joey Votto', season: '2010', archetype: 'mlb-bat', difficulty: 'expert', aliases: ['votto'] },
];

/* --------------------------------- fetchers -------------------------------- */

async function espnJson(path: string): Promise<unknown> {
  const res = await fetch(`${ESPN}${path}`, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`ESPN ${res.status} for ${path}`);
  return res.json();
}

interface SearchResponse {
  results?: Array<{ contents?: Array<{ displayName?: string; sport?: string; uid?: string }> }>;
}

async function resolvePlayerId(
  name: string,
  espnSport: string,
): Promise<{ id: string; displayName: string }> {
  const data = (await espnJson(
    `/search/v2?query=${encodeURIComponent(name)}&limit=5&type=player`,
  )) as SearchResponse;
  for (const result of data.results ?? []) {
    for (const c of result.contents ?? []) {
      if (c.sport !== espnSport || !c.uid) continue;
      const idMatch = /a:(\d+)/.exec(c.uid);
      if (idMatch) return { id: idMatch[1], displayName: c.displayName ?? name };
    }
  }
  throw new Error(`no ${espnSport} player found for "${name}"`);
}

interface StatsResponse {
  categories?: Array<{
    name?: string;
    names?: string[];
    statistics?: Array<{ season?: { displayName?: string }; teamSlug?: string; stats?: string[] }>;
  }>;
}

interface ProfileResponse {
  athlete?: { jersey?: string; position?: { displayName?: string } };
  jersey?: string;
  position?: { displayName?: string };
}

async function fetchProfile(espnSport: string, league: string, id: string) {
  try {
    const data = (await espnJson(
      `/common/v3/sports/${espnSport}/${league}/athletes/${id}?region=us&lang=en`,
    )) as ProfileResponse;
    const a = data.athlete ?? data;
    return {
      jersey: a.jersey ?? null,
      position: a.position?.displayName ?? null,
    };
  } catch {
    return { jersey: null, position: null };
  }
}

function teamNameFromSlug(slug: string | null): string | null {
  if (!slug) return null;
  return slug
    .split('-')
    .map((w) => w[0]?.toUpperCase() + w.slice(1))
    .join(' ');
}

async function buildEntry(player: RosterEntry) {
  const arch = ARCHETYPES[player.archetype];
  const { id, displayName } = await resolvePlayerId(player.name, arch.espnSport);
  const data = (await espnJson(
    `/common/v3/sports/${arch.espnSport}/${arch.league}/athletes/${id}/stats?region=us&lang=en`,
  )) as StatsResponse;

  const category = (data.categories ?? []).find((c) => c.name === arch.category);
  if (!category?.names) throw new Error(`no "${arch.category}" category`);
  const row = (category.statistics ?? []).find(
    (r) => (r.season?.displayName ?? '') === player.season || (r.season?.displayName ?? '').includes(player.season),
  );
  if (!row?.stats) throw new Error(`no ${player.season} row`);

  const names = category.names;
  const line = arch.cells
    .map(([label, key]) => {
      const idx = names.indexOf(key);
      return { label, value: idx >= 0 ? (row.stats?.[idx] ?? '') : '' };
    })
    .filter((c) => c.value !== '' && c.value !== '-');
  if (line.length < 3) throw new Error('incomplete stat line');

  const { jersey, position } = await fetchProfile(arch.espnSport, arch.league, id);

  return {
    id: `${arch.sport}-${player.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${player.season}`,
    sport: arch.sport,
    player: displayName,
    aliases: [player.name.toLowerCase(), ...(player.aliases ?? [])],
    season: player.season,
    team: teamNameFromSlug(row.teamSlug ?? null),
    position,
    jersey,
    difficulty: player.difficulty,
    line,
    source: `https://www.espn.com/${arch.espnSport === 'basketball' ? 'nba' : arch.league}/player/stats/_/id/${id}`,
    fetchedAt: new Date().toISOString(),
  };
}

async function main(): Promise<void> {
  mkdirSync(OUT_DIR, { recursive: true });
  const entries: unknown[] = [];
  const failures: string[] = [];

  for (const player of ROSTER) {
    try {
      const entry = await buildEntry(player);
      entries.push(entry);
      console.error(
        `✓ [${entry.sport}/${player.difficulty}] ${entry.player} ${player.season}  #${entry.jersey ?? '?'} ${entry.position ?? '?'}  ${entry.line.map((c) => `${c.value}${c.label.toLowerCase().slice(0, 1)}`).slice(0, 3).join('/')}`,
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      failures.push(`${player.name} ${player.season} — ${message}`);
      console.error(`✗ ${player.name} ${player.season} — ${message}`);
    }
  }

  const body = [
    '// AUTO-GENERATED by scripts/build-statlines.ts — every number fetched from ESPN, never hand-typed.',
    `// Built ${new Date().toISOString()} · ${entries.length} entries · ${failures.length} fetch failures (dropped)`,
    "import type { StatLineEntry } from '../../shared/types';",
    '',
    `export const statlines: StatLineEntry[] = ${JSON.stringify(entries, null, 2)};`,
    '',
  ].join('\n');
  writeFileSync(join(OUT_DIR, 'index.ts'), body);
  console.error(`\nWrote ${entries.length} entries to data/statlines/index.ts`);
  if (failures.length > 0) console.error(`Dropped ${failures.length}:\n${failures.map((f) => `  - ${f}`).join('\n')}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
