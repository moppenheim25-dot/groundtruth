import { useEffect, useRef, useState } from 'react';
import { BADGES, tierForXp, type GameProfile } from '../../lib/profile';
import { useCountTo } from '../../hooks/useCountTo';

/** How long the bar/number glow lingers after XP moves. */
const GLOW_MS = 1000;

interface ProfileHudProps {
  profile: GameProfile;
}

export function ProfileHud({ profile }: ProfileHudProps) {
  const { tier, next, progress } = tierForXp(profile.xp);
  const earned = new Set(profile.badges);

  const shownXp = useCountTo(profile.xp);
  const [glow, setGlow] = useState(false);
  const prevXp = useRef(profile.xp);

  useEffect(() => {
    const gained = profile.xp > prevXp.current;
    prevXp.current = profile.xp;
    if (!gained) return;

    setGlow(true);
    const id = window.setTimeout(() => setGlow(false), GLOW_MS);
    return () => window.clearTimeout(id);
  }, [profile.xp]);

  return (
    <div className="hud">
      <div className="hud-row">
        <div className="hud-tier">
          <span className="hud-tier-name">{tier.name}</span>
          <span className={`hud-points ${glow ? 'glow' : ''}`}>
            {shownXp.toLocaleString()} XP
          </span>
        </div>
        <div className="hud-streak" title={`Best streak: ${profile.bestStreak}`}>
          <span className={`hud-flame ${profile.currentStreak > 0 ? 'lit' : ''}`}>🔥</span>
          <span className="hud-streak-n">{profile.currentStreak}</span>
          <span className="hud-streak-label">day streak</span>
        </div>
      </div>

      <div className="hud-track">
        <div
          className={`hud-bar ${glow ? 'glow' : ''}`}
          role="progressbar"
          aria-valuenow={Math.round(progress * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={next ? `Progress to ${next.name}` : 'Max tier reached'}
        >
          <span className="hud-bar-fill" style={{ transform: `scaleX(${progress})` }} />
        </div>
        {next && <span className="hud-next-tier">{next.name}</span>}
      </div>

      <p className="hud-next">
        {next
          ? `${(next.min - profile.xp).toLocaleString()} XP to ${next.name}`
          : 'Max tier reached — G.O.A.T.'}
        {' · '}
        {profile.solved}/{profile.played} solved
      </p>

      <div className="hud-badges" aria-label="Achievements">
        {BADGES.map((b) => (
          <span
            key={b.id}
            className={`hud-badge ${earned.has(b.id) ? 'on icon-in' : ''}`}
            title={`${b.name} — ${b.desc}`}
          >
            {b.icon}
          </span>
        ))}
      </div>
    </div>
  );
}
