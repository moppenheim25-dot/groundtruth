import { BADGES, tierForXp, type GameProfile } from '../../lib/profile';

interface ProfileHudProps {
  profile: GameProfile;
}

export function ProfileHud({ profile }: ProfileHudProps) {
  const { tier, next, progress } = tierForXp(profile.xp);
  const earned = new Set(profile.badges);

  return (
    <div className="hud">
      <div className="hud-row">
        <div className="hud-tier">
          <span className="hud-tier-name">{tier.name}</span>
          <span className="hud-points">{profile.xp.toLocaleString()} XP</span>
        </div>
        <div className="hud-streak" title={`Best streak: ${profile.bestStreak}`}>
          <span className={`hud-flame ${profile.currentStreak > 0 ? 'lit' : ''}`}>🔥</span>
          <span className="hud-streak-n">{profile.currentStreak}</span>
          <span className="hud-streak-label">day streak</span>
        </div>
      </div>

      <div className="hud-bar" role="progressbar" aria-valuenow={Math.round(progress * 100)}>
        <span className="hud-bar-fill" style={{ transform: `scaleX(${progress})` }} />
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
            className={`hud-badge ${earned.has(b.id) ? 'on' : ''}`}
            title={`${b.name} — ${b.desc}`}
          >
            {b.icon}
          </span>
        ))}
      </div>
    </div>
  );
}
