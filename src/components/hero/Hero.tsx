import { useCallback, useEffect, useRef, useState } from 'react';
import { statlines } from '../../../data/statlines';
import { StatCard } from '../card/StatCard';
import { Baseball, Basketball, Football } from './SportBalls';
import { useGameProfile } from '../../hooks/useGameProfile';
import { isCorrect } from '../../lib/statline';
import { tierForXp } from '../../lib/profile';
import './hero.css';

const MARQUEE = statlines.filter((e) => e.difficulty === 'easy');
const HERO_MAX_GUESSES = 3;
const ROTATE_MS = 3000;

const TICKER_ITEMS = [
  { text: 'JUDGE 62 HR — 2022', status: 'verified' },
  { text: '“MAHOMES RAN FOR 286 YDS” — FABRICATED BY A CHATBOT', status: 'killed' },
  { text: 'OHTANI 54 HR / 59 SB — 2024', status: 'verified' },
  { text: 'WESTBROOK 31.6 / 10.7 / 10.4 — 2016-17', status: 'verified' },
  { text: '“TROUT HAS 500 CAREER HR” — UNSUPPORTED, STRUCK', status: 'killed' },
  { text: 'MEGATRON 1,964 REC YDS — 2012', status: 'verified' },
  { text: 'CURRY 45.4 3P% — 2015-16', status: 'verified' },
] as const;

type HeroStatus = 'idle' | 'playing' | 'won' | 'lost';

export function Hero() {
  const { profile, recordRound } = useGameProfile();
  const { tier } = tierForXp(profile.xp);

  const [idx, setIdx] = useState(() =>
    MARQUEE.length ? Math.floor(Date.now() / 86_400_000) % MARQUEE.length : 0,
  );
  const [status, setStatus] = useState<HeroStatus>('idle');
  const [revealed, setRevealed] = useState(false);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [input, setInput] = useState('');
  const [shake, setShake] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const entry = MARQUEE[idx] ?? statlines[0];

  // Auto-rotating showcase while idle: front → flip to reveal → next card.
  useEffect(() => {
    if (status !== 'idle' || MARQUEE.length === 0) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setTimeout(() => {
      if (!revealed) {
        setRevealed(true);
      } else {
        setRevealed(false);
        setIdx((i) => (i + 1) % MARQUEE.length);
      }
    }, ROTATE_MS);
    return () => window.clearTimeout(t);
  }, [status, revealed]);

  const engage = useCallback(() => {
    setStatus((s) => {
      if (s !== 'idle') return s;
      setRevealed(false);
      setGuesses([]);
      return 'playing';
    });
  }, []);

  const submit = useCallback(() => {
    if (status !== 'playing' || !input.trim()) return;
    const guess = input.trim();
    setInput('');
    const nextGuesses = [...guesses, guess];
    const solved = isCorrect(guess, entry);

    if (solved || nextGuesses.length >= HERO_MAX_GUESSES) {
      setGuesses(nextGuesses);
      setRevealed(true);
      setStatus(solved ? 'won' : 'lost');
      recordRound({
        solved,
        guessesUsed: nextGuesses.length,
        sport: entry.sport,
        difficulty: entry.difficulty,
        timed: false,
        points: solved ? 100 : 0,
        isDaily: false,
        today: '',
      });
      if (!solved) return;
      return;
    }
    setShake(true);
    window.setTimeout(() => setShake(false), 450);
    setGuesses(nextGuesses);
  }, [status, input, guesses, entry, recordRound]);

  const another = useCallback(() => {
    setIdx((i) => (i + 1) % MARQUEE.length);
    setRevealed(false);
    setGuesses([]);
    setStatus('playing');
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }, []);

  const ticker = [...TICKER_ITEMS, ...TICKER_ITEMS];

  return (
    <header className="hero">
      <div className="hero-atmos" aria-hidden="true" />
      <div className="hero-grain" aria-hidden="true" />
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

      <div className="hero-stage">
        <div className="glass-strong hero-frame" aria-hidden="true" />

        <div className="hero-stage-inner">
          <div className="hero-copy">
            <div className="hero-balls rise" style={{ animationDelay: '260ms' }} aria-hidden="true">
              <span className="hero-ball"><Basketball size={32} /></span>
              <span className="hero-ball"><Football size={32} /></span>
              <span className="hero-ball"><Baseball size={32} /></span>
            </div>

            <h1 className="hero-title rise" style={{ animationDelay: '360ms' }}>
              Guess the player.
              <br />
              <span className="hero-title-accent">Trust the numbers.</span>
            </h1>

            <p className="hero-sub rise" style={{ animationDelay: '480ms' }}>
              A real season stat line — NBA, NFL, or MLB — and four guesses to name the player.
              Streaks, ranks, badges. Every number is{' '}
              <strong className="v">pulled straight from the source</strong>, never made up.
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
              <span className="hero-mode-note">· streaks · XP · badges · timed</span>
            </p>
          </div>

          <div className="hero-cluster rise" style={{ animationDelay: '520ms' }}>
            <div className="glass-card float-card float-streak">
              <span className={`hud-flame ${profile.currentStreak > 0 ? 'lit' : ''}`}>🔥</span>
              <span className="float-value">{profile.currentStreak}</span>
              <span className="float-label">day streak</span>
            </div>
            <div className="glass-card float-card float-tier">
              <span className="float-value">{tier.name}</span>
              <span className="float-label">{profile.xp.toLocaleString()} XP</span>
            </div>
            <div className="glass-card float-card float-badges">
              <span className="float-value">🏅 {profile.badges.length}/8</span>
              <span className="float-label">badges</span>
            </div>

            <button
              type="button"
              className="hero-card-btn"
              onClick={engage}
              aria-label="Play this card"
            >
              <StatCard
                sport={entry.sport}
                season={entry.season}
                line={entry.line}
                revealed={revealed}
                player={entry.player}
                team={entry.team}
                position={entry.position}
                jersey={entry.jersey}
              />
            </button>

            <div className="hero-play glass-card">
              {status === 'idle' && (
                <p className="hero-play-hint label">▸ auto-rotating — tap in to play this one</p>
              )}
              {status === 'playing' && (
                <form
                  className={`hero-form ${shake ? 'shake' : ''}`}
                  onSubmit={(e) => {
                    e.preventDefault();
                    submit();
                  }}
                >
                  <input
                    ref={inputRef}
                    className="hero-guess-input"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={`Who is this? (${HERO_MAX_GUESSES - guesses.length} left)`}
                    maxLength={40}
                    autoComplete="off"
                    aria-label="Your guess"
                  />
                  <button className="hero-guess-go" disabled={!input.trim()}>
                    Guess
                  </button>
                </form>
              )}
              {status === 'idle' && (
                <form
                  onSubmit={(e) => e.preventDefault()}
                  onFocus={engage}
                  className="hero-form"
                >
                  <input
                    className="hero-guess-input"
                    placeholder="Guess the player…"
                    aria-label="Start guessing"
                  />
                  <button type="button" className="hero-guess-go" onClick={engage}>
                    Play
                  </button>
                </form>
              )}
              {guesses.length > 0 && (
                <div className="hero-guess-chips">
                  {guesses.map((g, i) => (
                    <span key={i} className={isCorrect(g, entry) ? 'right' : 'wrong'}>
                      {g}
                    </span>
                  ))}
                </div>
              )}
              {(status === 'won' || status === 'lost') && (
                <div className="hero-result">
                  <p>
                    {status === 'won' ? '✓ Nice — ' : '✕ That was '}
                    <strong>{entry.player}</strong>, {entry.season}.
                  </p>
                  <div className="hero-result-actions">
                    <button className="hero-guess-go" onClick={another}>
                      Try another →
                    </button>
                    <a className="hero-result-link" href="#/play">
                      Full game →
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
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
