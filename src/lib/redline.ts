/**
 * Redline — filed-report construction and grading. Pure and testable.
 *
 * The honesty rule this file exists to protect: every `trueValue` is read
 * straight off the ESPN-fetched StatCell in the dataset. Nothing is hand-typed.
 * The only authored numbers are the *corruptions* — and those are always marked
 * `altered: true`, so the UI can never present an invented figure as fact.
 */

import type {
  RedlineClaim,
  RedlineTier,
  RedlineVerdict,
  RedlineReport,
  StatLineEntry,
} from '@shared/types';

export interface RedlineTierConfig {
  key: RedlineTier;
  label: string;
  blurb: string;
  /** Upper bound; the real count is capped by how many stats the sport carries. */
  claims: number;
  minErrors: number;
  maxErrors: number;
  /** False on the harder desks, where you are not told how many figures are wrong. */
  statesErrorCount: boolean;
  /** Fractional range a corrupted figure drifts from the truth. */
  driftMin: number;
  driftMax: number;
  /** Scales the rating swing — harder desks move your standing further. */
  ratingMult: number;
}

/**
 * NBA and MLB entries carry exactly 6 usable stats and NFL only 4–5, so claim
 * count is a weak lever. Difficulty comes from drift size, the error range, and
 * — above all — whether the count is disclosed.
 */
export const REDLINE_TIERS: RedlineTierConfig[] = [
  {
    key: 'rewrite',
    label: 'Rewrite',
    blurb: 'Two obvious errors, and we tell you',
    claims: 5,
    minErrors: 2,
    maxErrors: 2,
    statesErrorCount: true,
    driftMin: 0.25,
    driftMax: 0.4,
    ratingMult: 1,
  },
  {
    key: 'copy-desk',
    label: 'Copy Desk',
    blurb: 'Two errors, harder to spot',
    claims: 6,
    minErrors: 2,
    maxErrors: 2,
    statesErrorCount: true,
    driftMin: 0.15,
    driftMax: 0.25,
    ratingMult: 1.3,
  },
  {
    key: 'deadline',
    label: 'Deadline',
    blurb: 'Subtle drift. Count withheld',
    claims: 6,
    minErrors: 1,
    maxErrors: 3,
    statesErrorCount: false,
    driftMin: 0.08,
    driftMax: 0.15,
    ratingMult: 1.7,
  },
  {
    key: 'final-edition',
    label: 'Final Edition',
    blurb: 'Some reports are already clean',
    claims: 6,
    minErrors: 0,
    maxErrors: 3,
    statesErrorCount: false,
    driftMin: 0.05,
    driftMax: 0.1,
    ratingMult: 2.2,
  },
];

export const DEFAULT_TIER: RedlineTier = 'copy-desk';
/** The daily assignment is one fixed desk for everyone, like StatLine's daily. */
export const DAILY_TIER: RedlineTier = 'copy-desk';

export function tierConfig(key: RedlineTier): RedlineTierConfig {
  return REDLINE_TIERS.find((t) => t.key === key) ?? REDLINE_TIERS[1];
}

/* ------------------------------ deterministic ----------------------------- */

/** mulberry32 — small, fast, and stable across engines so a day's report is identical everywhere. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/* -------------------------------- templates ------------------------------- */

/**
 * Prose per stat label. `{v}` is the only interpolation point. Multiple phrasings
 * per label keep a run of reports from reading identically; the pick is seeded.
 */
const TEMPLATES: Record<string, string[]> = {
  PPG: ['Carried the scoring load at {v} a night.', 'Put up {v} points per game as the first option.'],
  RPG: ['Cleaned the glass for {v} boards a game.', 'Rebounding holds up at {v} per game.'],
  APG: ['Set the table with {v} assists a game.', 'Playmaking reads out at {v} dimes per night.'],
  'FG%': ['Converted {v}% from the floor.', 'Field-goal efficiency sat at {v}%.'],
  '3P%': ['Stroked it at {v}% from deep.', 'Range is real — {v}% on threes.'],
  GP: ['Availability was not an issue: {v} games played.', 'Suited up {v} times.'],
  'PASS YDS': ['Threw for {v} yards on the season.', 'Volume passer — {v} yards through the air.'],
  'PASS TD': ['Found the end zone {v} times through the air.', 'Accounted for {v} passing scores.'],
  INT: ['Ball security is the concern: {v} interceptions.', 'Turned it over {v} times via the pick.'],
  'CMP%': ['Completed {v}% of his attempts.', 'Accuracy grades out at {v}%.'],
  'RUSH YDS': ['Churned out {v} rushing yards.', 'Ground game produced {v} yards.'],
  'RUSH TD': ['Punched in {v} scores on the ground.', 'Found paydirt {v} times rushing.'],
  YPC: ['Averaged {v} yards a carry.', 'Efficiency per touch: {v} yards.'],
  REC: ['Hauled in {v} catches.', 'Target share showed up as {v} receptions.'],
  'REC YDS': ['Piled up {v} receiving yards.', 'Produced {v} yards through the air as a target.'],
  'REC TD': ['Scored {v} times as a receiver.', 'Red-zone value: {v} receiving touchdowns.'],
  YPR: ['Averaged {v} yards a reception.', 'Big-play profile at {v} yards per catch.'],
  HR: ['Left the yard {v} times.', 'Power plays: {v} home runs.'],
  AVG: ['Hit .{v} on the year.', 'Slash line starts with a .{v} average.'],
  RBI: ['Drove in {v} runs.', 'Run production: {v} RBI.'],
  SB: ['Swiped {v} bags.', 'Ran wild with {v} stolen bases.'],
  OPS: ['Posted a {v} OPS.', 'Overall bat plays to a {v} OPS.'],
};

const INTROS = [
  'Filed for tomorrow’s edition. Standards wants every figure checked before it runs.',
  'Wire copy on this player, pulled from the season file. Verify the numbers before publication.',
  'This writeup is cleared for print once the desk signs off on the figures.',
];

/* --------------------------------- building -------------------------------- */

/** AVG renders as `.312`, so the template says `.{v}` and the value drops its leading dot. */
function displayValue(label: string, raw: string): string {
  return label === 'AVG' ? raw.replace(/^0?\./, '') : raw;
}

/**
 * A zero or unparseable figure has no plausible wrong version — nudging 0 INT to
 * 0.2 INT reads as a typo, not a hallucination. Such claims are never chosen as
 * corruption targets, so every report ships the same number of planted errors.
 */
/**
 * Games played is bounded by the schedule, so drifting it lands outside what a
 * season can contain — 17 NFL games nudged up reads as 20, which is not a subtle
 * hallucination but an impossibility any fan catches for free. It stays in
 * reports as a true claim; it just never becomes a planted error.
 */
const NEVER_CORRUPT = new Set(['GP']);

function corruptible(label: string, raw: string): boolean {
  if (NEVER_CORRUPT.has(label)) return false;
  const numeric = Number(raw.replace(/^\./, '0.'));
  return Number.isFinite(numeric) && numeric !== 0;
}

/**
 * Nudge a number enough to be wrong but not enough to be obvious — the whole
 * challenge is that a plausible hallucination reads exactly like a fact.
 * Preserves the source formatting (decimal places, leading dot).
 */
function corrupt(raw: string, rand: () => number, cfg: RedlineTierConfig): string {
  const leadingDot = raw.startsWith('.');
  const numeric = Number(raw.replace(/^\./, '0.'));
  if (!Number.isFinite(numeric) || numeric === 0) return raw;

  const decimals = raw.includes('.') ? (raw.split('.')[1]?.length ?? 0) : 0;
  const magnitude = cfg.driftMin + rand() * (cfg.driftMax - cfg.driftMin);
  const direction = rand() < 0.5 ? -1 : 1;
  let next = numeric * (1 + direction * magnitude);
  if (next < 0) next = numeric * (1 - magnitude);

  let out = decimals > 0 ? next.toFixed(decimals) : String(Math.round(next));
  if (out === (decimals > 0 ? numeric.toFixed(decimals) : String(Math.round(numeric)))) {
    // The nudge rounded back onto the true value — step one unit off instead.
    const step = decimals > 0 ? Number(`1e-${decimals}`) : 1;
    out = decimals > 0 ? (next + step).toFixed(decimals) : String(Math.round(next) + step);
  }
  return leadingDot ? out.replace(/^0/, '') : out;
}

function pick<T>(arr: T[], rand: () => number): T {
  return arr[Math.floor(rand() * arr.length) % arr.length];
}

/** Fisher–Yates over indices, seeded. */
function shuffled(n: number, rand: () => number): number[] {
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}

export function buildReport(
  entry: StatLineEntry,
  seed: string,
  tier: RedlineTier = DEFAULT_TIER,
): RedlineReport {
  const cfg = tierConfig(tier);
  const rand = rng(hashString(`${entry.id}|${seed}|${tier}`));

  const usable = entry.line.filter((cell) => TEMPLATES[cell.label] && cell.value.trim() !== '');
  const order = shuffled(usable.length, rand);
  const chosen = order.slice(0, Math.min(cfg.claims, usable.length)).map((i) => usable[i]);

  // Decide which claims get corrupted before building any of them, drawing only
  // from the ones a corruption can actually change.
  const targets = shuffled(chosen.length, rand).filter((i) =>
    corruptible(chosen[i].label, displayValue(chosen[i].label, chosen[i].value)),
  );
  const spread = cfg.maxErrors - cfg.minErrors;
  const wanted = cfg.minErrors + (spread > 0 ? Math.floor(rand() * (spread + 1)) : 0);
  // Never corrupt every claim — a report with nothing true left is not a
  // judgement call, it is a trick.
  const alterCount = Math.min(wanted, Math.max(0, chosen.length - 1), targets.length);
  const alterAt = new Set(targets.slice(0, alterCount));

  const claims: RedlineClaim[] = chosen.map((cell, i) => {
    const trueShown = displayValue(cell.label, cell.value);
    const shouldAlter = alterAt.has(i);
    const shownValue = shouldAlter ? corrupt(trueShown, rand, cfg) : trueShown;
    return {
      id: `${entry.id}-${cell.label.replace(/[^A-Za-z0-9]/g, '')}`,
      template: pick(TEMPLATES[cell.label], rand),
      statLabel: cell.label,
      trueValue: trueShown,
      // A corruption that collapsed back to the true string is not a real
      // alteration — mark it clean so grading never expects the impossible.
      shownValue,
      altered: shouldAlter && shownValue !== trueShown,
    };
  });

  return {
    id: `${entry.id}|${seed}|${tier}`,
    entryId: entry.id,
    player: entry.player,
    sport: entry.sport,
    season: entry.season,
    team: entry.team,
    position: entry.position,
    intro: pick(INTROS, rand),
    claims,
    tier,
    statedErrorCount: cfg.statesErrorCount ? claims.filter((c) => c.altered).length : null,
  };
}

/* --------------------------------- grading -------------------------------- */

/** Missing a bad number costs more than over-flagging a good one — that is the whole thesis. */
const CATCH_GAIN = 3;
const FALSE_FLAG_COST = 2;
const MISS_COST = 4;
const DELTA_CLAMP = 10;
/**
 * Passing an already-clean report earns as much as catching one error. Without
 * this, the correct call on a clean Final Edition report scores zero and the tier
 * quietly teaches you to flag something regardless.
 */
const CLEAN_BILL_GAIN = 3;

export function gradeReport(report: RedlineReport, flagged: string[]): RedlineVerdict {
  const flags = new Set(flagged);
  const caught: string[] = [];
  const falseFlags: string[] = [];
  const missed: string[] = [];

  for (const claim of report.claims) {
    const isFlagged = flags.has(claim.id);
    if (claim.altered && isFlagged) caught.push(claim.id);
    else if (claim.altered) missed.push(claim.id);
    else if (isFlagged) falseFlags.push(claim.id);
  }

  const wasClean = report.claims.every((c) => !c.altered);
  const base =
    wasClean && falseFlags.length === 0
      ? CLEAN_BILL_GAIN
      : caught.length * CATCH_GAIN -
        falseFlags.length * FALSE_FLAG_COST -
        missed.length * MISS_COST;

  const scaled = Math.round(base * tierConfig(report.tier).ratingMult);
  const delta = Math.max(-DELTA_CLAMP, Math.min(DELTA_CLAMP, scaled));
  const correct = report.claims.length - falseFlags.length - missed.length;
  return {
    caught,
    falseFlags,
    missed,
    delta,
    accuracy: report.claims.length === 0 ? 0 : correct / report.claims.length,
  };
}

/* ---------------------------------- share --------------------------------- */

/**
 * Same square vocabulary as StatLine's share grid so the two modes read as one
 * game: green good, red bad, plus amber for a flag on a figure that was fine.
 */
export function shareText(report: RedlineReport, verdict: RedlineVerdict, rating: number): string {
  const squares = report.claims
    .map((c) => {
      if (verdict.caught.includes(c.id)) return '🟩';
      if (verdict.missed.includes(c.id)) return '🟥';
      if (verdict.falseFlags.includes(c.id)) return '🟨';
      return '⬜';
    })
    .join('');
  const delta = `${verdict.delta >= 0 ? '+' : ''}${verdict.delta}`;
  const desk = `${report.sport.toUpperCase()} · ${tierConfig(report.tier).label}`;
  return [
    `GroundTruth Redline — ${desk}`,
    `${squares}  ${delta} → ${rating} cred`,
    `${verdict.caught.length} caught · ${verdict.missed.length} missed · ${verdict.falseFlags.length} false flags`,
    'Catch the hallucination before you sign off: ',
  ].join('\n');
}
