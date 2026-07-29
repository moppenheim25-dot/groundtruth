/**
 * The GroundTruth agent: a hand-built tool-use loop on the Claude API, followed
 * by a verification pass that checks every numeric claim in the draft answer
 * against the raw tool payloads before anything is shown to the user.
 */

import Anthropic from '@anthropic-ai/sdk';
import { toolDefinitions, dispatchTool } from './tools.js';
import type {
  AgentEvent,
  ReplayRun,
  ToolCallRecord,
  VerificationReport,
  VerifiedClaim,
} from '../shared/types.js';

const MODEL = 'claude-opus-4-8';
const MAX_TOOL_ITERATIONS = 8;
const MAX_TOKENS = 8192;

const ANSWER_SYSTEM_PROMPT = `You are GroundTruth, a baseball statistics assistant.

Rules — these are absolute:
- Answer ONLY from the tool results in this conversation. Never use remembered statistics, even for famous players. If you have not fetched a number, you do not know it.
- Always resolve player names with search_player before requesting stats.
- Cite the season for every stat you mention.
- Prefer completed seasons. If the user does not name a season, use the most recent completed season (2024).
- Keep answers tight: direct answer first, then one or two sentences of context.`;

const VERIFICATION_SCHEMA = {
  type: 'object',
  properties: {
    claims: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          claim: { type: 'string' },
          status: { type: 'string', enum: ['verified', 'corrected', 'unsupported'] },
          source: { type: ['string', 'null'] },
          correctedTo: { type: 'string' },
          note: { type: 'string' },
        },
        required: ['claim', 'status', 'source'],
        additionalProperties: false,
      },
    },
  },
  required: ['claims'],
  additionalProperties: false,
} as const;

function buildReport(claims: VerifiedClaim[]): VerificationReport {
  return {
    claims,
    verifiedCount: claims.filter((c) => c.status === 'verified').length,
    correctedCount: claims.filter((c) => c.status === 'corrected').length,
    unsupportedCount: claims.filter((c) => c.status === 'unsupported').length,
  };
}

function extractText(content: Anthropic.ContentBlock[]): string {
  return content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim();
}

/** Parse the JSON text produced under output_config.format. */
function parseStructured<T>(content: Anthropic.ContentBlock[]): T {
  const text = extractText(content);
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`Verifier returned non-JSON output: ${text.slice(0, 200)}`);
  }
}

/**
 * Run the full agent pipeline for one question.
 * Emits AgentEvents as stages complete and returns the assembled ReplayRun.
 */
export async function runAgent(
  question: string,
  onEvent: (event: AgentEvent) => void,
): Promise<ReplayRun> {
  const client = new Anthropic();
  const startedAt = Date.now();
  const events: AgentEvent[] = [];
  const toolCalls: ToolCallRecord[] = [];

  const emit = (event: AgentEvent): void => {
    events.push(event);
    onEvent(event);
  };
  const now = (): number => Date.now() - startedAt;

  emit({ type: 'status', label: 'Planning data fetches', atMs: now() });

  /* ------------------------- stage 1: tool-use loop ------------------------ */

  const messages: Anthropic.MessageParam[] = [{ role: 'user', content: question }];
  let draft = '';

  for (let iteration = 0; iteration < MAX_TOOL_ITERATIONS; iteration += 1) {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: ANSWER_SYSTEM_PROMPT,
      tools: toolDefinitions as Anthropic.Tool[],
      messages,
    });

    if (response.stop_reason === 'pause_turn') {
      messages.push({ role: 'assistant', content: response.content });
      continue;
    }

    const toolUses = response.content.filter(
      (b): b is Anthropic.ToolUseBlock => b.type === 'tool_use',
    );

    if (response.stop_reason !== 'tool_use' || toolUses.length === 0) {
      draft = extractText(response.content);
      break;
    }

    messages.push({ role: 'assistant', content: response.content });

    const results: Anthropic.ToolResultBlockParam[] = [];
    for (const use of toolUses) {
      const callStart = Date.now();
      const input = use.input as Record<string, unknown>;
      try {
        const result = await dispatchTool(use.name, input);
        const record: ToolCallRecord = {
          id: use.id,
          name: use.name as ToolCallRecord['name'],
          input,
          result,
          ms: Date.now() - callStart,
        };
        toolCalls.push(record);
        emit({ type: 'tool_call', call: record, atMs: now() });
        results.push({
          type: 'tool_result',
          tool_use_id: use.id,
          content: JSON.stringify(result),
        });
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        const record: ToolCallRecord = {
          id: use.id,
          name: use.name as ToolCallRecord['name'],
          input,
          result: { error: message },
          ms: Date.now() - callStart,
        };
        toolCalls.push(record);
        emit({ type: 'tool_call', call: record, atMs: now() });
        results.push({
          type: 'tool_result',
          tool_use_id: use.id,
          content: `Error: ${message}`,
          is_error: true,
        });
      }
    }
    messages.push({ role: 'user', content: results });
  }

  if (!draft) {
    throw new Error('Agent did not produce an answer within the tool-iteration limit');
  }
  emit({ type: 'draft', text: draft, atMs: now() });

  /* ---------------------- stage 2: verification pass ----------------------- */

  emit({ type: 'status', label: 'Verifying every number against source payloads', atMs: now() });

  const payloadDump = toolCalls
    .map((c) => `[${c.id}] ${c.name}(${JSON.stringify(c.input)}) →\n${JSON.stringify(c.result)}`)
    .join('\n\n');

  const verifyResponse = await client.messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system:
      'You are a fact-checking auditor. You receive a draft answer and the raw API payloads it was based on. Extract EVERY numeric or statistical claim in the draft (stats, win totals, averages, ranks, counts — not season years used purely as labels). For each claim: status "verified" if the exact value appears in a payload (allow formatting differences like .311 vs 0.311 or 5,000 vs 5000), "corrected" if the payload contains a clearly-intended different value (set correctedTo), "unsupported" if no payload backs it. source = the tool call id and field where you found it, or null.',
    output_config: {
      format: { type: 'json_schema', schema: VERIFICATION_SCHEMA },
    },
    messages: [
      {
        role: 'user',
        content: `DRAFT ANSWER:\n${draft}\n\nRAW TOOL PAYLOADS:\n${payloadDump}`,
      },
    ],
  } as Anthropic.MessageCreateParamsNonStreaming);

  const { claims } = parseStructured<{ claims: VerifiedClaim[] }>(verifyResponse.content);
  const report = buildReport(claims);
  emit({ type: 'verification', report, atMs: now() });

  /* ----------------------- stage 3: final rewrite -------------------------- */

  let finalText = draft;
  if (report.correctedCount > 0 || report.unsupportedCount > 0) {
    emit({ type: 'status', label: 'Rewriting answer with corrections applied', atMs: now() });
    const fixes = claims
      .filter((c) => c.status !== 'verified')
      .map((c) =>
        c.status === 'corrected'
          ? `- Replace "${c.claim}" with "${c.correctedTo ?? ''}" (${c.note ?? 'per source payload'})`
          : `- Remove the unsupported claim "${c.claim}" entirely`,
      )
      .join('\n');

    const rewriteResponse = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system:
        'Apply the listed corrections to the draft conservatively. Change ONLY what the corrections require; keep all verified content word-for-word where possible. Return only the corrected answer text.',
      messages: [
        { role: 'user', content: `DRAFT:\n${draft}\n\nCORRECTIONS:\n${fixes}` },
      ],
    });
    finalText = extractText(rewriteResponse.content) || draft;
  }

  emit({ type: 'final', text: finalText, atMs: now() });

  return {
    id: `run-${startedAt}`,
    question,
    recordedAt: new Date(startedAt).toISOString(),
    model: MODEL,
    events,
  };
}
