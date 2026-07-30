import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { statlines } from '../../../data/statlines';
import { NeatBackground } from './NeatBackground';
import { DynamicButton } from '../ui/DynamicButton';
import { useGameProfile } from '../../hooks/useGameProfile';
import { isCorrect } from '../../lib/statline';
import { tierForXp } from '../../lib/profile';
import type { Sport } from '@shared/types';
import './hero.css';

const MARQUEE = statlines.filter((e) => e.difficulty === 'easy');
const HERO_MAX_GUESSES = 3;
const ROTATE_MS = 4200;
const SPORT_LABEL: Record<Sport, string> = { nba: 'NBA', nfl: 'NFL', mlb: 'MLB' };

type HeroStatus = 'idle' | 'playing' | 'won' | 'lost';

export function Hero() {
  const { profile, recordRound } = useGameProfile();
  const { tier } = tierForXp(profile.xp);

  const [idx, setIdx] = useState(() =>
    MARQUEE.length ? Math.floor(Date.now() / 86_400_000) % MARQUEE.length : 0,
  );
  const [status, setStatus] = useState<HeroStatus>('idle');
  const [guesses, setGuesses] = useState<string[]>([]);
  const [input, setInput] = useState('');
  const [shake, setShake] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const entry = MARQUEE[idx] ?? statlines[0];

  // Auto-rotate the mystery stat line while idle.
  useEffect(() => {
    if (status !== 'idle' || MARQUEE.length === 0) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setTimeout(() => setIdx((i) => (i + 1) % MARQUEE.length), ROTATE_MS);
    return () => window.clearTimeout(t);
  }, [status, idx]);

  const engage = useCallback(() => {
    setStatus((s) => {
      if (s !== 'idle') return s;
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
      return;
    }
    setShake(true);
    window.setTimeout(() => setShake(false), 450);
    setGuesses(nextGuesses);
  }, [status, input, guesses, entry, recordRound]);

  const another = useCallback(() => {
    setIdx((i) => (i + 1) % MARQUEE.length);
    setGuesses([]);
    setStatus('playing');
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }, []);

  const revealed = status === 'won' || status === 'lost';

  return (
    <header className="hero">
      <NeatBackground />
      <div className="hero-fade" aria-hidden="true" />

      <nav className="hero-nav" aria-label="Main navigation">
        <span className="hero-wordmark rise" style={{ animationDelay: '0ms' }}>
          Ground<em>Truth</em>
        </span>
        <div className="hero-nav-links">
          <a className="rise" style={{ animationDelay: '90ms' }} href="#/play">
            Play
          </a>
          <a className="rise" style={{ animationDelay: '140ms' }} href="#engine">
            The engine
          </a>
          <a
            className="glass-pill hero-nav-cta rise"
            style={{ animationDelay: '210ms' }}
            href="https://github.com/YOUR_GITHUB/groundtruth"
            target="_blank"
            rel="noreferrer"
          >
            GitHub ↗
          </a>
        </div>
      </nav>

      <div className="hero-inner">
        <p className="hero-kicker rise" style={{ animationDelay: '260ms' }}>
          NBA · NFL · MLB — one mystery player, four guesses
        </p>

        <h1 className="hero-title rise" style={{ animationDelay: '340ms' }}>
          Guess the player.
          <br />
          Trust the numbers.
        </h1>

        <div className="hero-statline glass-strong rise" style={{ animationDelay: '460ms' }}>
          <div className="hero-statline-head">
            <span className="label">
              {SPORT_LABEL[entry.sport]} · {entry.season}
            </span>
            <span className="label hero-statline-status">
              {status === 'idle' ? '▸ auto-rotating' : revealed ? 'revealed' : 'your move'}
            </span>
          </div>

          <div className="hero-stats" key={entry.id}>
            {entry.line.slice(0, 5).map((c, i) => (
              <div className="hero-stat" style={{ animationDelay: `${i * 70}ms` }} key={c.label}>
                <span className="hero-stat-value">{c.value}</span>
                <span className="hero-stat-label">{c.label}</span>
              </div>
            ))}
          </div>

          <div className="hero-reveal-name" aria-live="polite">
            {revealed ? (
              <span>
                {status === 'won' ? '✓ ' : ''}
                {entry.player}
              </span>
            ) : (
              <span className="hero-reveal-placeholder">? ? ?</span>
            )}
          </div>

          {!revealed ? (
            <form
              className={`hero-form ${shake ? 'shake' : ''}`}
              onSubmit={(e) => {
                e.preventDefault();
                if (status === 'idle') {
                  engage();
                } else {
                  submit();
                }
              }}
            >
              <input
                ref={inputRef}
                className="hero-guess-input"
                value={input}
                onFocus={engage}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  status === 'idle'
                    ? 'Type a name to lock this one in…'
                    : `Who put up this line? (${HERO_MAX_GUESSES - guesses.length} left)`
                }
                maxLength={40}
                autoComplete="off"
                aria-label="Your guess"
              />
              <button className="hero-guess-go" type="submit" disabled={status === 'playing' && !input.trim()}>
                {status === 'idle' ? 'Play' : 'Guess'}
              </button>
            </form>
          ) : (
            <div className="hero-result">
              <p>
                {status === 'won'
                  ? `Nailed it in ${guesses.length}.`
                  : `That was ${entry.player}, ${entry.season}.`}
              </p>
              <div className="hero-result-actions">
                <DynamicButton variant="secondary" text="Try another" onClick={another} />
                <a className="hero-result-link" href="#/play">
                  Full game →
                </a>
              </div>
            </div>
          )}

          {guesses.length > 0 && !revealed && (
            <div className="hero-guess-chips">
              {guesses.map((g, i) => (
                <span key={i} className="wrong">
                  {g}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="hero-progress rise" style={{ animationDelay: '600ms' }}>
          <span className="glass-pill hero-chip">
            <span className={profile.currentStreak > 0 ? 'lit' : ''}>🔥</span> {profile.currentStreak} day streak
          </span>
          <span className="glass-pill hero-chip">
            {tier.name} · {profile.xp.toLocaleString()} XP
          </span>
          <span className="glass-pill hero-chip">🏅 {profile.badges.length}/8 badges</span>
          <DynamicButton
            variant="primary"
            text="Play StatLine"
            icon={<ArrowRight size={15} aria-hidden="true" />}
            onClick={() => {
              window.location.hash = '/play';
            }}
          />
        </div>
      </div>

      <a className="hero-scrollcue" href="#engine" aria-label="Scroll to how it works">
        <span>how it stays honest</span>
        <span className="hero-scrollcue-arrow">↓</span>
      </a>
    </header>
  );
}
