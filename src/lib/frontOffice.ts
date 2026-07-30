/**
 * Front Office progression — GM Rating and front-office titles. Pure logic;
 * hooks/useFrontOffice.ts wraps it with localStorage.
 *
 * GM Rating is a 0–99 scout-grade scale rather than an accumulating XP score:
 * it can go down. A GM who waves through bad numbers should lose standing.
 */

import type { ScoutVerdict } from '@shared/types';

export interface FrontOfficeProfile {
  gmRating: number;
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

export const EMPTY_FRONT_OFFICE: FrontOfficeProfile = {
  gmRating: STARTING_RATING,
  reportsReviewed: 0,
  claimsCaught: 0,
  claimsMissed: 0,
  falseFlags: 0,
  cleanReviews: 0,
  bestCleanReviews: 0,
  lastAssignmentDate: null,
};

/* --------------------------------- titles --------------------------------- */

export interface FrontOfficeTitle {
  name: string;
  min: number;
}

export const TITLES: FrontOfficeTitle[] = [
  { name: 'Unpaid Intern', min: 0 },
  { name: 'Area Scout', min: 40 },
  { name: 'Crosschecker', min: 55 },
  { name: 'Director of Scouting', min: 68 },
  { name: 'Assistant GM', min: 80 },
  { name: 'General Manager', min: 90 },
  { name: 'Executive of the Year', min: 96 },
];

export function titleForRating(rating: number): {
  title: FrontOfficeTitle;
  next: FrontOfficeTitle | null;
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

export function applyScoutResult(
  p: FrontOfficeProfile,
  verdict: ScoutVerdict,
  opts: { isDaily: boolean; today: string },
): FrontOfficeProfile {
  const clean = verdict.missed.length === 0;
  const cleanReviews = clean ? p.cleanReviews + 1 : 0;
  return {
    gmRating: Math.max(RATING_MIN, Math.min(RATING_MAX, p.gmRating + verdict.delta)),
    reportsReviewed: p.reportsReviewed + 1,
    claimsCaught: p.claimsCaught + verdict.caught.length,
    claimsMissed: p.claimsMissed + verdict.missed.length,
    falseFlags: p.falseFlags + verdict.falseFlags.length,
    cleanReviews,
    bestCleanReviews: Math.max(p.bestCleanReviews, cleanReviews),
    lastAssignmentDate: opts.isDaily ? opts.today : p.lastAssignmentDate,
  };
}

/** Share of altered claims the GM has ever caught — the headline credibility number. */
export function catchRate(p: FrontOfficeProfile): number | null {
  const seen = p.claimsCaught + p.claimsMissed;
  return seen === 0 ? null : p.claimsCaught / seen;
}
