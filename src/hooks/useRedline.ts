/** localStorage-backed wrapper around the pure logic in lib/credibility.ts. */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { RedlineVerdict } from '@shared/types';
import {
  applyReviewResult,
  EMPTY_REDLINE,
  type RedlineProfile,
} from '../lib/credibility';

const STORAGE_KEY = 'groundtruth-redline-v1';
/** Pre-rename key, when the mode was "Front Office" and the score was gmRating. */
const LEGACY_KEY = 'groundtruth-front-office-v1';

function loadProfile(): RedlineProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...EMPTY_REDLINE, ...(JSON.parse(raw) as Partial<RedlineProfile>) };

    // One-time migration: the rename changed both the key and the score's name,
    // so carry existing standing across rather than silently resetting it.
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const { gmRating, ...rest } = JSON.parse(legacy) as Partial<RedlineProfile> & {
        gmRating?: number;
      };
      return {
        ...EMPTY_REDLINE,
        ...rest,
        ...(typeof gmRating === 'number' ? { credibility: gmRating } : {}),
      };
    }
  } catch {
    /* fall through to a fresh profile */
  }
  return EMPTY_REDLINE;
}

export function useRedline() {
  const [profile, setProfile] = useState<RedlineProfile>(loadProfile);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  }, [profile]);

  const recordReview = useCallback(
    (verdict: RedlineVerdict, opts: { isDaily: boolean; today: string }) => {
      setProfile(applyReviewResult(profileRef.current, verdict, opts));
    },
    [],
  );

  return { profile, recordReview };
}
