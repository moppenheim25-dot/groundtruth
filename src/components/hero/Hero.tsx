import { Baseball, Basketball, Football } from './SportBalls';
import './hero.css';

const TICKER_ITEMS = [
  { text: 'JUDGE 58 HR — 2024', status: 'verified' },
  { text: '“MAHOMES RAN FOR 286 YDS” — FABRICATED BY A CHATBOT', status: 'killed' },
  { text: 'OHTANI 54 HR / 59 SB — 2024', status: 'verified' },
  { text: 'WESTBROOK 31.6 / 10.7 / 10.4 — 2016-17', status: 'verified' },
  { text: '“TROUT HAS 500 CAREER HR” — UNSUPPORTED, STRUCK', status: 'killed' },
  { text: 'MEGATRON 1,964 REC YDS — 2012', status: 'verified' },
  { text: 'CURRY 45.4 3P% — 2015-16', status: 'verified' },
  { text: '“ACUÑA HIT .350 IN 2023” — CORRECTED TO .337', status: 'flag' },
] as const;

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
          <a className="rise" style={{ animationDelay: '150ms' }} href="#console">
            Agent
          </a>
          <a className="rise" style={{ animationDelay: '200ms' }} href="#method">
            Method
          </a>
          <a
            className="glass-pill hero-nav-cta rise"
            style={{ animationDelay: '280ms' }}
            href="https://github.com/YOUR_GITHUB/groundtruth"
            target="_blank"
            rel="noreferrer"
          >
            GitHub ↗
          </a>
        </div>
      </nav>

      <div className="hero-main">
        <div className="hero-balls rise" style={{ animationDelay: '320ms' }} aria-hidden="true">
          <span className="hero-ball"><Basketball /></span>
          <span className="hero-ball"><Football /></span>
          <span className="hero-ball"><Baseball /></span>
        </div>

        <h1 className="hero-title rise" style={{ animationDelay: '420ms' }}>
          Guess the player.
          <br />
          <span className="hero-title-accent">Trust the numbers.</span>
        </h1>

        <p className="hero-sub rise" style={{ animationDelay: '550ms' }}>
          StatLine drops a real season stat line — NBA, NFL, or MLB — and gives you four guesses
          to name the player. Every number is pulled straight from the source, because this site
          runs on one rule: <strong className="v">no stat goes unverified</strong>.
        </p>

        <div className="hero-ctas">
          <a
            className="hero-cta-primary rise"
            style={{ animationDelay: '660ms' }}
            href="#/play"
          >
            ▶ Play StatLine
          </a>
          <a
            className="glass-pill hero-cta-secondary rise"
            style={{ animationDelay: '740ms' }}
            href="#console"
          >
            See the AI verify stats
          </a>
        </div>

        <p className="hero-modes rise" style={{ animationDelay: '820ms' }}>
          <span className="hero-mode easy">Easy · household names</span>
          <span className="hero-mode hard">Hard · tougher hints</span>
          <span className="hero-mode expert">Expert · deep cuts</span>
        </p>
      </div>

      <div className="hero-ticker rise" style={{ animationDelay: '900ms' }} aria-hidden="true">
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
