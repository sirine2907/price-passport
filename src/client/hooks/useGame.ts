import { useCallback, useEffect, useState } from 'react';
import type {
  ErrorResponse,
  GuessResponse,
  InitResponse,
  Leaderboard,
  Reveal,
  Stats,
} from '../../shared/api';

export type GameState = {
  status: 'loading' | 'error' | 'ready';
  error: string | null;
  init: InitResponse | null;
  reveals: Reveal[];
  stats: Stats | null;
  leaderboard: Leaderboard | null;
  submitting: boolean;
  /** How many rounds the player has moved past (lets each answer show before the next question). */
  seen: number;
};

const isError = (x: unknown): x is ErrorResponse =>
  typeof x === 'object' && x !== null && 'status' in x && x.status === 'error';

export const useGame = () => {
  const [state, setState] = useState<GameState>({
    status: 'loading',
    error: null,
    init: null,
    reveals: [],
    stats: null,
    leaderboard: null,
    submitting: false,
    seen: 0,
  });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, status: 'loading', error: null }));
    try {
      const res = await fetch('/api/init');
      const data: InitResponse | ErrorResponse = await res.json();
      if (!res.ok || isError(data)) {
        throw new Error(isError(data) ? data.message : `HTTP ${res.status}`);
      }
      const init = data;
      setState((s) => ({
        ...s,
        status: 'ready',
        init,
        reveals: init.reveals,
        stats: init.stats,
        leaderboard: init.leaderboard,
        seen: init.reveals.length,
      }));
    } catch (err) {
      console.error('init failed', err);
      setState((s) => ({
        ...s,
        status: 'error',
        error: err instanceof Error ? err.message : 'Something went wrong',
      }));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const guess = useCallback(
    async (code: string) => {
      if (state.submitting || !state.init) return;
      const round = state.reveals.length;
      setState((s) => ({ ...s, submitting: true }));
      try {
        const res = await fetch('/api/guess', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ round, code }),
        });
        const data: GuessResponse | ErrorResponse = await res.json();
        if (!res.ok || isError(data)) {
          // 409 = already answered (e.g. played in another tab): resync from the server.
          if (res.status === 409) {
            await load();
            return;
          }
          throw new Error(isError(data) ? data.message : `HTTP ${res.status}`);
        }
        const g = data;
        setState((s) => ({
          ...s,
          submitting: false,
          reveals: [...s.reveals, g.reveal],
          stats: g.stats ?? s.stats,
          leaderboard: g.leaderboard ?? s.leaderboard,
        }));
      } catch (err) {
        console.error('guess failed', err);
        setState((s) => ({
          ...s,
          submitting: false,
          error:
            err instanceof Error ? err.message : 'Could not save your guess',
        }));
      } finally {
        setState((s) => (s.submitting ? { ...s, submitting: false } : s));
      }
    },
    [state.submitting, state.init, state.reveals.length, load]
  );

  const next = useCallback(() => {
    setState((s) => ({ ...s, seen: Math.min(s.seen + 1, s.reveals.length) }));
  }, []);

  return { ...state, guess, next, reload: load } as const;
};
