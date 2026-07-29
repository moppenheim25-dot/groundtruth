/**
 * StatLine dataset builder.
 * Resolves each curated player via ESPN's public search API, fetches their real
 * per-season averages, and writes data/statlines/index.ts. No stat in the game
 * is ever hand-typed — entries that can't be fetched are dropped with a warning.
 *
 * Usage: npx tsx scripts/build-statlines.ts
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'statlines');
const ESPN = 'https://site.web.api.espn.com/apis';
const FETCH_TIMEOUT_MS = 12_000;

/** Curated roster: iconic player-seasons. Names + seasons only — stats come from ESPN. */
const ROSTER: Array<{ name: string; season: string; aliases?: string[] }> = [
  { name: 'Michael Jordan', season: '1995-96', aliases: ['mj', 'jordan'] },
  { name: 'Kobe Bryant', season: '2005-06', aliases: ['kobe'] },
  { name: "Shaquille O'Neal", season: '1999-00', aliases: ['shaq', 'shaquille oneal'] },
  { name: 'Tim Duncan', season: '2002-03' },
  { name: 'Allen Iverson', season: '2000-01', aliases: ['ai'] },
  { name: 'Steve Nash', season: '2005-06' },
  { name: 'Kevin Garnett', season: '2003-04', aliases: ['kg'] },
  { name: 'Dirk Nowitzki', season: '2010-11', aliases: ['dirk'] },
  { name: 'Dwyane Wade', season: '2008-09', aliases: ['dwayne wade', 'wade'] },
  { name: 'Chris Paul', season: '2007-08', aliases: ['cp3'] },
  { name: 'LeBron James', season: '2012-13', aliases: ['lebron'] },
  { name: 'Kevin Durant', season: '2013-14', aliases: ['kd'] },
  { name: 'Stephen Curry', season: '2015-16', aliases: ['steph', 'steph curry'] },
  { name: 'Russell Westbrook', season: '2016-17', aliases: ['westbrook', 'russ'] },
  { name: 'James Harden', season: '2017-18', aliases: ['harden'] },
  { name: 'Kawhi Leonard', season: '2018-19', aliases: ['kawhi'] },
  { name: 'Giannis Antetokounmpo', season: '2019-20', aliases: ['giannis'] },
  { name: 'Carmelo Anthony', season: '2012-13', aliases: ['melo'] },
  { name: 'Joel Embiid', season: '2022-23', aliases: ['embiid'] },
  { name: 'Nikola Jokic', season: '2023-24', aliases: ['jokic', 'joker'] },
  { name: 'Luka Doncic', season: '2023-24', aliases: ['luka'] },
  { name: 'Jayson Tatum', season: '2023-24', aliases: ['tatum'] },
  { name: 'Shai Gilgeous-Alexander', season: '2023-24', aliases: ['sga', 'shai'] },
  { name: 'Victor Wembanyama', season: '2023-24', aliases: ['wemby', 'wembanyama'] },
  { name: 'Damian Lillard', season: '2019-20', aliases: ['dame', 'lillard'] },
  { name: 'Anthony Davis', season: '2017-18', aliases: ['ad'] },
];

async function espnJson(path: string): Promise<unknown> {
  const res = await fetch(`${ESPN}${path}`, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`ESPN ${res.status} for ${path}`);
  return res.json();
}

interface SearchResponse {
  results?: Array<{ contents?: Array<{ displayName?: string; sport?: string; uid?: string }> }>;
}

async function resolvePlayerId(name: string): Promise<{ id: string; displayName: string }> {
  const data = (await espnJson(
    `/search/v2?query=${encodeURIComponent(name)}&limit=5&type=player`,
  )) as SearchResponse;
  for (const result of data.results ?? []) {
    for (const c of result.contents ?? []) {
      if (c.sport !== 'basketball' || !c.uid) continue;
      const idMatch = /a:(\d+)/.exec(c.uid);
      if (idMatch) return { id: idMatch[1], displayName: c.displayName ?? name };
    }
  }
  throw new Error(`no basketball player found for "${name}"`);
}

interface StatsResponse {
  categories?: Array<{
    name?: string;
    names?: string[];
    statistics?: Array<{
      season?: { displayName?: string };
      teamSlug?: string;
      stats?: string[];
    }>;
  }>;
}

function pick(names: string[], stats: string[], key: string): string | null {
  const idx = names.indexOf(key);
  return idx >= 0 ? (stats[idx] ?? null) : null;
}

async function fetchSeasonLine(playerId: string, season: string) {
  const data = (await espnJson(
    `/common/v3/sports/basketball/nba/athletes/${playerId}/stats?region=us&lang=en`,
  )) as StatsResponse;
  const averages = (data.categories ?? []).find((c) => c.name === 'averages');
  if (!averages?.names) throw new Error('no averages category');
  const row = (averages.statistics ?? []).find((r) =>
    (r.season?.displayName ?? '').includes(season),
  );
  if (!row?.stats) throw new Error(`no ${season} row`);
  const names = averages.names;
  const line = {
    gp: pick(names, row.stats, 'gamesPlayed'),
    ppg: pick(names, row.stats, 'avgPoints'),
    rpg: pick(names, row.stats, 'avgRebounds'),
    apg: pick(names, row.stats, 'avgAssists'),
    spg: pick(names, row.stats, 'avgSteals'),
    bpg: pick(names, row.stats, 'avgBlocks'),
    fgPct: pick(names, row.stats, 'fieldGoalPct'),
    threePct: pick(names, row.stats, 'threePointFieldGoalPct'),
  };
  if (!line.ppg || !line.rpg || !line.apg) throw new Error('incomplete stat line');
  return { line, teamSlug: row.teamSlug ?? null };
}

function teamNameFromSlug(slug: string | null): string | null {
  if (!slug) return null;
  return slug
    .split('-')
    .map((w) => w[0]?.toUpperCase() + w.slice(1))
    .join(' ');
}

async function main(): Promise<void> {
  mkdirSync(OUT_DIR, { recursive: true });
  const entries: unknown[] = [];
  const failures: string[] = [];

  for (const player of ROSTER) {
    try {
      const { id, displayName } = await resolvePlayerId(player.name);
      const { line, teamSlug } = await fetchSeasonLine(id, player.season);
      entries.push({
        id: `${player.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${player.season}`,
        player: displayName,
        aliases: [player.name.toLowerCase(), ...(player.aliases ?? [])],
        season: player.season,
        team: teamNameFromSlug(teamSlug),
        line,
        source: `https://www.espn.com/nba/player/stats/_/id/${id}`,
        fetchedAt: new Date().toISOString(),
      });
      console.error(`✓ ${displayName} ${player.season}  ${line.ppg}p/${line.rpg}r/${line.apg}a`);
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
  if (failures.length > 0) console.error(`Dropped: ${failures.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
