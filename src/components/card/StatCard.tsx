import { useRef, type PointerEvent } from 'react';
import type { Sport, StatCell } from '@shared/types';
import './card.css';

interface StatCardProps {
  sport: Sport;
  season: string;
  line: StatCell[];
  revealed: boolean;
  player?: string;
  team?: string | null;
  position?: string | null;
  jersey?: string | null;
  /** Hero teaser: flip to the reveal side on hover instead of on solve. */
  revealOnHover?: boolean;
  /** Revealed by a *correct* guess — plays the shimmer-sweep + pop reward. */
  solved?: boolean;
}

const SPORT_LABEL: Record<Sport, string> = { nba: 'NBA', nfl: 'NFL', mlb: 'MLB' };

export function StatCard({
  sport,
  season,
  line,
  revealed,
  player,
  team,
  position,
  jersey,
  revealOnHover = false,
  solved = false,
}: StatCardProps) {
  const tiltRef = useRef<HTMLDivElement>(null);
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (reduced) return;
    const el = tiltRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    el.style.setProperty('--ry', `${(px - 0.5) * 15}deg`);
    el.style.setProperty('--rx', `${(0.5 - py) * 15}deg`);
    el.style.setProperty('--mx', `${px * 100}%`);
    el.style.setProperty('--my', `${py * 100}%`);
  };

  const onLeave = () => {
    const el = tiltRef.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };

  const faces = (
    <>
      <div className="card-face card-front">
        <div className="card-holo" aria-hidden="true" />
        <div className="card-glare" aria-hidden="true" />
        <header className="card-head">
          <span className="card-sport">{SPORT_LABEL[sport]}</span>
          <span className="card-season">{season}</span>
        </header>
        <span className="card-qmark" aria-hidden="true">
          ?
        </span>
        <div className="card-stats">
          {line.map((c) => (
            <div key={c.label} className="card-stat">
              <span className="card-stat-value">{c.value}</span>
              <span className="card-stat-label">{c.label}</span>
            </div>
          ))}
        </div>
        <footer className="card-foot">Mystery player</footer>
      </div>

      <div className="card-face card-back">
        <div className="card-holo" aria-hidden="true" />
        <div className="card-glare" aria-hidden="true" />
        <div className="card-back-inner">
          {jersey && <span className="card-jersey">#{jersey}</span>}
          <h3 className="card-name">{player}</h3>
          <p className="card-meta">{[team, position].filter(Boolean).join(' · ')}</p>
          <p className="card-season-back">
            {SPORT_LABEL[sport]} · {season}
          </p>
        </div>
      </div>
    </>
  );

  return (
    <div
      className={`card-scene ${revealOnHover ? 'hoverflip' : ''} ${solved ? 'solved' : ''}`.trim()}
      data-sport={sport}
    >
      <div className="card-tilt" ref={tiltRef} onPointerMove={onMove} onPointerLeave={onLeave}>
        <div className={`card-flip ${revealed ? 'flipped' : ''}`}>{faces}</div>
      </div>
    </div>
  );
}
