import { useEffect, useState } from 'react';
import { Hero } from './components/hero/Hero';
import { NeatBackground } from './components/hero/NeatBackground';
import { AgentConsole } from './components/console/AgentConsole';
import { StatLineGame } from './components/game/StatLineGame';
import { Reveal } from './components/motion/Reveal';
import { CountStat } from './components/motion/CountStat';
import { statlines } from '../data/statlines';
import './app.css';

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
    body: 'A grounded eval harness runs the full pipeline against questions with curl-verified answers, and reports accuracy as a number — because “it seems right” is exactly the problem.',
  },
];

const SPORT_COUNT = new Set(statlines.map((s) => s.sport)).size;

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

function PlayPage() {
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
          <span className="label">StatLine</span>
        </nav>
      </header>
      <StatLineGame />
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
        <section id="engine" className="engine-intro" aria-label="The engine behind the game">
          <Reveal>
            <span className="label">The engine</span>
            <h2>The game is fun. The reason to trust it is the AI underneath.</h2>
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
              <CountStat value={statlines.length} label="verified stat lines" />
              <CountStat value={16} label="graded eval questions" />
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
              Every expected answer was verified against a real sports API before the harness ever
              ran. Accuracy lands in <code>eval/results.json</code> — checked into the repo, not a
              marketing claim.
            </p>
            <a
              className="glass-pill evalband-link"
              href="https://github.com/YOUR_GITHUB/groundtruth"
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
          <a href="https://github.com/YOUR_GITHUB" target="_blank" rel="noreferrer">
            GitHub
          </a>
          <a href="https://www.linkedin.com/in/YOUR_LINKEDIN" target="_blank" rel="noreferrer">
            LinkedIn
          </a>
        </p>
      </footer>
    </>
  );
}

export default function App() {
  const route = useHashRoute();
  return route.startsWith('#/play') ? <PlayPage /> : <LandingPage />;
}
