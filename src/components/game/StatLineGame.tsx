import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { statlines } from '../../../data/statlines';
import type { Difficulty, Sport, StatLineEntry } from '@shared/types';
import './game.css';

const MAX_GUESSES = 4;
const SPORTS: Array<{ key: Sport | 'all'; label: string }> = [
  { key: 'all', label: 'All sports' },
  { key: 'nba', label: 'NBA' },
  { key: 'nfl', label: 'NFL' },
  { key: 'mlb', label: 'MLB' },
];
const DIFFICULTIES: Array<{ key: Difficulty; label: string; points: number; blurb: string }> = [
  { key: 'easy', label: 'Easy', points: 100, blurb: 'Household names' },
  { key: 'hard', label: 'Hard', points: 250, blurb: 'Stars, tougher hints' },
  { key: 'expert', label: 'Expert', points: 500, blurb: 'Deep cuts, cold hints' },
];
const GUESS_MULTIPLIER = [2, 1.5, 1.2, 1] as const;
const GRADES = ['A+', 'A', 'B', 'C'] as const;
const STORAGE_KEY = 'statline-score-v1';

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

/** Hint ladder — gets colder as difficulty rises. Expert never reveals the team. */
function hintLadder(entry: StatLineEntry, difficulty: Difficulty): string[] {
  const initial = `Last name starts with “${(entry.player.split(' ').at(-1) ?? '?')[0]}”`;
  const jersey = entry.jersey ? `Wore #${entry.jersey}` : initial;
  const position = entry.position ? `Position: ${entry.position}` : jersey;
  const team = entry.team ? `Team that season: ${entry.team}` : position;
  const ai = entry.aiHints?.[0];
  switch (difficulty) {
    case 'easy':
      return [team, entry.position && entry.jersey ? `${entry.position}, #${entry.jersey}` : position, ai ?? initial];
    case 'hard':
      return [position, jersey, ai ?? team];
    case 'expert':
      return [jersey, position, ai ?? initial];
  }
}

function dailyIndex(count: number, salt: number): number {
  const daysSinceEpoch = Math.floor(Date.now() / 86_400_000);
  return count > 0 ? (((daysSinceEpoch + salt) % count) + count) % count : 0;
}

interface Bank {
  points: number;
  solved: number;
  played: number;
}

function loadBank(): Bank {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Bank;
  } catch {
    /* fresh bank */
  }
  return { points: 0, solved: 0, played: 0 };
}

type GameStatus = 'playing' | 'won' | 'lost';

export function StatLineGame() {
  const [sport, setSport] = useState<Sport | 'all'>('all');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [cursor, setCursor] = useState(0);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [status, setStatus] = useState<GameStatus>('playing');
  const [input, setInput] = useState('');
  const [shake, setShake] = useState(false);
  const [copied, setCopied] = useState(false);
  const [bank, setBank] = useState<Bank>(loadBank);
  const inputRef = useRef<HTMLInputElement>(null);

  const pool = useMemo(
    () =>
      statlines.filter(
        (e) => e.difficulty === difficulty && (sport === 'all' || e.sport === sport),
      ),
    [sport, difficulty],
  );

  const entry = pool.length > 0 ? pool[(dailyIndex(pool.length, 0) + cursor) % pool.length] : null;

  const resetRound = useCallback(() => {
    setGuesses([]);
    setStatus('playing');
    setInput('');
    setCopied(false);
  }, []);

  useEffect(() => {
    resetRound();
    setCursor(0);
  }, [sport, difficulty, resetRound]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bank));
  }, [bank]);

  const diffMeta = DIFFICULTIES.find((d) => d.key === difficulty) ?? DIFFICULTIES[0];
  const hints = entry && status === 'playing' ? hintLadder(entry, difficulty).slice(0, guesses.length) : [];
  const earned =
    status === 'won' && guesses.length >= 1
      ? Math.round(diffMeta.points * (GUESS_MULTIPLIER[guesses.length - 1] ?? 1))
      : 0;
  const grade = status === 'won' ? GRADES[guesses.length - 1] ?? 'C' : status === 'lost' ? 'F' : null;

  const submit = useCallback(() => {
    if (!entry || status !== 'playing' || !input.trim()) return;
    const guess = input.trim();
    setInput('');
    if (isCorrect(guess, entry)) {
      const nextGuesses = [...guesses, guess];
      setGuesses(nextGuesses);
      setStatus('won');
      const points = Math.round(diffMeta.points * (GUESS_MULTIPLIER[nextGuesses.length - 1] ?? 1));
      setBank((b) => ({ points: b.points + points, solved: b.solved + 1, played: b.played + 1 }));
      return;
    }
    setShake(true);
    window.setTimeout(() => setShake(false), 450);
    const nextGuesses = [...guesses, guess];
    setGuesses(nextGuesses);
    if (nextGuesses.length >= MAX_GUESSES) {
      setStatus('lost');
      setBank((b) => ({ ...b, played: b.played + 1 }));
    }
  }, [entry, status, input, guesses, diffMeta.points]);

  const next = useCallback(() => {
    setCursor((c) => c + 1);
    resetRound();
    inputRef.current?.focus();
  }, [resetRound]);

  const share = useCallback(() => {
    if (!entry) return;
    const squares =
      guesses.map((g) => (isCorrect(g, entry) ? '🟩' : '🟥')).join('') || '🟥'.repeat(MAX_GUESSES);
    const score = status === 'won' ? `${guesses.length}/${MAX_GUESSES}` : `X/${MAX_GUESSES}`;
    const text = `StatLine ${entry.sport.toUpperCase()} · ${diffMeta.label} — ${entry.season} mystery player — ${score} ${squares}${grade ? ` · Grade ${grade}` : ''}\nEvery stat verified at the source. Can you beat me?`;
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  }, [entry, guesses, status, grade, diffMeta.label]);

  const seasonLabel =
    entry?.sport === 'nba' ? 'NBA' : entry?.sport === 'nfl' ? 'NFL' : 'MLB';

  return (
    <section id="game" className="game" aria-label="StatLine guessing game">
      <div className="game-head">
        <h2>StatLine</h2>
        <p className="game-sub">
          One season. One player. Four guesses. Every number was pulled from ESPN at build time —
          nothing is hand-typed{entry ? (
            <>
              {' '}
              (<a href={entry.source} target="_blank" rel="noreferrer">receipt</a>)
            </>
          ) : null}
          .
        </p>
      </div>

      <div className="game-modes" role="tablist" aria-label="Sport">
        {SPORTS.map((s) => (
          <button
            key={s.key}
            role="tab"
            aria-selected={sport === s.key}
            className={`game-mode ${sport === s.key ? 'on' : ''}`}
            onClick={() => setSport(s.key)}
          >
            {s.label}
          </button>
        ))}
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
              {d.blurb} · {d.points} pts
            </span>
          </button>
        ))}
      </div>

      {!entry ? (
        <p className="game-sub">No entries for this combination yet — try another mode.</p>
      ) : (
        <div className="game-board">
          <div className="game-topline">
            <p className="game-season label">
              {seasonLabel} · {entry.season} regular season · {diffMeta.label} · worth up to{' '}
              {Math.round(diffMeta.points * GUESS_MULTIPLIER[0])} pts
            </p>
            <p className="game-bank label" title="Your running total on this device">
              Bank: {bank.points.toLocaleString()} pts · {bank.solved}/{bank.played} solved
            </p>
          </div>

          <div className="game-line" role="group" aria-label="Mystery stat line">
            {entry.line.map((c) => (
              <div key={c.label} className="game-cell">
                <span className="game-cell-value">{c.value}</span>
                <span className="game-cell-label">{c.label}</span>
              </div>
            ))}
          </div>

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
                placeholder={`Who did this? (${MAX_GUESSES - guesses.length} guess${MAX_GUESSES - guesses.length === 1 ? '' : 'es'} left)`}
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
                {status === 'won' ? ' Called it — ' : ' Full count. That was '}
                <strong>{entry.player}</strong>
                {entry.team ? ` — ${entry.team}` : ''}, {entry.season}.
                {earned > 0 && <em className="game-earned"> +{earned} pts</em>}
              </p>
              <div className="game-result-actions">
                <button className="glass-pill game-chip" onClick={share}>
                  {copied ? 'Copied ✓' : 'Share result'}
                </button>
                <button className="glass-pill game-chip" onClick={next}>
                  Next stat line →
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
