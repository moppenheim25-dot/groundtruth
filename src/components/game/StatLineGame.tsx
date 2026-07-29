import { useCallback, useMemo, useRef, useState } from 'react';
import { statlines } from '../../../data/statlines';
import type { StatLineEntry } from '@shared/types';
import './game.css';

const MAX_GUESSES = 4;

/** Normalize a guess: lowercase, strip diacritics and punctuation. */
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
  // accept a unique last name ("jokic", "antetokounmpo")
  const lastName = full.split(' ').at(-1) ?? '';
  return g === lastName && lastName.length >= 4;
}

/** Same puzzle for everyone on a given day; deterministic, no Math.random. */
function dailyIndex(count: number): number {
  const daysSinceEpoch = Math.floor(Date.now() / 86_400_000);
  return ((daysSinceEpoch % count) + count) % count;
}

function hintsFor(entry: StatLineEntry, wrongGuesses: number): string[] {
  const ladder: string[] = [];
  if (entry.team) ladder.push(`Team that season: ${entry.team}`);
  ladder.push(`Last name starts with “${(entry.player.split(' ').at(-1) ?? '?')[0]}”`);
  if (entry.aiHints?.length) ladder.splice(1, 0, ...entry.aiHints.slice(0, 1));
  return ladder.slice(0, wrongGuesses);
}

type GameStatus = 'playing' | 'won' | 'lost';

interface GameState {
  index: number;
  guesses: string[];
  status: GameStatus;
}

export function StatLineGame() {
  const [state, setState] = useState<GameState>(() => ({
    index: dailyIndex(statlines.length),
    guesses: [],
    status: 'playing',
  }));
  const [input, setInput] = useState('');
  const [shake, setShake] = useState(false);
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const entry = statlines[state.index];
  const hints = useMemo(
    () => (entry ? hintsFor(entry, state.guesses.length) : []),
    [entry, state.guesses.length],
  );

  const submit = useCallback(() => {
    if (!entry || state.status !== 'playing' || !input.trim()) return;
    const guess = input.trim();
    setInput('');
    if (isCorrect(guess, entry)) {
      setState((s) => ({ ...s, guesses: [...s.guesses, guess], status: 'won' }));
      return;
    }
    setShake(true);
    window.setTimeout(() => setShake(false), 450);
    setState((s) => {
      const guesses = [...s.guesses, guess];
      return { ...s, guesses, status: guesses.length >= MAX_GUESSES ? 'lost' : 'playing' };
    });
  }, [entry, input, state.status]);

  const next = useCallback(() => {
    setState((s) => ({
      index: (s.index + 1) % statlines.length,
      guesses: [],
      status: 'playing',
    }));
    setCopied(false);
    inputRef.current?.focus();
  }, []);

  const share = useCallback(() => {
    if (!entry) return;
    const squares =
      state.guesses.map((g) => (isCorrect(g, entry) ? '🟩' : '🟥')).join('') || '🟥'.repeat(4);
    const score = state.status === 'won' ? `${state.guesses.length}/${MAX_GUESSES}` : `X/${MAX_GUESSES}`;
    const text = `StatLine — ${entry.season} mystery player — ${score} ${squares}\nEvery stat verified at the source. Can you beat me?`;
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  }, [entry, state]);

  if (!entry) {
    return (
      <section id="game" className="game">
        <h2>StatLine</h2>
        <p className="game-sub">
          No dataset in this build — run <code>npx tsx scripts/build-statlines.ts</code>.
        </p>
      </section>
    );
  }

  const cells = [
    { label: 'PPG', value: entry.line.ppg },
    { label: 'RPG', value: entry.line.rpg },
    { label: 'APG', value: entry.line.apg },
    { label: 'FG%', value: entry.line.fgPct },
    { label: '3P%', value: entry.line.threePct },
    { label: 'GP', value: entry.line.gp },
  ].filter((c) => c.value);

  return (
    <section id="game" className="game" aria-label="StatLine guessing game">
      <div className="game-head">
        <h2>StatLine</h2>
        <p className="game-sub">
          One season. One player. Four guesses. Every number below was pulled from ESPN at build
          time — <a href={entry.source} target="_blank" rel="noreferrer">receipt</a>.
        </p>
      </div>

      <div className="game-board">
        <p className="game-season label">NBA · {entry.season} regular season</p>

        <div className="game-line" role="group" aria-label="Mystery stat line">
          {cells.map((c) => (
            <div key={c.label} className="game-cell">
              <span className="game-cell-value">{c.value}</span>
              <span className="game-cell-label">{c.label}</span>
            </div>
          ))}
        </div>

        {hints.length > 0 && state.status === 'playing' && (
          <ul className="game-hints">
            {hints.map((h, i) => (
              <li key={i} className="game-hint">
                <span className="game-hint-tag">HINT {i + 1}</span> {h}
              </li>
            ))}
          </ul>
        )}

        {state.guesses.length > 0 && (
          <ol className="game-guesses">
            {state.guesses.map((g, i) => (
              <li key={i} className={isCorrect(g, entry) ? 'right' : 'wrong'}>
                {g}
              </li>
            ))}
          </ol>
        )}

        {state.status === 'playing' ? (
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
              placeholder={`Who averaged this? (${MAX_GUESSES - state.guesses.length} guess${MAX_GUESSES - state.guesses.length === 1 ? '' : 'es'} left)`}
              maxLength={40}
              autoComplete="off"
              aria-label="Your guess"
            />
            <button className="hero-cta-primary game-go" disabled={!input.trim()}>
              Guess
            </button>
          </form>
        ) : (
          <div className={`game-result ${state.status}`}>
            <p className="game-result-line">
              {state.status === 'won' ? '✓ Called it.' : '✕ Full count.'} That season was{' '}
              <strong>{entry.player}</strong>
              {entry.team ? ` — ${entry.team}` : ''}, {entry.season}.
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
    </section>
  );
}
