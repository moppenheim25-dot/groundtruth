# GroundTruth — Architecture

A sports-stats AI agent that **cannot make numbers up**: every statistical claim in an
answer is checked against raw MLB Stats API payloads before the user sees it.
Portfolio project — code quality and explainability matter as much as function.

## Layout & ownership

```
shared/types.ts      ← THE CONTRACT. Import from '@shared/types' (web) or '../shared/types.js' (server/eval). Do not modify.
server/
  mlb.ts             ← MLB Stats API tool implementations (fetch, trim payloads)
  tools.ts           ← Anthropic tool definitions (JSON schema) + dispatch
  agent.ts           ← the agentic loop + verification pass (core IP)
  index.ts           ← Express app: POST /api/ask (SSE), GET /api/health
  record.ts          ← CLI: runs agent on questions, writes data/replays/*.json
eval/
  questions.ts       ← 25 eval questions w/ expected numbers (stable historical seasons only)
  run.ts             ← runs agent over questions, writes eval/results.json, prints table
src/                 ← web UI (separate owner — do not touch)
data/replays/        ← recorded runs (generated)
```

## Rules

- TypeScript strict. ESM (`"type": "module"`). Node 20+. No new runtime deps beyond
  package.json (`@anthropic-ai/sdk`, `express`). Use built-in `fetch`.
- Files < 400 lines. Handle errors explicitly; tool failures become
  `tool_result` with `is_error: true`, never crashes.
- Immutability: build new objects, don't mutate inputs.

## MLB Stats API (free, no key)

Base `https://statsapi.mlb.com/api/v1`. Endpoints:

- `GET /people/search?names={name}` → player ids
- `GET /people/{id}/stats?stats=season&season={yyyy}&group={hitting|pitching}`
- `GET /people/{id}/stats?stats=career&group={hitting|pitching}`
- `GET /standings?leagueId=103,104&season={yyyy}` (103=AL, 104=NL)
- `GET /stats/leaders?leaderCategories={cat}&season={yyyy}&statGroup={hitting|pitching}&limit=10`

**Trim payloads** before returning to the model: keep only the stat objects, names,
ids, team names. Cap any tool result at ~8KB of JSON.

## Agent loop (server/agent.ts)

Claude API, model `claude-opus-4-8`, adaptive thinking implied (omit thinking param),
streaming not required server-side (SSE events are per-stage, not per-token).
Manual tool loop (deliberate — portfolio shows understanding):

1. System prompt: answer ONLY from tool results; never from memory; cite seasons.
2. Loop `messages.create` with tools until `end_turn` (max 8 iterations). Emit
   `AgentEvent`s as stages complete: `status`, `tool_call`, `draft`.
3. The end_turn text is the **draft**, not the answer.
4. **Verification pass**: second `messages.create` (no tools) with the draft +
   ALL raw tool payloads. Use structured outputs (`output_config.format`,
   json_schema matching `VerificationReport` in shared/types.ts) to extract every
   numeric claim and mark it `verified` (found in payloads), `corrected`
   (wrong — give correctedTo), or `unsupported` (not in any payload).
5. Rewrite final answer applying corrections and dropping unsupported claims
   (third small call OR string surgery if corrections are simple). Emit
   `verification` then `final`.
6. `atMs` on every event = ms since run start.

Export `runAgent(question: string, onEvent: (e: AgentEvent) => void): Promise<ReplayRun>`
so index.ts (SSE), record.ts, and eval/run.ts all share it.

SSE endpoint: `POST /api/ask` body `{question}`; each event `data: <JSON AgentEvent>\n\n`;
close after `final` or `error`. Guard: if no `ANTHROPIC_API_KEY`/auth, return 503 JSON
`{error:'live mode unavailable'}`.

## Eval (eval/)

Questions use ONLY completed seasons (≤2024) so answers are stable. Check: every
`expectedNumbers` value appears in the final answer text (normalize: strip commas,
match within tolerance; batting averages may appear as `.310` or `0.310`).
Write `EvalSummary` to `eval/results.json`; print a readable pass/fail table.
Run sequentially to be kind to rate limits.

## Recorder (server/record.ts)

`npm run record -- "question here"` runs one question; no arg runs the default
showcase set (5 diverse questions incl. one that triggers a correction).
Writes `data/replays/{slug}.json` (`ReplayRun`) and updates `data/replays/index.ts`
exporting `replays: ReplayRun[]` (static import for the web bundle).
