import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Hero } from './components/hero/Hero';
import { NeatBackground } from './components/hero/NeatBackground';
import { AgentConsole } from './components/console/AgentConsole';
import { Reveal } from './components/motion/Reveal';
import { CountStat } from './components/motion/CountStat';
import { FlowButton } from './components/ui/FlowButton';
import { SPORT_COUNT, STATLINE_COUNT } from '../data/statlines/meta';
import './app.css';

// Both games carry the whole statlines dataset with them. Loading them lazily
// keeps every player out of the landing page's bundle — the one page a first-time
// visitor is guaranteed to pay for — so the dataset can grow without taxing it.
// The landing quotes its headline figures from meta.ts instead, which is three
// numbers rather than hundreds of kB.
const StatLineGame = lazy(() =>
  import('./components/game/StatLineGame').then((m) => ({ default: m.StatLineGame })),
);
const Redline = lazy(() =>
  import('./components/redline/Redline').then((m) => ({ default: m.Redline })),
);

const METHOD_STEPS = [
  {
    n: '01',
    title: 'Fetch, never recall',
    body: 'The agent is forbidden from answering out of model memory. It calls real sports APIs — player search, season lines, standings, leaders — and answers only from what comes back.',
  },
  {
    n: '02',
    title: 'Draft, then audit',
    body: 'The first answer is treated as a suspect draft. A second pass extracts every numeric claim and hunts for it in the raw payloads — the same data behind every card in the game.',
  },
  {
    n: '03',
    title: 'Verify · correct · strike',
    body: 'Claims found in the source are marked verified. Wrong numbers get corrected in place. Anything with no source backing is struck from the answer entirely — visibly.',
  },
  {
    n: '04',
    title: 'Measured, not vibes',
    body: 'A grounded eval harness is built to run the full pipeline against questions whose answers were curl-verified first, and to report accuracy as a number — because “it seems right” is exactly the problem.',
  },
];

function useHashRoute(): string {
  const [route, setRoute] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => {
      setRoute(window.location.hash);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

/** Shared chrome for the game surfaces — gradient header, ambient wash, footer. */
function PlatformPage({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="play-page">
      <div className="play-aura" aria-hidden="true" />
      <header className="play-header">
        <NeatBackground />
        <div className="play-header-fade" aria-hidden="true" />
        <nav className="play-nav" aria-label="Game navigation">
          <a className="play-back" href="#/">
            ← Ground<em>Truth</em>
          </a>
          <span className="play-modes">
            <a className={`play-mode ${label === 'StatLine' ? 'on' : ''}`} href="#/play">
              StatLine
            </a>
            <a
              className={`play-mode ${label === 'Redline' ? 'on' : ''}`}
              href="#/redline"
            >
              Redline
            </a>
          </span>
        </nav>
      </header>
      <main className="play-main">{children}</main>
      <footer className="footer">
        <p>
          Every stat line fetched from ESPN at build time — never hand-typed. Built by{' '}
          <strong>Matthew Oppenheim</strong>.
        </p>
      </footer>
    </div>
  );
}

function LandingPage() {
  return (
    <>
      <Hero />
      <main>
        <section id="modes" className="modes" aria-label="Game modes">
          <Reveal>
            <span className="label">Two ways to play</span>
            <h2>One verified dataset. Two very different jobs.</h2>
          </Reveal>

          <div className="modes-grid">
            <Reveal delay={90}>
              <article className="mode-card glass-card">
                <span className="mode-tag">Daily &amp; Endless</span>
                <h3>StatLine</h3>
                <p>
                  A season stripped down to its numbers. Four guesses to name the player, across
                  the NBA, NFL and MLB — with a Wordle-style expert card every day.
                </p>
                <p className="mode-detail">
                  {STATLINE_COUNT} player-seasons · every figure fetched from ESPN
                </p>
                <FlowButton
                  variant="filled"
                  text="Play StatLine"
                  onClick={() => {
                    window.location.hash = '/play';
                  }}
                />
              </article>
            </Reveal>

            <Reveal delay={180}>
              <article className="mode-card glass-card">
                <span className="mode-tag">Daily assignment</span>
                <h3>Redline</h3>
                <p>
                  A scouting report lands on your desk carrying six numeric claims. Two of them are
                  wrong. Flag what you distrust, sign off, and find out what you let through.
                </p>
                <p className="mode-detail">
                  Your Credibility moves both ways — waving a bad number through costs more than
                  flagging a good one.
                </p>
                <FlowButton
                  text="Open the Desk"
                  onClick={() => {
                    window.location.hash = '/redline';
                  }}
                />
              </article>
            </Reveal>
          </div>

          <Reveal delay={240}>
            <p className="modes-note">
              The wrong numbers in Redline are planted by hand, not generated — it puts you in
              the seat the <a href="#engine">verification agent</a> normally occupies.
            </p>
          </Reveal>
        </section>

        <section id="engine" className="engine-intro" aria-label="The engine behind the game">
          <Reveal>
            <span className="label">The engine</span>
            <h2>The games are fun. The reason to trust them is the AI underneath.</h2>
          </Reveal>
          <Reveal delay={120}>
            <p>
              Every stat line is fetched from a real sports API and checked before it ships. The
              same verification loop powers a live agent: ask it anything, and it answers only from
              source data — marking every number <strong className="v">verified</strong>,{' '}
              <strong className="c">corrected</strong>, or <strong className="k">struck out</strong>.
            </p>
          </Reveal>

          <Reveal delay={200}>
            <div className="countband">
              <CountStat value={SPORT_COUNT} label="sports" />
              <CountStat value={STATLINE_COUNT} label="verified stat lines" />
              <CountStat value={16} label="source-verified eval questions" />
            </div>
          </Reveal>
        </section>

        <Reveal>
          <AgentConsole />
        </Reveal>

        <section id="method" className="method" aria-label="How GroundTruth works">
          <Reveal>
            <h2>No trust. Only receipts.</h2>
          </Reveal>
          <div className="method-grid">
            {METHOD_STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 90}>
                <article className="method-card glass-card">
                  <span className="method-num">{s.n}</span>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        <section id="eval" className="evalband" aria-label="Evaluation">
          <Reveal className="evalband-inner">
            <h2>Graded in public</h2>
            <p>
              All 16 expected answers were verified by hand against a real sports API before the
              harness existed — questions and grader are checked into <code>eval/</code>. No
              accuracy figure is published here yet, because the harness has not been run against
              the model. Quoting a number nobody measured is the exact failure this project exists
              to prevent.
            </p>
            <a
              className="glass-pill evalband-link"
              href="https://github.com/moppenheim25-dot/groundtruth"
              target="_blank"
              rel="noreferrer"
            >
              Read the harness →
            </a>
          </Reveal>
        </section>
      </main>

      <footer className="footer">
        <p>
          Built by <strong>Matthew Oppenheim</strong> — hand-rolled agent loop on the Claude API,
          TypeScript end-to-end, no agent frameworks.
        </p>
        <p className="footer-links">
          <a href="https://github.com/moppenheim25-dot" target="_blank" rel="noreferrer">
            GitHub
          </a>
          <a
            href="https://www.linkedin.com/in/matthew-oppenheim-620339287"
            target="_blank"
            rel="noreferrer"
          >
            LinkedIn
          </a>
        </p>
      </footer>
    </>
  );
}

/**
 * Holds the play surface's height while a game chunk arrives, so the header and
 * footer don't collapse together and snap apart — the games are the only lazy
 * boundary, and on a warm cache this is never seen.
 */
function GameFallback() {
  return <div className="play-loading" aria-busy="true" aria-label="Loading" />;
}

export default function App() {
  const route = useHashRoute();
  if (route.startsWith('#/redline')) {
    return (
      <PlatformPage label="Redline">
        <Suspense fallback={<GameFallback />}>
          <Redline />
        </Suspense>
      </PlatformPage>
    );
  }
  if (route.startsWith('#/play')) {
    return (
      <PlatformPage label="StatLine">
        <Suspense fallback={<GameFallback />}>
          <StatLineGame />
        </Suspense>
      </PlatformPage>
    );
  }
  return <LandingPage />;
}
