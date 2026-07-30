import { useEffect, useMemo, useRef, useState } from 'react';
import { replays } from '../../../data/replays';
import { useAgentRun } from '../../hooks/useAgentRun';
import type { AgentEvent, ToolCallRecord, VerificationReport } from '@shared/types';
import './console.css';

/* ------------------------------ subcomponents ----------------------------- */

function ToolCallRow({ call }: { call: ToolCallRecord }) {
  const [open, setOpen] = useState(false);
  const failed = typeof call.result === 'object' && call.result !== null && 'error' in call.result;
  return (
    <div className={`tool-row ${failed ? 'tool-row-error' : ''}`}>
      <button className="tool-row-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="tool-row-name">{call.name}</span>
        <span className="tool-row-args">{JSON.stringify(call.input)}</span>
        <span className="tool-row-ms">{call.ms}ms</span>
        <span className="tool-row-chev">{open ? '▾' : '▸'}</span>
      </button>
      {open && <pre className="tool-row-payload">{JSON.stringify(call.result, null, 2)}</pre>}
    </div>
  );
}

function VerificationPanel({ report }: { report: VerificationReport }) {
  return (
    <div className="verify-panel">
      <div className="verify-counts">
        <span className="verify-count v">✓ {report.verifiedCount} verified</span>
        {report.correctedCount > 0 && (
          <span className="verify-count c">± {report.correctedCount} corrected</span>
        )}
        {report.unsupportedCount > 0 && (
          <span className="verify-count k">✕ {report.unsupportedCount} struck</span>
        )}
      </div>
      <ul className="verify-claims">
        {report.claims.map((claim, i) => (
          <li key={i} className={`verify-claim ${claim.status}`}>
            <span className="verify-claim-text">
              {claim.status === 'unsupported' ? <s>{claim.claim}</s> : claim.claim}
              {claim.status === 'corrected' && claim.correctedTo && (
                <em className="verify-claim-fix"> → {claim.correctedTo}</em>
              )}
            </span>
            {claim.source && <span className="verify-claim-source">{claim.source}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* --------------------------------- console -------------------------------- */

export function AgentConsole() {
  const { state, playReplay, askLive } = useAgentRun();
  const [liveAvailable, setLiveAvailable] = useState(false);
  const [liveQuestion, setLiveQuestion] = useState('');
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((h: { live?: boolean }) => setLiveAvailable(Boolean(h.live)))
      .catch(() => setLiveAvailable(false));
  }, []);

  useEffect(() => {
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: 'smooth' });
  }, [state.events.length]);

  const stages = useMemo(() => {
    const toolCalls = state.events.filter(
      (e): e is Extract<AgentEvent, { type: 'tool_call' }> => e.type === 'tool_call',
    );
    const draft = state.events.find((e) => e.type === 'draft');
    const verification = state.events.find((e) => e.type === 'verification');
    const final = state.events.find((e) => e.type === 'final');
    const error = state.events.find((e) => e.type === 'error');
    const status = [...state.events].reverse().find((e) => e.type === 'status');
    return { toolCalls, draft, verification, final, error, status };
  }, [state.events]);

  return (
    <section id="console" className="console" aria-label="Agent demo console">
      <div className="console-head">
        <h2>Watch it work</h2>
        <p className="console-sub">
          Recorded runs replay the real pipeline — actual API calls, actual model output, actual
          corrections. Nothing is mocked.
        </p>
      </div>

      <div className="console-controls">
        {replays.length === 0 && (
          <p className="console-empty">
            {liveAvailable
              ? 'No recorded runs are bundled into this build. Ask a question below to watch the pipeline run live.'
              : 'No recorded runs are bundled into this build, so there is nothing to replay here yet — publishing a staged transcript instead would defeat the point. The loop itself is described above and the implementation is in the repo.'}
          </p>
        )}
        {replays.map((run) => (
          <button
            key={run.id}
            className="glass-pill console-chip"
            onClick={() => playReplay(run)}
            disabled={state.phase === 'running'}
          >
            {run.question}
          </button>
        ))}
      </div>

      {liveAvailable && (
        <form
          className="console-live"
          onSubmit={(e) => {
            e.preventDefault();
            if (liveQuestion.trim()) void askLive(liveQuestion.trim());
          }}
        >
          <input
            className="console-live-input"
            value={liveQuestion}
            onChange={(e) => setLiveQuestion(e.target.value)}
            placeholder="Ask your own — e.g. “How many HR did Judge hit in 2024?”"
            maxLength={300}
            disabled={state.phase === 'running'}
          />
          <button
            className="hero-cta-primary console-live-go"
            disabled={state.phase === 'running' || !liveQuestion.trim()}
          >
            Ask live
          </button>
        </form>
      )}

      {state.question && (
        <div className="console-stage" ref={feedRef}>
          <p className="console-question">
            <span className="label">Question</span> {state.question}
          </p>

          {stages.status && state.phase === 'running' && (
            <p className="console-status">
              <span className="live-dot" /> {stages.status.type === 'status' && stages.status.label}
            </p>
          )}

          {stages.toolCalls.length > 0 && (
            <div className="console-block">
              <span className="label">Tool calls — raw MLB Stats API</span>
              {stages.toolCalls.map((e) => (
                <ToolCallRow key={e.call.id} call={e.call} />
              ))}
            </div>
          )}

          {stages.draft && stages.draft.type === 'draft' && (
            <div className="console-block">
              <span className="label">Draft — unverified</span>
              <p className="console-draft">{stages.draft.text}</p>
            </div>
          )}

          {stages.verification && stages.verification.type === 'verification' && (
            <div className="console-block">
              <span className="label">Verification pass</span>
              <VerificationPanel report={stages.verification.report} />
            </div>
          )}

          {stages.final && stages.final.type === 'final' && (
            <div className="console-block console-final">
              <span className="label label-final">Final — every number checked</span>
              <p className="console-final-text">{stages.final.text}</p>
            </div>
          )}

          {stages.error && stages.error.type === 'error' && (
            <p className="console-error">✕ {stages.error.message}</p>
          )}
        </div>
      )}
    </section>
  );
}
