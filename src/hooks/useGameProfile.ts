/** localStorage-backed wrapper around the pure profile logic in lib/profile.ts. */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applyRoundResult,
  EMPTY_PROFILE,
  type BadgeDef,
  type GameProfile,
  type RoundResult,
} from '../lib/profile';

const STORAGE_KEY = 'statline-profile-v2';

function loadProfile(): GameProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...EMPTY_PROFILE, ...(JSON.parse(raw) as Partial<GameProfile>) };
  } catch {
    /* fall through to a fresh profile */
  }
  return EMPTY_PROFILE;
}

export function useGameProfile() {
  const [profile, setProfile] = useState<GameProfile>(loadProfile);
  const [pendingBadges, setPendingBadges] = useState<BadgeDef[]>([]);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  }, [profile]);

  const recordRound = useCallback((result: RoundResult) => {
    const { profile: next, newBadges } = applyRoundResult(profileRef.current, result);
    setProfile(next);
    if (newBadges.length > 0) setPendingBadges((q) => [...q, ...newBadges]);
  }, []);

  const dismissBadge = useCallback((id: string) => {
    setPendingBadges((q) => q.filter((b) => b.id !== id));
  }, []);

  return { profile, recordRound, pendingBadges, dismissBadge };
}
