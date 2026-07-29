/**
 * GroundTruth API server.
 * POST /api/ask streams AgentEvents over SSE; GET /api/health reports whether
 * live mode (an Anthropic credential) is available.
 */

import express from 'express';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { runAgent } from './agent.js';

const PORT = 8787;
const QUESTION_MAX_LENGTH = 300;

function liveModeAvailable(): boolean {
  if (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN) return true;
  return existsSync(join(homedir(), '.config', 'anthropic'));
}

const app = express();
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, live: liveModeAvailable() });
});

app.post('/api/ask', async (req, res) => {
  const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
  if (!question || question.length > QUESTION_MAX_LENGTH) {
    res.status(400).json({ error: 'question must be a non-empty string under 300 chars' });
    return;
  }
  if (!liveModeAvailable()) {
    res.status(503).json({ error: 'live mode unavailable — no Anthropic credential found' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  let clientGone = false;
  res.on('close', () => {
    clientGone = true;
  });

  const send = (data: unknown): void => {
    if (!clientGone) res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    await runAgent(question, send);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    send({ type: 'error', message, atMs: 0 });
  } finally {
    if (!clientGone) res.end();
  }
});

app.listen(PORT, () => {
  console.error(`GroundTruth API on http://localhost:${PORT} (live=${liveModeAvailable()})`);
});
