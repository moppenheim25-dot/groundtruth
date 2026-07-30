# GroundTruth — positioning (from job-market research, July 2026)

## Who this project is for
Recruiters/hiring managers at sports-adjacent AI employers, reached via Handshake,
LinkedIn, and portfolio links. Research base: Dice, ZipRecruiter, Indeed job scans +
web research (July 2026).

## What sports-AI employers are hiring for (observed)
- **FanDuel** — largest sports-analytics employer right now (~34 open roles, up to
  Staff ML Engineer). Strong tilt toward AI-driven product development.
- **Bet365** — ML Engineer / MLOps roles ($86–120k, Denver).
- **MLB** — actively hiring, incl. early-career development programs.
- **Catapult Sports, Texas Sports Academy** — sports-specific AI roles; one posting
  literally titled "Senior AI Engineer — LLM Systems & RAG Optimization" ($108–164k).
- Cross-cutting skill asks in AI/LLM roles: **RAG pipelines, AI agents, LLM
  integration, evaluation, Python/TypeScript, production deployment, prompt
  engineering, cloud**.

## The documented pain GroundTruth answers
TechCrunch (Feb 2024): Google's Gemini and Microsoft's Copilot both **fabricated
Super Bowl LVIII stats** — invented final scores, fictional Mahomes rushing yards —
before the game was even played. Consumer AI sports apps (RotoBot, Stat AI) sell
insights but make no verifiability claims. Trust is the gap.

## Positioning line
"AI that talks sports is everywhere. AI you can trust with a number is not."
GroundTruth: every stat in every answer is traced to a raw MLB Stats API payload
before the user sees it — verified, corrected, or struck out.

## Skills-to-market mapping (for README + landing page)
| Employers ask for | GroundTruth demonstrates |
|---|---|
| AI agents / tool use | hand-built agentic loop on the Claude API (no framework) |
| RAG / grounding | answer-from-tools-only + claim-level source tracing |
| Evaluation | 16-question grounded eval harness with curl-verified ground truth |
| Hallucination mitigation | second-pass verifier: verified / corrected / unsupported |
| Production engineering | typed end-to-end TS, SSE streaming, replay architecture |
