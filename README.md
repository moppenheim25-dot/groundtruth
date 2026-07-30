# GroundTruth

**Two sports games built on a dataset that can't lie to you — and an AI agent that proves it.**

In 2024, Google's and Microsoft's chatbots both invented Super Bowl statistics: final
scores and rushing yards for a game that had not been played yet. Sports AI is
everywhere. Sports AI you can trust with a number is not.

GroundTruth is built around the opposite contract: **every number is traced to a source
payload before anyone sees it.** That contract runs through all three parts of the
project — the dataset, the games, and the agent.

> Portfolio project by **Matthew Oppenheim** — agentic tool use, hallucination
> mitigation, and grounded evaluation, hand-rolled in TypeScript with no agent
> frameworks.

---

## Redline — catch the hallucination

![Redline: a filed report with two planted errors, both caught](docs/media/redline.jpg)

A filed report lands on your desk carrying six numeric claims. Some of them are
wrong. Flag what you don't trust, sign off, and find out what you let through.

This is the project's thesis turned into a game — the verification agent's job, done by
hand. Every **correct** figure is read straight off the ESPN payload captured when the
dataset was built. Only the errors are authored, and they are always marked as such in
the data model, so the UI can never present an invented number as fact.

Four desks, and the real difficulty lever is not error size — it's whether you're told
how many errors there are:

| Desk | Errors | Drift from truth |
|---|---|---|
| Rewrite | exactly 2, disclosed | ~33% |
| Copy Desk | exactly 2, disclosed | ~21% |
| Deadline | 1–3, **withheld** | ~12% |
| Final Edition | 0–3, **withheld** | ~9% |

On Final Edition, roughly a quarter of reports are **completely clean**. Flagging a good
number is a real failure, not a free guess. Your Credibility moves both ways: catching an
error pays, waving one through costs more, and correctly passing a clean report pays as
much as a catch.

## Reaching the top tier drops the house lights

![Final Edition: the play surface re-themed dark, a missed error struck and corrected](docs/media/final-edition-lights-down.jpg)

Both modes dim the whole play surface at their hardest setting — StatLine's **Expert**,
Redline's **Final Edition**. It is one CSS scope overriding design tokens on `<body>`,
so the HUD, panels, pickers, report, buttons and type all re-theme at once. There is not
a single per-component dark variant in the codebase.

The correction chip inverts for free: light pill, dark label. That is the argument for
semantic tokens over hard-coded colour, made visible.

## StatLine — name the season

One season stripped to its numbers, four guesses to name the player, across the NBA, NFL
and MLB. A Wordle-style expert card every day.

## The dataset

**875 player-seasons, 504 players, three leagues. Not one number typed by hand.**

`scripts/build-statlines.ts` builds it in two passes.

A small curated roster names the players famous enough to have nicknames, so "shaq" and
"tmac" are accepted guesses. Everyone else is **discovered rather than chosen**: the
builder reads ESPN's own season leaderboards and takes the ranked leaders, which means
who appears in the dataset is decided by the source, not by whoever wrote the file.

That also settles difficulty without an opinion. **A player's rank on the leaderboard
that season is the difficulty signal** — top ten is easy, through thirty-five is hard,
past that is expert. Rank is the same kind of fact as the stats themselves.

Two details worth the trouble:

- The stats endpoint returns a player's *entire* career in one response, so batching by
  athlete makes N seasons cost the same two requests as one. That is what makes reading
  the leaderboards affordable, and it is why 198 players now appear in more than one
  season — previously none did.
- The slice targets a **difficulty mix**, not the top N. Taking the highest-ranked players
  floods the set with household names: a first run came out 74% easy with only 60 experts,
  which would have starved the daily puzzle that draws from the expert pool.

Of the attempted records, **20 were dropped** — a 404 from the source, a season the API
has no row for, a stat line too thin to be a puzzle. Excluded and reported rather than
quietly filled in. A dataset you can defend is worth more than a complete one you can't.

## The agent

The games run entirely client-side. The agent is the engine that earns the claim.

```
question ──▶ ①  agent loop        Claude plans + calls MLB Stats API tools
                (answers ONLY from tool results — model memory is forbidden)
         ──▶ ②  draft             first answer, treated as suspect
         ──▶ ③  verification      second pass extracts every numeric claim and
                                  hunts for it in the raw payloads (structured output)
         ──▶ ④  rewrite           corrections applied, unsupported claims struck
         ──▶     final answer + claim-by-claim audit trail
```

Every stage streams to the UI as a typed `AgentEvent` over SSE, and can be recorded to
JSON so a hosted demo replays real runs at zero marginal cost.

## The eval

`eval/` holds a grounded harness: **16 questions whose expected answers were verified
against the live MLB Stats API with curl before the harness was ever run** — completed
seasons only, so the answers are stable. Number matching is whole-token, so an answer
containing "231" can never satisfy an expected "31". Batting averages carry an explicit
`0.0005` tolerance, because comparing `.322` as a float is its own small trap.

```bash
npm run eval        # requires ANTHROPIC_API_KEY
```

**Status: the harness is built and the ground truth is verified, but it has not been run
against the model yet — so this README does not quote an accuracy number.** Publishing a
figure the project hasn't measured would defeat the entire premise.

## Run it

```bash
npm install
npm run dev            # web on :5173, API on :8787
```

Both games work fully with no API key and no backend — the dataset is compiled in at
build time and loaded lazily when you enter a game.

```bash
# the agent's live mode and replay recording need a key:
export ANTHROPIC_API_KEY=sk-ant-...
npm run record         # record real agent runs into data/replays/
npm run eval           # run the grounded eval
```

Without a key the site still builds and serves; the agent console reports that live mode
is unavailable rather than failing.

## Stack

- **Agent** — Claude API, manual tool-use loop, structured outputs for the verification
  pass. Deliberately no LangChain or agent framework, so the loop stays legible in one
  file (`server/agent.ts`).
- **Data** — ESPN public API (game dataset, build time) and MLB Stats API (agent, run
  time). Payloads trimmed and capped before they reach the model.
- **Server** — Express + SSE. **Web** — React + Vite, design tokens, zero UI dependencies.
- **Types** — one shared contract (`shared/types.ts`) across agent, recorder, eval and UI.

## Repo map

```
shared/types.ts     the contract — events, replays, verification, eval, redline
server/             mlb.ts (tools) · agent.ts (loop + verifier) · index.ts (SSE API) · record.ts
eval/               grounded questions + harness → results.json
scripts/            build-statlines.ts — fetches the dataset from ESPN
src/lib/            redline.ts (report generation + grading) · credibility.ts · profile.ts
src/components/     redline/ · game/ · card/ · console/ · hero/
data/statlines/     index.ts — the 875-record dataset · meta.ts — headline counts only
data/replays/       recorded agent runs (generate with npm run record)
```

## A note on the bundle

The dataset is the biggest thing in the repo and grows every time a player is added,
so it is kept out of the landing page entirely. Both games are `lazy()`-loaded, which
lets the bundler hoist the dataset they share into a chunk the landing page never
requests; the landing quotes its headline figures from a generated `meta.ts` holding
three numbers.

It works. Going from 178 player-seasons to 875 grew the lazy dataset chunk from 13.7 kB
to 46.3 kB gzipped and left the landing bundle at **56.1 kB gzipped — byte for byte
unchanged**. The dataset can keep growing without costing the first impression anything.
