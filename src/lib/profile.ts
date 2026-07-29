/**
 * StatLine player-progression logic — pure, framework-free, testable.
 * XP → named tiers, achievement badges, daily streaks. The React hook in
 * hooks/useGameProfile.ts wraps this with localStorage persistence.
 */

import type { Difficulty, Sport } from '@shared/types';

export interface GameProfile {
  xp: number;
  solved: number;
  played: number;
  currentStreak: number;
  bestStreak: number;
  /** YYYY-MM-DD of the last daily puzzle completed (win or loss). */
  lastDailyDate: string | null;
  lastDailySolved: boolean;
  solvedSports: Sport[];
  firstGuessSolves: number;
  expertSolves: number;
  timedSolves: number;
  /** Consecutive solved rounds with no miss. */
  cleanRun: number;
  badges: string[];
}

export const EMPTY_PROFILE: GameProfile = {
  xp: 0,
  solved: 0,
  played: 0,
  currentStreak: 0,
  bestStreak: 0,
  lastDailyDate: null,
  lastDailySolved: false,
  solvedSports: [],
  firstGuessSolves: 0,
  expertSolves: 0,
  timedSolves: 0,
  cleanRun: 0,
  badges: [],
};

/* ---------------------------------- tiers --------------------------------- */

export interface Tier {
  name: string;
  min: number;
}

export const TIERS: Tier[] = [
  { name: 'Rookie', min: 0 },
  { name: 'Rotation', min: 750 },
  { name: 'Starter', min: 2000 },
  { name: 'All-Star', min: 4500 },
  { name: 'Franchise', min: 9000 },
  { name: 'Hall of Fame', min: 18000 },
  { name: 'G.O.A.T.', min: 40000 },
];

export function tierForXp(xp: number): { tier: Tier; next: Tier | null; progress: number } {
  let idx = 0;
  for (let i = 0; i < TIERS.length; i += 1) {
    if (xp >= TIERS[i].min) idx = i;
  }
  const tier = TIERS[idx];
  const next = TIERS[idx + 1] ?? null;
  const progress = next ? (xp - tier.min) / (next.min - tier.min) : 1;
  return { tier, next, progress: Math.max(0, Math.min(1, progress)) };
}

/* --------------------------------- badges --------------------------------- */

export interface BadgeDef {
  id: string;
  name: string;
  desc: string;
  icon: string;
}

export const BADGES: BadgeDef[] = [
  { id: 'first-look', name: 'First Look', desc: 'Solve a card on your first guess', icon: '🎯' },
  { id: 'sharpshooter', name: 'Sharpshooter', desc: 'Five first-guess solves', icon: '🏹' },
  { id: 'triple-threat', name: 'Triple Threat', desc: 'Solve an NBA, NFL, and MLB card', icon: '🔺' },
  { id: 'deep-cut', name: 'Deep Cut', desc: 'Solve an Expert card', icon: '🕳️' },
  { id: 'on-fire', name: 'On Fire', desc: 'Reach a 3-day daily streak', icon: '🔥' },
  { id: 'dynasty', name: 'Dynasty', desc: 'Reach a 7-day daily streak', icon: '👑' },
  { id: 'beat-the-clock', name: 'Beat the Clock', desc: 'Solve a card in Timed mode', icon: '⏱️' },
  { id: 'flawless', name: 'Flawless', desc: 'Solve three in a row with no misses', icon: '💎' },
];

function evaluateBadges(p: GameProfile): string[] {
  const out: string[] = [];
  if (p.firstGuessSolves >= 1) out.push('first-look');
  if (p.firstGuessSolves >= 5) out.push('sharpshooter');
  if ((['nba', 'nfl', 'mlb'] as Sport[]).every((s) => p.solvedSports.includes(s))) {
    out.push('triple-threat');
  }
  if (p.expertSolves >= 1) out.push('deep-cut');
  if (p.bestStreak >= 3) out.push('on-fire');
  if (p.bestStreak >= 7) out.push('dynasty');
  if (p.timedSolves >= 1) out.push('beat-the-clock');
  if (p.cleanRun >= 3) out.push('flawless');
  return out;
}

/* ------------------------------ date helpers ------------------------------ */

export function dateKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isYesterday(prev: string, today: string): boolean {
  const t = new Date(`${today}T00:00:00`);
  t.setDate(t.getDate() - 1);
  return dateKey(t) === prev;
}

/* ------------------------------ round results ----------------------------- */

export interface RoundResult {
  solved: boolean;
  guessesUsed: number;
  sport: Sport;
  difficulty: Difficulty;
  timed: boolean;
  points: number;
  isDaily: boolean;
  today: string;
}

export function applyRoundResult(
  p: GameProfile,
  r: RoundResult,
): { profile: GameProfile; newBadges: BadgeDef[] } {
  const solvedSports = new Set(p.solvedSports);
  if (r.solved) solvedSports.add(r.sport);

  let currentStreak = p.currentStreak;
  let lastDailyDate = p.lastDailyDate;
  let lastDailySolved = p.lastDailySolved;
  if (r.isDaily && lastDailyDate !== r.today) {
    if (r.solved) {
      currentStreak =
        lastDailyDate && isYesterday(lastDailyDate, r.today) ? currentStreak + 1 : 1;
    } else {
      currentStreak = 0;
    }
    lastDailyDate = r.today;
    lastDailySolved = r.solved;
  }

  const next: GameProfile = {
    xp: p.xp + (r.solved ? r.points : 0),
    solved: p.solved + (r.solved ? 1 : 0),
    played: p.played + 1,
    currentStreak,
    bestStreak: Math.max(p.bestStreak, currentStreak),
    lastDailyDate,
    lastDailySolved,
    solvedSports: [...solvedSports],
    firstGuessSolves: p.firstGuessSolves + (r.solved && r.guessesUsed === 1 ? 1 : 0),
    expertSolves: p.expertSolves + (r.solved && r.difficulty === 'expert' ? 1 : 0),
    timedSolves: p.timedSolves + (r.solved && r.timed ? 1 : 0),
    cleanRun: r.solved ? p.cleanRun + 1 : 0,
    badges: p.badges,
  };

  const should = evaluateBadges(next);
  const newIds = should.filter((id) => !p.badges.includes(id));
  next.badges = [...p.badges, ...newIds];
  const newBadges = newIds
    .map((id) => BADGES.find((b) => b.id === id))
    .filter((b): b is BadgeDef => Boolean(b));
  return { profile: next, newBadges };
}
