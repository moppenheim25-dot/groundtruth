import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { statlines } from '../../../data/statlines';
import { StatCard } from '../card/StatCard';
import { ProfileHud } from './ProfileHud';
import { BadgeToast } from './BadgeToast';
import { useGameProfile } from '../../hooks/useGameProfile';
import { dateKey } from '../../lib/profile';
import type { Difficulty, Sport, StatLineEntry } from '@shared/types';
import './game.css';

const MAX_GUESSES = 4;
const TIMED_SECONDS = 30;

const SPORTS: Array<{ key: Sport | 'all'; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'nba', label: 'NBA' },
  { key: 'nfl', label: 'NFL' },
  { key: 'mlb', label: 'MLB' },
];
const DIFFICULTIES: Array<{ key: Difficulty; label: string; points: number; blurb: string }> = [
  { key: 'easy', label: 'Easy', points: 100, blurb: 'Household names' },
  { key: 'hard', label: 'Hard', points: 250, blurb: 'Tougher hints' },
  { key: 'expert', label: 'Expert', points: 500, blurb: 'Deep cuts' },
];
const GUESS_MULTIPLIER = [2, 1.5, 1.2, 1] as const;
const GRADES = ['A+', 'A', 'B', 'C'] as const;

function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isCorrect(guess: string, entry: StatLineEntry): boolean {
  const g = normalize(guess);
  if (!g) return false;
  if (entry.aliases.some((a) => normalize(a) === g)) return true;
  const full = normalize(entry.player);
  if (g === full) return true;
  const lastName = full.split(' ').at(-1) ?? '';
  return g === lastName && lastName.length >= 4;
}

function hintLadder(entry: StatLineEntry, difficulty: Difficulty): string[] {
  const initial = `Last name starts with “${(entry.player.split(' ').at(-1) ?? '?')[0]}”`;
  const jersey = entry.jersey ? `Wore #${entry.jersey}` : initial;
  const position = entry.position ? `Position: ${entry.position}` : jersey;
  const team = entry.team ? `Team that season: ${entry.team}` : position;
  const ai = entry.aiHints?.[0];
  switch (difficulty) {
    case 'easy':
      return [team, position, ai ?? initial];
    case 'hard':
      return [position, jersey, ai ?? team];
    case 'expert':
      return [jersey, position, ai ?? initial];
  }
}

function dayNumber(): number {
  return Math.floor(Date.now() / 86_400_000);
}

function hoursToMidnight(): string {
  const now = new Date();
  const mid = new Date(now);
  mid.setHours(24, 0, 0, 0);
  const mins = Math.round((mid.getTime() - now.getTime()) / 60_000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

type Mode = 'daily' | 'endless';
type Status = 'playing' | 'won' | 'lost';

export function StatLineGame() {
  const { profile, recordRound, pendingBadges, dismissBadge } = useGameProfile();

  const [mode, setMode] = useState<Mode>('daily');
  const [sport, setSport] = useState<Sport | 'all'>('all');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [timed, setTimed] = useState(false);
  const [cursor, setCursor] = useState(0);

  const [guesses, setGuesses] = useState<string[]>([]);
  const [status, setStatus] = useState<Status>('playing');
  const [input, setInput] = useState('');
  const [shake, setShake] = useState(false);
  const [copied, setCopied] = useState(false);
  const [timeLeft, setTimeLeft] = useState(TIMED_SECONDS);
  const inputRef = useRef<HTMLInputElement>(null);

  const todayKey = dateKey();

  const endlessPool = useMemo(
    () =>
      statlines.filter(
        (e) => e.difficulty === difficulty && (sport === 'all' || e.sport === sport),
      ),
    [difficulty, sport],
  );

  const entry: StatLineEntry | null = useMemo(() => {
    if (statlines.length === 0) return null;
    if (mode === 'daily') return statlines[dayNumber() % statlines.length];
    if (endlessPool.length === 0) return null;
    return endlessPool[((dayNumber() % endlessPool.length) + cursor) % endlessPool.length];
  }, [mode, endlessPool, cursor]);

  const dailyDoneToday = mode === 'daily' && profile.lastDailyDate === todayKey && status === 'playing';
  const activeDifficulty = mode === 'daily' && entry ? entry.difficulty : difficulty;
  const diffMeta = DIFFICULTIES.find((d) => d.key === activeDifficulty) ?? DIFFICULTIES[0];
  const isTimed = mode === 'endless' && timed;

  const resetRound = useCallback(() => {
    setGuesses([]);
    setStatus('playing');
    setInput('');
    setCopied(false);
    setTimeLeft(TIMED_SECONDS);
  }, []);

  useEffect(() => {
    resetRound();
  }, [mode, sport, difficulty, timed, cursor, resetRound]);

  const finish = useCallback(
    (won: boolean, finalGuesses: string[], earnedPoints: number) => {
      if (!entry) return;
      recordRound({
        solved: won,
        guessesUsed: finalGuesses.length,
        sport: entry.sport,
        difficulty: entry.difficulty,
        timed: isTimed,
        points: earnedPoints,
        isDaily: mode === 'daily',
        today: todayKey,
      });
    },
    [entry, isTimed, mode, todayKey, recordRound],
  );

  // Timed countdown (endless only)
  useEffect(() => {
    if (!isTimed || status !== 'playing' || dailyDoneToday) return;
    if (timeLeft <= 0) {
      setStatus('lost');
      finish(false, guesses, 0);
      return;
    }
    const t = window.setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [isTimed, status, timeLeft, dailyDoneToday, guesses, finish]);

  const submit = useCallback(() => {
    if (!entry || status !== 'playing' || !input.trim()) return;
    const guess = input.trim();
    setInput('');
    const nextGuesses = [...guesses, guess];

    if (isCorrect(guess, entry)) {
      const base = Math.round(diffMeta.points * (GUESS_MULTIPLIER[nextGuesses.length - 1] ?? 1));
      const bonus = isTimed ? timeLeft * 5 : 0;
      setGuesses(nextGuesses);
      setStatus('won');
      finish(true, nextGuesses, base + bonus);
      return;
    }

    setShake(true);
    window.setTimeout(() => setShake(false), 450);
    setGuesses(nextGuesses);
    if (nextGuesses.length >= MAX_GUESSES) {
      setStatus('lost');
      finish(false, nextGuesses, 0);
    }
  }, [entry, status, input, guesses, diffMeta.points, isTimed, timeLeft, finish]);

  const next = useCallback(() => {
    setCursor((c) => c + 1);
    inputRef.current?.focus();
  }, []);

  const earned =
    status === 'won'
      ? Math.round(diffMeta.points * (GUESS_MULTIPLIER[guesses.length - 1] ?? 1)) +
        (isTimed ? timeLeft * 5 : 0)
      : 0;
  const grade = status === 'won' ? (GRADES[guesses.length - 1] ?? 'C') : status === 'lost' ? 'F' : null;

  const share = useCallback(() => {
    if (!entry) return;
    const squares =
      guesses.map((g) => (isCorrect(g, entry) ? '🟩' : '🟥')).join('') || '🟥'.repeat(MAX_GUESSES);
    const score = status === 'won' ? `${guesses.length}/${MAX_GUESSES}` : `X/${MAX_GUESSES}`;
    const tag = mode === 'daily' ? 'Daily' : `${diffMeta.label}${isTimed ? ' · Timed' : ''}`;
    const text = `StatLine ${entry.sport.toUpperCase()} · ${tag} — ${entry.season} mystery player — ${score} ${squares}${grade ? ` · ${grade}` : ''}\nEvery stat verified at the source. Beat me: `;
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  }, [entry, guesses, status, grade, mode, diffMeta.label, isTimed]);

  const hints =
    entry && status === 'playing' && !dailyDoneToday
      ? hintLadder(entry, activeDifficulty).slice(0, guesses.length)
      : [];
  const revealed = status !== 'playing' || dailyDoneToday;

  return (
    <section id="game" className="game" aria-label="StatLine guessing game">
      <BadgeToast badges={pendingBadges} onDismiss={dismissBadge} />

      <div className="game-head">
        <h2>StatLine</h2>
        <p className="game-sub">
          One season. One player. Four guesses. Every number was pulled from ESPN at build time —
          never hand-typed
          {entry ? (
            <>
              {' '}
              (<a href={entry.source} target="_blank" rel="noreferrer">receipt</a>)
            </>
          ) : null}
          .
        </p>
      </div>

      <ProfileHud profile={profile} />

      <div className="game-modes" role="tablist" aria-label="Game mode">
        <button
          role="tab"
          aria-selected={mode === 'daily'}
          className={`game-mode ${mode === 'daily' ? 'on' : ''}`}
          onClick={() => setMode('daily')}
        >
          Daily
        </button>
        <button
          role="tab"
          aria-selected={mode === 'endless'}
          className={`game-mode ${mode === 'endless' ? 'on' : ''}`}
          onClick={() => setMode('endless')}
        >
          Endless
        </button>
      </div>

      {mode === 'endless' && (
        <>
          <div className="game-picker" role="tablist" aria-label="Sport">
            {SPORTS.map((s) => (
              <button
                key={s.key}
                role="tab"
                aria-selected={sport === s.key}
                className={`game-chip-btn ${sport === s.key ? 'on' : ''}`}
                onClick={() => setSport(s.key)}
              >
                {s.label}
              </button>
            ))}
            <button
              className={`game-chip-btn timed ${timed ? 'on' : ''}`}
              onClick={() => setTimed((v) => !v)}
              aria-pressed={timed}
            >
              ⏱ Timed
            </button>
          </div>
          <div className="game-difficulties" role="tablist" aria-label="Difficulty">
            {DIFFICULTIES.map((d) => (
              <button
                key={d.key}
                role="tab"
                aria-selected={difficulty === d.key}
                className={`game-diff ${d.key} ${difficulty === d.key ? 'on' : ''}`}
                onClick={() => setDifficulty(d.key)}
              >
                <span className="game-diff-label">{d.label}</span>
                <span className="game-diff-blurb">
                  {d.blurb} · {d.points}
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      {!entry ? (
        <p className="game-sub">No cards for this combination — try another mode.</p>
      ) : (
        <div className="game-play">
          <div className="game-card-col">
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
            {isTimed && status === 'playing' && !dailyDoneToday && (
              <div className={`game-timer ${timeLeft <= 8 ? 'low' : ''}`}>
                <span className="game-timer-n">{timeLeft}s</span>
                <span className="game-timer-bar">
                  <span style={{ transform: `scaleX(${timeLeft / TIMED_SECONDS})` }} />
                </span>
              </div>
            )}
          </div>

          <div className="game-panel">
            {dailyDoneToday ? (
              <div className="game-daily-done">
                <p className="game-daily-line">
                  {profile.lastDailySolved ? '✓ Nailed today’s daily.' : '✕ Missed today’s daily.'}
                </p>
                <p className="game-daily-streak">
                  <span className="hud-flame lit">🔥</span> {profile.currentStreak}-day streak ·
                  next card in {hoursToMidnight()}
                </p>
                <button className="glass-pill game-btn" onClick={() => setMode('endless')}>
                  Keep playing — Endless →
                </button>
              </div>
            ) : (
              <>
                <p className="game-worth label">
                  {mode === 'daily' ? 'Daily card' : `${diffMeta.label}${isTimed ? ' · Timed' : ''}`} ·{' '}
                  worth up to {Math.round(diffMeta.points * GUESS_MULTIPLIER[0])}
                  {isTimed ? '+' : ''} pts
                </p>

                {hints.length > 0 && (
                  <ul className="game-hints">
                    {hints.map((h, i) => (
                      <li key={i} className="game-hint">
                        <span className="game-hint-tag">HINT {i + 1}</span> {h}
                      </li>
                    ))}
                  </ul>
                )}

                {guesses.length > 0 && (
                  <ol className="game-guesses">
                    {guesses.map((g, i) => (
                      <li key={i} className={isCorrect(g, entry) ? 'right' : 'wrong'}>
                        {g}
                      </li>
                    ))}
                  </ol>
                )}

                {status === 'playing' ? (
                  <form
                    className={`game-form ${shake ? 'shake' : ''}`}
                    onSubmit={(e) => {
                      e.preventDefault();
                      submit();
                    }}
                  >
                    <input
                      ref={inputRef}
                      className="game-input"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      placeholder={`Who did this? (${MAX_GUESSES - guesses.length} left)`}
                      maxLength={40}
                      autoComplete="off"
                      aria-label="Your guess"
                    />
                    <button className="hero-cta-primary game-go" disabled={!input.trim()}>
                      Guess
                    </button>
                  </form>
                ) : (
                  <div className={`game-result ${status}`}>
                    <p className="game-result-line">
                      <span className={`game-grade ${status}`}>{grade}</span>
                      {status === 'won' ? ' Called it — ' : ' That was '}
                      <strong>{entry.player}</strong>.
                      {earned > 0 && <em className="game-earned"> +{earned} pts</em>}
                    </p>
                    <div className="game-result-actions">
                      <button className="glass-pill game-btn" onClick={share}>
                        {copied ? 'Copied ✓' : 'Share result'}
                      </button>
                      {mode === 'endless' && (
                        <button className="glass-pill game-btn" onClick={next}>
                          Next card →
                        </button>
                      )}
                      {mode === 'daily' && (
                        <button className="glass-pill game-btn" onClick={() => setMode('endless')}>
                          Play Endless →
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
