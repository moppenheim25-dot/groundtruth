/**
 * Anthropic tool definitions for the MLB Stats API + a dispatcher that maps
 * tool_use blocks onto the implementations in mlb.ts.
 */

import {
  searchPlayer,
  getPlayerStats,
  getCareerStats,
  getStandings,
  getLeagueLeaders,
  type StatGroup,
} from './mlb.js';
import type { ToolName } from '../shared/types.js';

const GROUP_SCHEMA = {
  type: 'string',
  enum: ['hitting', 'pitching'],
  description: 'Stat group: hitting for batters, pitching for pitchers',
} as const;

const SEASON_SCHEMA = {
  type: 'integer',
  description: 'Season year, e.g. 2024. Use completed seasons when possible.',
} as const;

export const toolDefinitions = [
  {
    name: 'search_player',
    description:
      'Find MLB player ids by name. ALWAYS call this first to resolve a player name to an id before requesting stats.',
    input_schema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Full or partial player name, e.g. "Aaron Judge"' },
      },
      required: ['name'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_player_stats',
    description: "A player's single-season stat line (hitting or pitching).",
    input_schema: {
      type: 'object',
      properties: {
        playerId: { type: 'integer', description: 'MLB player id from search_player' },
        season: SEASON_SCHEMA,
        group: GROUP_SCHEMA,
      },
      required: ['playerId', 'season', 'group'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_career_stats',
    description: "A player's career totals (hitting or pitching).",
    input_schema: {
      type: 'object',
      properties: {
        playerId: { type: 'integer', description: 'MLB player id from search_player' },
        group: GROUP_SCHEMA,
      },
      required: ['playerId', 'group'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_standings',
    description: 'Final AL + NL division standings (wins, losses, pct, rank) for a season.',
    input_schema: {
      type: 'object',
      properties: { season: SEASON_SCHEMA },
      required: ['season'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_league_leaders',
    description:
      'Top-10 MLB league leaders for a stat category in a season. Categories include: homeRuns, battingAverage, runsBattedIn, hits, stolenBases, onBasePlusSlugging (hitting); wins, earnedRunAverage, strikeouts, saves (pitching).',
    input_schema: {
      type: 'object',
      properties: {
        category: { type: 'string', description: 'Leader category, e.g. "homeRuns"' },
        season: SEASON_SCHEMA,
        statGroup: GROUP_SCHEMA,
      },
      required: ['category', 'season', 'statGroup'],
      additionalProperties: false,
    },
  },
];

/** Execute one tool call. Throws on unknown tool or upstream failure. */
export async function dispatchTool(
  name: ToolName | string,
  input: Record<string, unknown>,
): Promise<unknown> {
  switch (name) {
    case 'search_player':
      return searchPlayer(String(input.name ?? ''));
    case 'get_player_stats':
      return getPlayerStats(
        Number(input.playerId),
        Number(input.season),
        input.group as StatGroup,
      );
    case 'get_career_stats':
      return getCareerStats(Number(input.playerId), input.group as StatGroup);
    case 'get_standings':
      return getStandings(Number(input.season));
    case 'get_league_leaders':
      return getLeagueLeaders(
        String(input.category ?? ''),
        Number(input.season),
        input.statGroup as StatGroup,
      );
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}
