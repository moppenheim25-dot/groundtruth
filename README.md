# GroundTruth

**A sports-stats AI agent that can't make numbers up.**

In 2024, Google's and Microsoft's chatbots famously invented Super Bowl stats — final
scores and rushing yards for a game that hadn't been played. GroundTruth is a baseball
Q&A agent built around the opposite contract: **every numeric claim in every answer is
traced back to a raw MLB Stats API payload before the user sees it** — marked
✓ verified, ± corrected, or ✕ struck out.

> Portfolio project by **Matthew Oppenheim** — demonstrating agentic tool use,
> hallucination mitigation, and grounded evaluation on the Claude API, hand-rolled
> in TypeScript with no agent frameworks.

## How it works

```
question ──▶ ①  agent loop        Claude plans + calls MLB Stats API tools
                (answers ONLY from tool results — model memory is forbidden)
         ──▶ ②  draft             first answer, treated as suspect
         ──▶ ③  verification      second pass extracts every numeric claim and
                                  hunts for it in the raw payloads (structured output)
         ──▶ ④  rewrite           corrections applied, unsupported claims struck
         ──▶     final answer + claim-by-claim audit trail
```

Every stage streams to the UI as typed `AgentEvent`s (SSE) and is recorded to JSON, so
the hosted demo replays *real* runs — actual API calls, actual model output, actual
corrections — at zero marginal cost and with zero risk of a live failure mid-demo.

## The eval is the point

`eval/` contains a grounded harness: 16 questions whose expected answers were verified
against the live MLB Stats API **with curl, before the harness ever ran** (completed
seasons only, so answers are stable). It runs the full pipeline and reports accuracy to
`eval/results.json`. Whole-token number matching — an answer containing "231" can never
satisfy an expected "31".

```bash
npm run eval
```

## Run it

```bash
npm install
npm run dev            # web on :5173, API on :8787

# live mode + recording need an Anthropic API key:
export ANTHROPIC_API_KEY=sk-ant-...
npm run record         # records the 5-question showcase set into data/replays/
npm run record -- "Who led the AL in strikeouts in 2023?"   # record one question
```

No key? The site still builds and serves recorded replays; live mode simply reports
unavailable (503) instead of failing.

## Stack

- **Agent**: Claude API (`claude-opus-4-8`), manual tool-use loop, structured outputs
  for the verification pass — deliberately no LangChain/framework, so the loop is
  legible in one file (`server/agent.ts`).
- **Data**: MLB Stats API (free, public) — payloads trimmed and capped before they
  reach the model.
- **Server**: Express + SSE. **Web**: React + Vite, design tokens, zero UI deps.
- **Types**: one shared contract (`shared/types.ts`) across agent, recorder, eval,
  and UI.

## Repo map

```
shared/types.ts     the contract — events, replays, verification, eval
server/             mlb.ts (tools) · agent.ts (loop + verifier) · index.ts (SSE API) · record.ts
eval/               grounded questions + harness → results.json
src/                broadcast-dark UI: hero, agent console, verification panel
data/replays/       recorded runs (regenerate with npm run record)
```
