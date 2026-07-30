/** localStorage-backed wrapper around the pure logic in lib/frontOffice.ts. */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ScoutVerdict } from '@shared/types';
import {
  applyScoutResult,
  EMPTY_FRONT_OFFICE,
  type FrontOfficeProfile,
} from '../lib/frontOffice';

const STORAGE_KEY = 'groundtruth-front-office-v1';

function loadProfile(): FrontOfficeProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...EMPTY_FRONT_OFFICE, ...(JSON.parse(raw) as Partial<FrontOfficeProfile>) };
  } catch {
    /* fall through to a fresh profile */
  }
  return EMPTY_FRONT_OFFICE;
}

export function useFrontOffice() {
  const [profile, setProfile] = useState<FrontOfficeProfile>(loadProfile);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  }, [profile]);

  const recordReview = useCallback(
    (verdict: ScoutVerdict, opts: { isDaily: boolean; today: string }) => {
      setProfile(applyScoutResult(profileRef.current, verdict, opts));
    },
    [],
  );

  return { profile, recordReview };
}
