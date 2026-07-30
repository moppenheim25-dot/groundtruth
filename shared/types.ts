/**
 * GroundTruth — shared type contract.
 * This file is the single source of truth for the shapes exchanged between
 * the agent server, the replay recorder, the eval harness, and the web UI.
 */

/* ---------------------------------- Tools --------------------------------- */

export type ToolName =
  | 'search_player'
  | 'get_player_stats'
  | 'get_career_stats'
  | 'get_standings'
  | 'get_league_leaders';

export interface ToolCallRecord {
  id: string;
  name: ToolName;
  input: Record<string, unknown>;
  /** Raw (possibly trimmed) JSON payload returned by the MLB Stats API. */
  result: unknown;
  ms: number;
}

/* ------------------------------ Verification ------------------------------ */

export type ClaimStatus = 'verified' | 'corrected' | 'unsupported';

export interface VerifiedClaim {
  /** The literal numeric/statistical claim as it appeared in the draft. */
  claim: string;
  status: ClaimStatus;
  /** Where in the raw tool payloads the value was found (tool call id + json path-ish description). */
  source: string | null;
  /** Populated when status === 'corrected': what the number was changed to. */
  correctedTo?: string;
  note?: string;
}

export interface VerificationReport {
  claims: VerifiedClaim[];
  verifiedCount: number;
  correctedCount: number;
  unsupportedCount: number;
}

/* -------------------------------- Agent run ------------------------------- */

/**
 * Every stage of an agent run is an event. Live mode streams these over SSE;
 * replay mode plays back a recorded array of them with `atMs` pacing.
 */
export type AgentEvent =
  | { type: 'status'; label: string; atMs: number }
  | { type: 'tool_call'; call: ToolCallRecord; atMs: number }
  | { type: 'draft'; text: string; atMs: number }
  | { type: 'verification'; report: VerificationReport; atMs: number }
  | { type: 'final'; text: string; atMs: number }
  | { type: 'error'; message: string; atMs: number };

export interface ReplayRun {
  id: string;
  question: string;
  /** ISO date the run was recorded against the live APIs. */
  recordedAt: string;
  model: string;
  events: AgentEvent[];
}

/* ------------------------------ StatLine game ------------------------------ */

export type Sport = 'nba' | 'nfl' | 'mlb';
export type Difficulty = 'easy' | 'hard' | 'expert';

export interface StatCell {
  label: string;
  value: string;
}

export interface StatLineEntry {
  id: string;
  sport: Sport;
  player: string;
  /** Lowercased accepted guesses (full name + nicknames). */
  aliases: string[];
  season: string;
  team: string | null;
  position: string | null;
  jersey: string | null;
  difficulty: Difficulty;
  line: StatCell[];
  /** ESPN page the numbers were fetched from at build time. */
  source: string;
  fetchedAt: string;
  /** Optional pre-generated, fact-checked AI hints (see server/generate-hints.ts). */
  aiHints?: string[];
}

/* ------------------------------- Redline ------------------------------ */

/**
 * One numeric assertion inside a filed report. `trueValue` always comes from
 * the ESPN-fetched StatCell; `shownValue` differs from it only when the claim
 * was deliberately corrupted to give the player a hallucination to catch.
 */
export interface RedlineClaim {
  id: string;
  /** Sentence with `{v}` marking where shownValue is interpolated. */
  template: string;
  /** StatCell.label this claim is checked against. */
  statLabel: string;
  trueValue: string;
  shownValue: string;
  altered: boolean;
}

/** Desk difficulty. Named for the job, not the setting. */
export type RedlineTier = 'rewrite' | 'copy-desk' | 'deadline' | 'final-edition';

export interface RedlineReport {
  id: string;
  entryId: string;
  player: string;
  sport: Sport;
  season: string;
  team: string | null;
  position: string | null;
  /** Prose framing around the claims — never contains numbers. */
  intro: string;
  claims: RedlineClaim[];
  tier: RedlineTier;
  /**
   * How many figures the desk says are wrong, or null when the tier withholds
   * it. Withholding is the real difficulty lever: a known count turns the
   * report into a constraint puzzle, an unknown one makes it a judgement call.
   */
  statedErrorCount: number | null;
}

export interface RedlineVerdict {
  /** Altered claims the player correctly flagged. */
  caught: string[];
  /** Clean claims the player wrongly flagged. */
  falseFlags: string[];
  /** Altered claims the player let through — the cardinal sin. */
  missed: string[];
  /** Credibility delta, already clamped. */
  delta: number;
  accuracy: number;
}

/* ---------------------------------- Eval ---------------------------------- */

export interface EvalQuestion {
  id: string;
  question: string;
  /** Numbers that MUST appear (after normalization) in a correct answer. */
  expectedNumbers: Array<{ label: string; value: number; tolerance?: number }>;
}

export interface EvalResult {
  id: string;
  question: string;
  pass: boolean;
  found: Array<{ label: string; expected: number; got: number | null; ok: boolean }>;
  verification: VerificationReport | null;
  ms: number;
}

export interface EvalSummary {
  ranAt: string;
  model: string;
  total: number;
  passed: number;
  accuracy: number;
  results: EvalResult[];
}
