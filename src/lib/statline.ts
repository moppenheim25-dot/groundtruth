/** Shared StatLine guess-matching — used by both the game and the hero teaser. */

import type { StatLineEntry } from '@shared/types';

export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isCorrect(guess: string, entry: StatLineEntry): boolean {
  const g = normalize(guess);
  if (!g) return false;
  if (entry.aliases.some((a) => normalize(a) === g)) return true;
  const full = normalize(entry.player);
  if (g === full) return true;
  const lastName = full.split(' ').at(-1) ?? '';
  return g === lastName && lastName.length >= 4;
}
