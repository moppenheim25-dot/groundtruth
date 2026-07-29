/**
 * MLB Stats API tool implementations.
 * Free public API, no key required. Every fetch is wrapped with an explicit
 * try/catch and a 10s timeout; payloads are trimmed hard (stat/name/team/id
 * fields only) and capped at ~8KB of JSON before they reach the model.
 */

const BASE_URL = 'https://statsapi.mlb.com/api/v1';
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_RESULT_BYTES = 8 * 1024;
const MAX_PLAYERS_RETURNED = 5;
const MAX_SHRINK_PASSES = 6;

export type StatGroup = 'hitting' | 'pitching';

/* ------------------------------- raw shapes ------------------------------- */
/** Loose shapes for the slices of the MLB API responses we actually read. */

interface RawPerson {
  id?: number;
  fullName?: string;
  primaryPosition?: { abbreviation?: string };
  currentTeam?: { name?: string };
}

interface RawSplit {
  season?: string;
  team?: { name?: string };
  player?: { fullName?: string };
  stat?: Record<string, unknown>;
}

interface RawStatsResponse {
  stats?: Array<{ splits?: RawSplit[] }>;
}

interface RawStandingsResponse {
  records?: Array<{
    league?: { id?: number };
    division?: { id?: number; name?: string; nameShort?: string };
    teamRecords?: Array<{
      team?: { id?: number; name?: string };
      wins?: number;
      losses?: number;
      winningPercentage?: string;
      gamesBack?: string;
      divisionRank?: string;
    }>;
  }>;
}

interface RawLeadersResponse {
  leagueLeaders?: Array<{
    leaderCategory?: string;
    statGroup?: string;
    leaders?: Array<{
      rank?: number;
      value?: string;
      person?: { id?: number; fullName?: string };
      team?: { name?: string };
    }>;
  }>;
}

/* -------------------------------- helpers -------------------------------- */

function errorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.name === 'TimeoutError' ? `timed out after ${REQUEST_TIMEOUT_MS}ms` : err.message;
  }
  return String(err);
}

async function fetchJson(path: string): Promise<unknown> {
  const url = `${BASE_URL}${path}`;
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  } catch (err: unknown) {
    throw new Error(`MLB Stats API request failed (${path}): ${errorMessage(err)}`);
  }
  if (!response.ok) {
    throw new Error(`MLB Stats API returned HTTP ${response.status} for ${path}`);
  }
  try {
    return await response.json();
  } catch (err: unknown) {
    throw new Error(`MLB Stats API returned invalid JSON for ${path}: ${errorMessage(err)}`);
  }
}

function jsonByteLength(value: unknown): number {
  return Buffer.byteLength(JSON.stringify(value) ?? 'null', 'utf8');
}

/** Immutably halve every array in the value (used to shrink oversized payloads). */
function halveArrays(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.slice(0, Math.max(1, Math.ceil(value.length / 2))).map(halveArrays);
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, halveArrays(v)]),
    );
  }
  return value;
}

/** Cap a trimmed payload at ~8KB by progressively halving its arrays. */
function capPayload<T>(value: T): T {
  let current: unknown = value;
  let passes = 0;
  while (jsonByteLength(current) > MAX_RESULT_BYTES && passes < MAX_SHRINK_PASSES) {
    current = halveArrays(current);
    passes += 1;
  }
  return current as T;
}

/* ------------------------------ tool functions ---------------------------- */

export interface PlayerSearchResult {
  id: number | null;
  fullName: string | null;
  position?: string;
  team?: string;
}

/** GET /people/search — resolve a player name to ids. */
export async function searchPlayer(name: string): Promise<{ players: PlayerSearchResult[] }> {
  const raw = (await fetchJson(
    `/people/search?names=${encodeURIComponent(name)}&hydrate=currentTeam`,
  )) as { people?: RawPerson[] };
  const players = (raw.people ?? []).slice(0, MAX_PLAYERS_RETURNED).map((p) => ({
    id: p.id ?? null,
    fullName: p.fullName ?? null,
    ...(p.primaryPosition?.abbreviation ? { position: p.primaryPosition.abbreviation } : {}),
    ...(p.currentTeam?.name ? { team: p.currentTeam.name } : {}),
  }));
  if (players.length === 0) {
    throw new Error(`No MLB players found matching "${name}"`);
  }
  return capPayload({ players });
}

export interface StatSplit {
  season: string | null;
  team?: string;
  player?: string;
  stat: Record<string, unknown>;
}

function trimSplits(raw: RawStatsResponse): StatSplit[] {
  return (raw.stats ?? []).flatMap((s) =>
    (s.splits ?? []).map((split) => ({
      season: split.season ?? null,
      ...(split.team?.name ? { team: split.team.name } : {}),
      ...(split.player?.fullName ? { player: split.player.fullName } : {}),
      stat: split.stat ?? {},
    })),
  );
}

/** GET /people/{id}/stats?stats=season — one season's hitting or pitching line. */
export async function getPlayerStats(
  playerId: number,
  season: number,
  group: StatGroup,
): Promise<{ playerId: number; season: number; group: StatGroup; splits: StatSplit[] }> {
  const raw = (await fetchJson(
    `/people/${playerId}/stats?stats=season&season=${season}&group=${group}`,
  )) as RawStatsResponse;
  const splits = trimSplits(raw);
  if (splits.length === 0) {
    throw new Error(`No ${group} stats found for player ${playerId} in ${season}`);
  }
  return capPayload({ playerId, season, group, splits });
}

/** GET /people/{id}/stats?stats=career — career totals. */
export async function getCareerStats(
  playerId: number,
  group: StatGroup,
): Promise<{ playerId: number; group: StatGroup; splits: StatSplit[] }> {
  const raw = (await fetchJson(
    `/people/${playerId}/stats?stats=career&group=${group}`,
  )) as RawStatsResponse;
  const splits = trimSplits(raw);
  if (splits.length === 0) {
    throw new Error(`No career ${group} stats found for player ${playerId}`);
  }
  return capPayload({ playerId, group, splits });
}

export interface DivisionStanding {
  league: string | number | null;
  division: string | number | null;
  teams: Array<{
    team: string | null;
    wins: number | null;
    losses: number | null;
    pct: string | null;
    gamesBack: string | null;
    divisionRank: string | null;
  }>;
}

/** GET /standings — AL (103) + NL (104) division standings for a season. */
export async function getStandings(season: number): Promise<{ season: number; records: DivisionStanding[] }> {
  const raw = (await fetchJson(
    `/standings?leagueId=103,104&season=${season}&hydrate=division`,
  )) as RawStandingsResponse;
  const records = (raw.records ?? []).map((rec) => ({
    league: rec.league?.id === 103 ? 'AL' : rec.league?.id === 104 ? 'NL' : (rec.league?.id ?? null),
    division: rec.division?.name ?? rec.division?.nameShort ?? rec.division?.id ?? null,
    teams: (rec.teamRecords ?? []).map((t) => ({
      team: t.team?.name ?? null,
      wins: t.wins ?? null,
      losses: t.losses ?? null,
      pct: t.winningPercentage ?? null,
      gamesBack: t.gamesBack ?? null,
      divisionRank: t.divisionRank ?? null,
    })),
  }));
  if (records.length === 0) {
    throw new Error(`No standings found for season ${season}`);
  }
  return capPayload({ season, records });
}

export interface LeaderBoard {
  category: string | null;
  statGroup: string | null;
  leaders: Array<{
    rank: number | null;
    value: string | null;
    player: string | null;
    playerId: number | null;
    team: string | null;
  }>;
}

/** GET /stats/leaders — top-10 league leaders for a stat category. */
export async function getLeagueLeaders(
  category: string,
  season: number,
  statGroup: StatGroup,
): Promise<{ season: number; leaderboards: LeaderBoard[] }> {
  const raw = (await fetchJson(
    `/stats/leaders?leaderCategories=${encodeURIComponent(category)}&season=${season}&statGroup=${statGroup}&limit=10`,
  )) as RawLeadersResponse;
  const leaderboards = (raw.leagueLeaders ?? [])
    .map((board) => ({
      category: board.leaderCategory ?? null,
      statGroup: board.statGroup ?? null,
      leaders: (board.leaders ?? []).map((l) => ({
        rank: l.rank ?? null,
        value: l.value ?? null,
        player: l.person?.fullName ?? null,
        playerId: l.person?.id ?? null,
        team: l.team?.name ?? null,
      })),
    }))
    .filter((board) => board.leaders.length > 0);
  if (leaderboards.length === 0) {
    throw new Error(
      `No league leaders found for category "${category}" (${statGroup}) in ${season}`,
    );
  }
  return capPayload({ season, leaderboards });
}
