import { statlines } from '../../../data/statlines';
import { StatCard } from '../card/StatCard';
import { Baseball, Basketball, Football } from './SportBalls';
import './hero.css';

const TICKER_ITEMS = [
  { text: 'JUDGE 62 HR — 2022', status: 'verified' },
  { text: '“MAHOMES RAN FOR 286 YDS” — FABRICATED BY A CHATBOT', status: 'killed' },
  { text: 'OHTANI 54 HR / 59 SB — 2024', status: 'verified' },
  { text: 'WESTBROOK 31.6 / 10.7 / 10.4 — 2016-17', status: 'verified' },
  { text: '“TROUT HAS 500 CAREER HR” — UNSUPPORTED, STRUCK', status: 'killed' },
  { text: 'MEGATRON 1,964 REC YDS — 2012', status: 'verified' },
  { text: 'CURRY 45.4 3P% — 2015-16', status: 'verified' },
  { text: '“ACUÑA HIT .350 IN 2023” — CORRECTED TO .337', status: 'flag' },
] as const;

// A real, verified card for the hero teaser — flips to reveal on hover.
const TEASER =
  statlines.find((e) => e.sport === 'nba' && e.difficulty === 'easy') ?? statlines[0];

export function Hero() {
  const ticker = [...TICKER_ITEMS, ...TICKER_ITEMS];
  return (
    <header className="hero">
      <div className="hero-scanlines" aria-hidden="true" />

      <nav className="hero-nav" aria-label="Main navigation">
        <span className="hero-wordmark rise" style={{ animationDelay: '0ms' }}>
          Ground<em>Truth</em>
        </span>
        <div className="hero-nav-links">
          <a className="rise" style={{ animationDelay: '100ms' }} href="#/play">
            Play
          </a>
          <a className="rise" style={{ animationDelay: '150ms' }} href="#engine">
            The engine
          </a>
          <a
            className="glass-pill hero-nav-cta rise"
            style={{ animationDelay: '240ms' }}
            href="https://github.com/YOUR_GITHUB/groundtruth"
            target="_blank"
            rel="noreferrer"
          >
            GitHub ↗
          </a>
        </div>
      </nav>

      <div className="hero-grid">
        <div className="hero-copy">
          <div className="hero-balls rise" style={{ animationDelay: '260ms' }} aria-hidden="true">
            <span className="hero-ball"><Basketball size={34} /></span>
            <span className="hero-ball"><Football size={34} /></span>
            <span className="hero-ball"><Baseball size={34} /></span>
          </div>

          <h1 className="hero-title rise" style={{ animationDelay: '360ms' }}>
            Guess the player.
            <br />
            <span className="hero-title-accent">Trust the numbers.</span>
          </h1>

          <p className="hero-sub rise" style={{ animationDelay: '480ms' }}>
            A daily sports card drops a real season stat line — NBA, NFL, or MLB — and you get four
            guesses to name the player. Build streaks, climb the ranks, chase badges. Every number
            is <strong className="v">pulled straight from the source</strong>, never made up.
          </p>

          <div className="hero-ctas">
            <a className="hero-cta-primary rise" style={{ animationDelay: '600ms' }} href="#/play">
              ▶ Play StatLine
            </a>
            <a
              className="glass-pill hero-cta-secondary rise"
              style={{ animationDelay: '680ms' }}
              href="#engine"
            >
              See how it stays honest
            </a>
          </div>

          <p className="hero-modes rise" style={{ animationDelay: '760ms' }}>
            <span className="hero-mode easy">Easy</span>
            <span className="hero-mode hard">Hard</span>
            <span className="hero-mode expert">Expert</span>
            <span className="hero-mode-note">· streaks · XP · badges · timed mode</span>
          </p>
        </div>

        <div className="hero-card rise" style={{ animationDelay: '520ms' }}>
          {TEASER && (
            <StatCard
              sport={TEASER.sport}
              season={TEASER.season}
              line={TEASER.line}
              revealed={false}
              revealOnHover
              player={TEASER.player}
              team={TEASER.team}
              position={TEASER.position}
              jersey={TEASER.jersey}
            />
          )}
          <span className="hero-card-hint label">hover to reveal</span>
        </div>
      </div>

      <div className="hero-ticker rise" style={{ animationDelay: '880ms' }} aria-hidden="true">
        <div className="hero-ticker-track">
          {ticker.map((item, i) => (
            <span key={i} className={`hero-ticker-item ${item.status}`}>
              {item.text}
            </span>
          ))}
        </div>
      </div>
    </header>
  );
}
