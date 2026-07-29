/**
 * Drives the console from either source:
 *  - replay mode: plays a recorded ReplayRun back with its original atMs pacing
 *  - live mode: streams AgentEvents over SSE from POST /api/ask
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { AgentEvent, ReplayRun } from '@shared/types';

export type RunPhase = 'idle' | 'running' | 'done' | 'error';

export interface AgentRunState {
  phase: RunPhase;
  events: AgentEvent[];
  question: string | null;
}

const REPLAY_SPEED = 2.2; // replays play back faster than real time

export function useAgentRun() {
  const [state, setState] = useState<AgentRunState>({ phase: 'idle', events: [], question: null });
  const timersRef = useRef<number[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  const reset = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    abortRef.current?.abort();
    abortRef.current = null;
    setState({ phase: 'idle', events: [], question: null });
  }, []);

  useEffect(() => reset, [reset]);

  const pushEvent = useCallback((event: AgentEvent) => {
    setState((prev) => ({
      ...prev,
      events: [...prev.events, event],
      phase: event.type === 'final' ? 'done' : event.type === 'error' ? 'error' : prev.phase,
    }));
  }, []);

  const playReplay = useCallback(
    (run: ReplayRun) => {
      reset();
      setState({ phase: 'running', events: [], question: run.question });
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      run.events.forEach((event) => {
        const delay = reduced ? 0 : event.atMs / REPLAY_SPEED;
        const timer = window.setTimeout(() => pushEvent(event), delay);
        timersRef.current.push(timer);
      });
    },
    [pushEvent, reset],
  );

  const askLive = useCallback(
    async (question: string) => {
      reset();
      setState({ phase: 'running', events: [], question });
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const res = await fetch('/api/ask', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ question }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          const body = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(body?.error ?? `request failed (${res.status})`);
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';
          for (const frame of frames) {
            const data = frame.replace(/^data: /, '').trim();
            if (data) pushEvent(JSON.parse(data) as AgentEvent);
          }
        }
      } catch (err: unknown) {
        if (controller.signal.aborted) return;
        const message = err instanceof Error ? err.message : String(err);
        pushEvent({ type: 'error', message, atMs: 0 });
      }
    },
    [pushEvent, reset],
  );

  return { state, playReplay, askLive, reset };
}
