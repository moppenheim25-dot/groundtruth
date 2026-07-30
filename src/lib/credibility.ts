/**
 * Redline progression — the Credibility score and desk titles. Pure logic;
 * hooks/useRedline.ts wraps it with localStorage.
 *
 * Credibility is a 0–99 standing rather than an accumulating XP score: it can
 * go down. An editor who waves through bad numbers should lose standing.
 */

import type { RedlineVerdict } from '@shared/types';

export interface RedlineProfile {
  credibility: number;
  reportsReviewed: number;
  claimsCaught: number;
  claimsMissed: number;
  falseFlags: number;
  /** Consecutive reports graded with zero missed hallucinations. */
  cleanReviews: number;
  bestCleanReviews: number;
  /** YYYY-MM-DD of the last daily assignment completed. */
  lastAssignmentDate: string | null;
}

export const STARTING_RATING = 50;

export const EMPTY_REDLINE: RedlineProfile = {
  credibility: STARTING_RATING,
  reportsReviewed: 0,
  claimsCaught: 0,
  claimsMissed: 0,
  falseFlags: 0,
  cleanReviews: 0,
  bestCleanReviews: 0,
  lastAssignmentDate: null,
};

/* --------------------------------- titles --------------------------------- */

export interface RedlineTitle {
  name: string;
  min: number;
}

export const TITLES: RedlineTitle[] = [
  { name: 'Intern', min: 0 },
  { name: 'Fact Checker', min: 40 },
  { name: 'Copy Editor', min: 55 },
  { name: 'Copy Chief', min: 68 },
  { name: 'Standards Editor', min: 80 },
  { name: 'Managing Editor', min: 90 },
  { name: 'Editor-in-Chief', min: 96 },
];

export function titleForRating(rating: number): {
  title: RedlineTitle;
  next: RedlineTitle | null;
  progress: number;
} {
  let idx = 0;
  for (let i = 0; i < TITLES.length; i += 1) {
    if (rating >= TITLES[i].min) idx = i;
  }
  const title = TITLES[idx];
  const next = TITLES[idx + 1] ?? null;
  const progress = next ? (rating - title.min) / (next.min - title.min) : 1;
  return { title, next, progress: Math.max(0, Math.min(1, progress)) };
}

/* --------------------------------- results -------------------------------- */

export const RATING_MIN = 0;
export const RATING_MAX = 99;

export function applyReviewResult(
  p: RedlineProfile,
  verdict: RedlineVerdict,
  opts: { isDaily: boolean; today: string },
): RedlineProfile {
  const clean = verdict.missed.length === 0;
  const cleanReviews = clean ? p.cleanReviews + 1 : 0;
  return {
    credibility: Math.max(RATING_MIN, Math.min(RATING_MAX, p.credibility + verdict.delta)),
    reportsReviewed: p.reportsReviewed + 1,
    claimsCaught: p.claimsCaught + verdict.caught.length,
    claimsMissed: p.claimsMissed + verdict.missed.length,
    falseFlags: p.falseFlags + verdict.falseFlags.length,
    cleanReviews,
    bestCleanReviews: Math.max(p.bestCleanReviews, cleanReviews),
    lastAssignmentDate: opts.isDaily ? opts.today : p.lastAssignmentDate,
  };
}

/** Share of altered claims the checker has ever caught — the headline accuracy number. */
export function catchRate(p: RedlineProfile): number | null {
  const seen = p.claimsCaught + p.claimsMissed;
  return seen === 0 ? null : p.claimsCaught / seen;
}
