/**
 * GroundTruth eval harness.
 * Runs the full agent (tool loop + verification) over the grounded question
 * set, checks every expected number against the FINAL answer text, and writes
 * eval/results.json. Sequential on purpose — kind to rate limits.
 */

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAgent } from '../server/agent.js';
import { questions } from './questions.js';
import type { EvalResult, EvalSummary, VerificationReport } from '../shared/types.js';

const PER_QUESTION_TIMEOUT_MS = 120_000;
const RESULTS_PATH = join(dirname(fileURLToPath(import.meta.url)), 'results.json');

/**
 * Extract every number from the answer text, normalizing commas ("5,000") and
 * leading-dot averages (".310" → 0.310). Whole-token matching — "231" can
 * never satisfy an expected 31.
 */
function extractNumbers(text: string): number[] {
  const cleaned = text.replace(/(\d),(?=\d{3}\b)/g, '$1');
  const matches = cleaned.match(/(?<![\w.])\.?\d+(?:\.\d+)?(?![\w.])/g) ?? [];
  return matches.map(Number).filter((n) => Number.isFinite(n));
}

function numberFound(expected: number, tolerance: number, found: number[]): number | null {
  for (const n of found) {
    if (Math.abs(n - expected) <= tolerance) return n;
    // batting averages sometimes read "batted 310" in prose; also accept ×1000 form
    if (expected < 1 && Math.abs(n / 1000 - expected) <= tolerance) return n / 1000;
  }
  return null;
}

function timeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timed out after ${ms}ms`)), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

async function main(): Promise<void> {
  const results: EvalResult[] = [];

  for (const [i, q] of questions.entries()) {
    process.stderr.write(`[${i + 1}/${questions.length}] ${q.id} … `);
    const started = Date.now();
    let finalText = '';
    let verification: VerificationReport | null = null;

    try {
      await timeout(
        runAgent(q.question, (e) => {
          if (e.type === 'final') finalText = e.text;
          if (e.type === 'verification') verification = e.report;
        }),
        PER_QUESTION_TIMEOUT_MS,
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      process.stderr.write(`ERROR ${message}\n`);
      results.push({
        id: q.id,
        question: q.question,
        pass: false,
        found: q.expectedNumbers.map((e) => ({
          label: e.label,
          expected: e.value,
          got: null,
          ok: false,
        })),
        verification: null,
        ms: Date.now() - started,
      });
      continue;
    }

    const numbers = extractNumbers(finalText);
    const found = q.expectedNumbers.map((e) => {
      const got = numberFound(e.value, e.tolerance ?? 0, numbers);
      return { label: e.label, expected: e.value, got, ok: got !== null };
    });
    const pass = found.every((f) => f.ok);
    process.stderr.write(pass ? 'PASS\n' : `FAIL (${found.filter((f) => !f.ok).map((f) => f.label).join(', ')})\n`);

    results.push({
      id: q.id,
      question: q.question,
      pass,
      found,
      verification,
      ms: Date.now() - started,
    });
  }

  const passed = results.filter((r) => r.pass).length;
  const summary: EvalSummary = {
    ranAt: new Date().toISOString(),
    model: 'claude-opus-4-8',
    total: results.length,
    passed,
    accuracy: results.length > 0 ? passed / results.length : 0,
    results,
  };
  writeFileSync(RESULTS_PATH, JSON.stringify(summary, null, 2));

  console.error('\n┌──────────────────────────────────────┬──────┬────────┐');
  for (const r of results) {
    console.error(
      `│ ${r.id.padEnd(36)} │ ${r.pass ? 'PASS' : 'FAIL'} │ ${String(Math.round(r.ms / 1000)).padStart(4)}s │`,
    );
  }
  console.error('└──────────────────────────────────────┴──────┴────────┘');
  console.error(`Accuracy: ${passed}/${results.length} (${Math.round(summary.accuracy * 100)}%)`);
  console.error(`Results written to ${RESULTS_PATH}`);
  if (passed < results.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
