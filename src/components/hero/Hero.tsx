import './hero.css';

interface HeroProps {
  onWatchDemo: () => void;
}

const TICKER_ITEMS = [
  { text: 'JUDGE 58 HR — 2024', status: 'verified' },
  { text: '“MAHOMES RAN FOR 286 YDS” — FABRICATED BY A CHATBOT', status: 'killed' },
  { text: 'OHTANI 54 HR / 59 SB — 2024', status: 'verified' },
  { text: 'DODGERS 98 W — 2024', status: 'verified' },
  { text: '“TROUT HAS 500 CAREER HR” — UNSUPPORTED, STRUCK', status: 'killed' },
  { text: 'SKUBAL 2.39 ERA — 2024', status: 'verified' },
  { text: 'WITT JR. 211 H — 2024', status: 'verified' },
  { text: '“ACUÑA HIT .350 IN 2023” — CORRECTED TO .337', status: 'flag' },
] as const;

export function Hero({ onWatchDemo }: HeroProps) {
  const ticker = [...TICKER_ITEMS, ...TICKER_ITEMS];
  return (
    <header className="hero">
      <div className="hero-scanlines" aria-hidden="true" />

      <nav className="hero-nav" aria-label="Main navigation">
        <span className="hero-wordmark rise" style={{ animationDelay: '0ms' }}>
          Ground<em>Truth</em>
        </span>
        <div className="hero-nav-links">
          <a className="rise" style={{ animationDelay: '100ms' }} href="#game">
            Play
          </a>
          <a className="rise" style={{ animationDelay: '150ms' }} href="#console">
            Demo
          </a>
          <a className="rise" style={{ animationDelay: '180ms' }} href="#method">
            Method
          </a>
          <a className="rise" style={{ animationDelay: '240ms' }} href="#eval">
            Eval
          </a>
          <a
            className="glass-pill hero-nav-cta rise"
            style={{ animationDelay: '300ms' }}
            href="https://github.com/YOUR_GITHUB/groundtruth"
            target="_blank"
            rel="noreferrer"
          >
            GitHub ↗
          </a>
        </div>
      </nav>

      <div className="hero-main">
        <p className="label rise" style={{ animationDelay: '350ms' }}>
          <span className="live-dot" aria-hidden="true" /> Sports AI · every number source-checked
        </p>
        <h1 className="hero-title rise" style={{ animationDelay: '450ms' }}>
          AI that can’t
          <br />
          <span className="hero-title-accent">make stats up.</span>
        </h1>
        <p className="hero-sub rise" style={{ animationDelay: '580ms' }}>
          Chatbots invented Super Bowl scores that never happened. GroundTruth is a baseball
          agent that traces every stat in its answer back to a raw MLB Stats API payload —{' '}
          <strong className="v">verified</strong>, <strong className="c">corrected</strong>, or{' '}
          <strong className="k">struck out</strong> before you ever see it.
        </p>
        <div className="hero-ctas">
          <button
            className="hero-cta-primary rise"
            style={{ animationDelay: '700ms' }}
            onClick={onWatchDemo}
          >
            ▶ Play StatLine
          </button>
          <a
            className="glass-pill hero-cta-secondary rise"
            style={{ animationDelay: '780ms' }}
            href="#method"
          >
            How it works
          </a>
        </div>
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
