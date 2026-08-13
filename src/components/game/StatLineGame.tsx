import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { statlines } from '../../../data/statlines';
import { StatCard } from '../card/StatCard';
import { ProfileHud } from './ProfileHud';
import { BadgeToast } from './BadgeToast';
import { EarnedPoints } from './EarnedPoints';
import { FlowButton } from '../ui/FlowButton';
import { useGameProfile } from '../../hooks/useGameProfile';
import { BADGES, dateKey, tierForXp } from '../../lib/profile';
import { isCorrect } from '../../lib/statline';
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

  // Daily is one shared, deliberately obscure puzzle — Wordle-style.
  const dailyPool = useMemo(() => {
    const expert = statlines.filter((e) => e.difficulty === 'expert');
    return expert.length > 0 ? expert : statlines;
  }, []);

  const entry: StatLineEntry | null = useMemo(() => {
    if (statlines.length === 0) return null;
    if (mode === 'daily') return dailyPool[dayNumber() % dailyPool.length];
    if (endlessPool.length === 0) return null;
    return endlessPool[((dayNumber() % endlessPool.length) + cursor) % endlessPool.length];
  }, [mode, endlessPool, cursor, dailyPool]);

  const dailyDoneToday = mode === 'daily' && profile.lastDailyDate === todayKey && status === 'playing';
  const activeDifficulty = mode === 'daily' && entry ? entry.difficulty : difficulty;
  const diffMeta = DIFFICULTIES.find((d) => d.key === activeDifficulty) ?? DIFFICULTIES[0];
  const isTimed = mode === 'endless' && timed;

  // Expert drops the house lights. The flag lives on <body> because the page
  // shell (.play-page) is owned by App, not this component — and the whole
  // surface, not just the game, is what changes.
  //
  // Endless only: the daily pool is expert-only, so keying off difficulty alone
  // would make the Daily dark every single day and the effect would stop
  // reading as a deliberate choice. This way it fires when the player picks it.
  useEffect(() => {
    if (mode !== 'endless' || difficulty !== 'expert') return;
    document.body.setAttribute('data-intensity', 'expert');
    return () => document.body.removeAttribute('data-intensity');
  }, [mode, difficulty]);

  // Everything that selects a different card identifies a round. Resetting
  // during render rather than in an effect matters: `entry` is a useMemo that
  // updates the instant `cursor` moves, so an effect-based reset leaves one
  // committed frame where the previous round's 'won' status is applied to the
  // NEW entry — which flashes the next answer on the flipped card.
  const roundKey = `${mode}|${sport}|${difficulty}|${timed}|${cursor}`;
  const [activeRound, setActiveRound] = useState(roundKey);

  if (activeRound !== roundKey) {
    setActiveRound(roundKey);
    setGuesses([]);
    setStatus('playing');
    setInput('');
    setCopied(false);
    setTimeLeft(TIMED_SECONDS);
  }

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

  // Most recent unlock — badges are appended in the order they're earned.
  const recentBadge =
    BADGES.find((b) => b.id === profile.badges[profile.badges.length - 1]) ?? null;

  return (
    <section id="game" className="game" aria-label="StatLine guessing game">
      <BadgeToast badges={pendingBadges} onDismiss={dismissBadge} />

      <div className="game-head rise" style={{ animationDelay: '40ms' }}>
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
        <div className="game-play rise" style={{ animationDelay: '160ms' }}>
          <div className="game-card-col">
            <StatCard
              // Remount per card so the flip starts fresh at face-down. Without
              // this the shared element transitions 180deg -> 0deg, rotating the
              // next player's name away in full view.
              key={entry.id}
              sport={entry.sport}
              season={entry.season}
              line={entry.line}
              revealed={revealed}
              solved={status === 'won'}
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
            {/* Always mounted: a live region only announces changes that happen
                while it is already in the DOM. The round outcome is otherwise
                conveyed purely visually (card flip, grade, colour). */}
            <p className="sr-only" role="status">
              {status === 'won'
                ? `Correct. ${entry.player}, ${entry.season}. Grade ${grade}. ${earned} points.`
                : status === 'lost'
                  ? `Out of guesses. It was ${entry.player}, ${entry.season}.`
                  : ''}
            </p>
            {dailyDoneToday ? (
              <div className="game-recap">
                <p className="game-daily-line">
                  {profile.lastDailySolved ? '✓ Nailed today’s daily.' : '✕ Missed today’s daily.'}
                </p>
                <div className="game-recap-grid">
                  <div className="game-recap-stat lift">
                    <span className="game-recap-value">{tierForXp(profile.xp).tier.name}</span>
                    <span className="game-recap-label">Rank</span>
                    <span className="game-recap-sub">{profile.xp.toLocaleString()} XP</span>
                  </div>
                  <div className="game-recap-stat lift">
                    <span className="game-recap-value">
                      {profile.currentStreak}
                      <span className="game-recap-flame">🔥</span>
                    </span>
                    <span className="game-recap-label">Day streak</span>
                    <span className="game-recap-sub">best {profile.bestStreak}</span>
                  </div>
                  <div className="game-recap-stat lift">
                    <span className="game-recap-value">{profile.solved}</span>
                    <span className="game-recap-label">Solved</span>
                    <span className="game-recap-sub">of {profile.played} played</span>
                  </div>
                  <div className="game-recap-stat lift">
                    <span className="game-recap-value">{profile.badges.length}/8</span>
                    <span className="game-recap-label">Badges</span>
                    <span className="game-recap-sub">{8 - profile.badges.length} to unlock</span>
                  </div>
                </div>
                {recentBadge && (
                  <p className="game-recap-meta">
                    Latest unlock
                    <span className="game-recap-badge">
                      <span aria-hidden="true">{recentBadge.icon}</span>
                      {recentBadge.name}
                    </span>
                  </p>
                )}
                <p className="game-recap-next">Next daily unlocks in {hoursToMidnight()}</p>
                <FlowButton
                  variant="filled"
                  text="Keep playing — Endless"
                  onClick={() => setMode('endless')}
                />
              </div>
            ) : (
              <>
                <p className="game-worth label">
                  {mode === 'daily'
                    ? `Daily · ${diffMeta.label}`
                    : `${diffMeta.label}${isTimed ? ' · Timed' : ''}`}{' '}
                  · worth up to {Math.round(diffMeta.points * GUESS_MULTIPLIER[0])}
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
                      {earned > 0 && (
                        <EarnedPoints
                          key={`${entry.player}-${entry.season}-${guesses.length}`}
                          points={earned}
                        />
                      )}
                    </p>
                    <div className="game-result-actions">
                      <FlowButton text={copied ? 'Copied ✓' : 'Share result'} onClick={share} />
                      {mode === 'endless' && (
                        <FlowButton variant="filled" text="Next card" onClick={next} />
                      )}
                      {mode === 'daily' && (
                        <FlowButton
                          variant="filled"
                          text="Play Endless"
                          onClick={() => setMode('endless')}
                        />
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
