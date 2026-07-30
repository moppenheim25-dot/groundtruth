import { useCallback, useMemo, useState } from 'react';
import { statlines } from '../../../data/statlines';
import { FlowButton } from '../ui/FlowButton';
import { useFrontOffice } from '../../hooks/useFrontOffice';
import { catchRate, titleForRating } from '../../lib/frontOffice';
import { buildReport, gradeReport } from '../../lib/scouting';
import { dateKey } from '../../lib/profile';
import type { ScoutClaim, ScoutVerdict } from '@shared/types';
import './frontoffice.css';

type Mode = 'assignment' | 'practice';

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

/** Split the sentence so the number can be styled and struck independently of the prose. */
function ClaimSentence({ claim, reveal }: { claim: ScoutClaim; reveal: boolean }) {
  const [before, after] = claim.template.split('{v}');
  const wasWrong = reveal && claim.altered;
  return (
    <span className="fo-claim-text">
      {before}
      <span className={`fo-claim-value ${wasWrong ? 'struck' : ''}`}>{claim.shownValue}</span>
      {wasWrong && <span className="fo-claim-fix">{claim.trueValue}</span>}
      {after}
    </span>
  );
}

export function FrontOffice() {
  const { profile, recordReview } = useFrontOffice();
  const [mode, setMode] = useState<Mode>('assignment');
  const [cursor, setCursor] = useState(0);
  const [flagged, setFlagged] = useState<string[]>([]);
  const [verdict, setVerdict] = useState<ScoutVerdict | null>(null);

  const today = dateKey();
  const doneToday = mode === 'assignment' && profile.lastAssignmentDate === today && !verdict;

  const report = useMemo(() => {
    if (statlines.length === 0) return null;
    if (mode === 'assignment') {
      return buildReport(statlines[dayNumber() % statlines.length], today);
    }
    const idx = (dayNumber() + cursor * 7 + 3) % statlines.length;
    return buildReport(statlines[idx], `practice-${cursor}`);
  }, [mode, cursor, today]);

  // Switching mode or drawing a new report starts a fresh review. Reset during
  // render, not in an effect, so the previous verdict never paints onto the new
  // report for a frame.
  const reviewKey = `${mode}|${cursor}`;
  const [activeReview, setActiveReview] = useState(reviewKey);
  if (activeReview !== reviewKey) {
    setActiveReview(reviewKey);
    setFlagged([]);
    setVerdict(null);
  }

  const toggleFlag = useCallback((id: string) => {
    setFlagged((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
  }, []);

  const submit = useCallback(() => {
    if (!report || verdict) return;
    const result = gradeReport(report, flagged);
    setVerdict(result);
    recordReview(result, { isDaily: mode === 'assignment', today });
  }, [report, verdict, flagged, recordReview, mode, today]);

  const { title, next, progress } = titleForRating(profile.gmRating);
  const rate = catchRate(profile);

  if (!report) {
    return (
      <section className="fo" aria-label="Front Office">
        <p className="fo-sub">No scouting subjects available.</p>
      </section>
    );
  }

  const alteredCount = report.claims.filter((c) => c.altered).length;

  return (
    <section className="fo" aria-label="Front Office">
      <header className="fo-head rise">
        <div className="fo-head-main">
          <p className="fo-kicker label">Front Office</p>
          <h1 className="fo-title">Scouting Desk</h1>
          <p className="fo-sub">
            A report crossed your desk. Some of the numbers in it are wrong. Flag every figure
            you don’t trust before you sign off — missing one costs more than over-flagging.
          </p>
        </div>

        <div className="fo-rating lift">
          <span className="fo-rating-n">{profile.gmRating}</span>
          <span className="fo-rating-label">GM Rating</span>
          <span className="fo-rating-title">{title.name}</span>
          <span className="fo-rating-bar">
            <span style={{ transform: `scaleX(${progress})` }} />
          </span>
          <span className="fo-rating-next">
            {next ? `${next.min - profile.gmRating} to ${next.name}` : 'Top of the league'}
          </span>
        </div>
      </header>

      <div className="fo-modes rise" style={{ animationDelay: '80ms' }}>
        {(['assignment', 'practice'] as Mode[]).map((m) => (
          <button
            key={m}
            className={`fo-mode ${mode === m ? 'on' : ''}`}
            onClick={() => setMode(m)}
            aria-pressed={mode === m}
          >
            {m === 'assignment' ? "Today's assignment" : 'Practice'}
          </button>
        ))}
      </div>

      {doneToday ? (
        <div className="fo-recap rise" style={{ animationDelay: '160ms' }}>
          <p className="fo-recap-line">Today’s assignment is filed.</p>
          <div className="fo-recap-grid">
            <div className="fo-recap-stat lift">
              <span className="fo-recap-value">{profile.claimsCaught}</span>
              <span className="fo-recap-label">Caught</span>
            </div>
            <div className="fo-recap-stat lift">
              <span className="fo-recap-value">{profile.claimsMissed}</span>
              <span className="fo-recap-label">Missed</span>
            </div>
            <div className="fo-recap-stat lift">
              <span className="fo-recap-value">
                {rate === null ? '—' : `${Math.round(rate * 100)}%`}
              </span>
              <span className="fo-recap-label">Catch rate</span>
            </div>
            <div className="fo-recap-stat lift">
              <span className="fo-recap-value">{profile.bestCleanReviews}</span>
              <span className="fo-recap-label">Best clean run</span>
            </div>
          </div>
          <p className="fo-recap-next">Next assignment in {hoursToMidnight()}</p>
          <FlowButton variant="filled" text="Keep scouting — Practice" onClick={() => setMode('practice')} />
        </div>
      ) : (
        <div className="fo-body rise" style={{ animationDelay: '160ms' }}>
          <article className="fo-report">
            <div className="fo-report-head">
              <div>
                <h2 className="fo-report-player">{report.player}</h2>
                <p className="fo-report-meta">
                  {report.season} · {report.team ?? 'Unknown club'}
                  {report.position ? ` · ${report.position}` : ''} ·{' '}
                  {report.sport.toUpperCase()}
                </p>
              </div>
              <span className="fo-report-stamp">{verdict ? 'Reviewed' : 'Unverified'}</span>
            </div>

            <p className="fo-report-intro">{report.intro}</p>

            <ul className="fo-claims">
              {report.claims.map((claim) => {
                const isFlagged = flagged.includes(claim.id);
                const state = !verdict
                  ? ''
                  : verdict.caught.includes(claim.id)
                    ? 'caught'
                    : verdict.missed.includes(claim.id)
                      ? 'missed'
                      : verdict.falseFlags.includes(claim.id)
                        ? 'false-flag'
                        : 'clean';
                return (
                  <li key={claim.id} className={`fo-claim ${isFlagged ? 'flagged' : ''} ${state}`}>
                    <button
                      type="button"
                      className="fo-claim-btn"
                      onClick={() => toggleFlag(claim.id)}
                      disabled={Boolean(verdict)}
                      aria-pressed={isFlagged}
                    >
                      <span className="fo-claim-mark" aria-hidden="true" />
                      <ClaimSentence claim={claim} reveal={Boolean(verdict)} />
                      <span className="fo-claim-stat">{claim.statLabel}</span>
                    </button>
                    {verdict && (
                      <span className="fo-claim-note">
                        {state === 'caught' && 'Caught it — this figure was wrong.'}
                        {state === 'missed' && 'Missed — this went through unflagged.'}
                        {state === 'false-flag' && 'This one checked out. Verified at the source.'}
                        {state === 'clean' && 'Verified at the source.'}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </article>

          <aside className="fo-panel">
            {!verdict ? (
              <>
                <p className="fo-panel-worth label">
                  {mode === 'assignment' ? 'Daily assignment' : 'Practice'} ·{' '}
                  {report.claims.length} claims
                </p>
                <p className="fo-panel-hint">
                  {flagged.length === 0
                    ? 'Select any figure you think is wrong.'
                    : `${flagged.length} flagged for correction.`}
                </p>
                <FlowButton variant="filled" text="Sign off on report" onClick={submit} />
                <p className="fo-panel-fine">
                  Every unflagged number goes into the file as fact.
                </p>
              </>
            ) : (
              <div className="fo-verdict">
                <p className="fo-verdict-delta">
                  <span className={verdict.delta >= 0 ? 'up' : 'down'}>
                    {verdict.delta >= 0 ? '+' : ''}
                    {verdict.delta}
                  </span>
                  <span className="fo-verdict-delta-label">GM Rating</span>
                </p>
                <ul className="fo-verdict-rows">
                  <li>
                    <span>Caught</span>
                    <strong>
                      {verdict.caught.length}/{alteredCount}
                    </strong>
                  </li>
                  <li>
                    <span>Missed</span>
                    <strong>{verdict.missed.length}</strong>
                  </li>
                  <li>
                    <span>False flags</span>
                    <strong>{verdict.falseFlags.length}</strong>
                  </li>
                </ul>
                <p className="fo-verdict-line">
                  {verdict.missed.length === 0 && verdict.falseFlags.length === 0
                    ? 'Clean review. Nothing bad reached the war room.'
                    : verdict.missed.length > 0
                      ? 'A bad number made it into the file.'
                      : 'Nothing slipped through, but you over-flagged.'}
                </p>
                <div className="fo-verdict-actions">
                  <FlowButton
                    variant="filled"
                    text="Next report"
                    onClick={() => {
                      setMode('practice');
                      setCursor((c) => c + 1);
                    }}
                  />
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      <p className="fo-provenance">
        Every correct figure is read from the ESPN payload captured when the dataset was built.
        The incorrect ones are planted deliberately — this mode simulates the hallucinations the{' '}
        <a href="#console">verification agent</a> is built to catch.
      </p>
    </section>
  );
}
