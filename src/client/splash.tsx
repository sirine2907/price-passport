import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { ErrorResponse, InitResponse } from '../shared/api';
import { ROUNDS_PER_DAY, formatUsd } from '../shared/puzzle';

/** The small card people see in their Reddit feed. Kept light: one fetch, no heavy UI. */
export const Splash = () => {
  const [init, setInit] = useState<InitResponse | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch('/api/init');
        const data: InitResponse | ErrorResponse = await res.json();
        if (res.ok && 'type' in data) setInit(data);
      } catch (err) {
        console.error('splash init failed', err);
      }
    };
    void load();
  }, []);

  const played = init ? init.reveals.length : 0;
  const finished = played === ROUNDS_PER_DAY;
  const correct = init ? init.reveals.filter((r) => r.correct).length : 0;
  const teaser = init?.rounds[0];

  const cta = finished
    ? 'See results & leaderboard'
    : played > 0
      ? `Continue (${played}/${ROUNDS_PER_DAY})`
      : 'Play today’s 5';

  return (
    <main className="relative flex flex-col items-center justify-center min-h-screen gap-4 px-4 bg-[#fff8ec] dark:bg-stone-950 overflow-hidden">
      <span
        aria-hidden
        className="pointer-events-none absolute -top-6 -left-4 text-7xl opacity-20 rotate-[-15deg]"
      >
        🌍
      </span>
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-6 -right-2 text-7xl opacity-20 rotate-[12deg]"
      >
        ✈️
      </span>

      <p className="text-xs font-semibold uppercase tracking-widest text-stone-500 dark:text-stone-400">
        Price Passport{init ? ` #${init.day}` : ''}
      </p>

      {finished ? (
        <div className="text-center">
          <p className="text-stone-600 dark:text-stone-300">
            {init?.username ? `u/${init.username}, you` : 'You'} scored
          </p>
          <p className="text-5xl font-black text-stone-900 dark:text-white tabular-nums">
            {correct}/{ROUNDS_PER_DAY}
          </p>
          <p className="text-xl tracking-widest" aria-hidden>
            {init?.reveals.map((r) => (r.correct ? '🟩' : '🟥')).join('')}
          </p>
        </div>
      ) : (
        <div className="text-center">
          <p className="text-stone-600 dark:text-stone-300">
            <span aria-hidden>🍔</span> A Big Mac costs
          </p>
          <p className="text-5xl font-black text-stone-900 dark:text-white tabular-nums">
            {teaser ? formatUsd(teaser.usdPrice) : '$?.??'}
          </p>
          <p className="text-stone-600 dark:text-stone-300">
            Which country is it?
          </p>
          {teaser && (
            <p className="mt-2 text-2xl tracking-wide" aria-hidden>
              {teaser.options.map((o) => o.flag).join(' ')}
            </p>
          )}
        </div>
      )}

      <button
        className="h-11 px-6 rounded-full bg-[#d93900] hover:bg-[#c23300] text-white font-semibold cursor-pointer transition-colors"
        onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
      >
        {cta}
      </button>
      <p className="text-xs text-stone-500 dark:text-stone-400">
        5 rounds · new puzzle every day · keep your streak
      </p>
    </main>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
