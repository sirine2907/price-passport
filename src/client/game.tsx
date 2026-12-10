import './index.css';

import { StrictMode, useState, type MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { canRunAsUser, showLoginPrompt, showToast } from '@devvit/web/client';
import { useGame } from './hooks/useGame';
import {
  ROUNDS_PER_DAY,
  formatLocal,
  formatUsd,
  shareText,
} from '../shared/puzzle';
import type { InitResponse, Leaderboard, Reveal, Stats } from '../shared/api';

const prettyDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });

const dataMonth = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

const Progress = ({
  reveals,
  current,
}: {
  reveals: Reveal[];
  current: number;
}) => (
  <div
    className="flex gap-1.5"
    aria-label={`Round ${Math.min(current + 1, ROUNDS_PER_DAY)} of ${ROUNDS_PER_DAY}`}
  >
    {Array.from({ length: ROUNDS_PER_DAY }, (_, i) => {
      const r = reveals[i];
      const color = r
        ? r.correct
          ? 'bg-emerald-500'
          : 'bg-rose-500'
        : i === current
          ? 'bg-amber-400'
          : 'bg-stone-300 dark:bg-stone-700';
      return <span key={i} className={`h-2 w-7 rounded-full ${color}`} />;
    })}
  </div>
);

const Header = ({
  init,
  reveals,
  current,
}: {
  init: InitResponse;
  reveals: Reveal[];
  current: number;
}) => (
  <header className="flex items-center justify-between w-full">
    <div>
      <p className="text-xs font-semibold uppercase tracking-widest text-stone-500 dark:text-stone-400">
        Price Passport #{init.day}
      </p>
      <p className="text-sm text-stone-600 dark:text-stone-300">
        {prettyDate(init.date)}
      </p>
    </div>
    <Progress reveals={reveals} current={current} />
  </header>
);

const QuestionCard = ({
  init,
  index,
  reveal,
  submitting,
  onGuess,
  onNext,
}: {
  init: InitResponse;
  index: number;
  reveal: Reveal | undefined;
  submitting: boolean;
  onGuess: (code: string) => void;
  onNext: () => void;
}) => {
  const round = init.rounds[index]!;
  return (
    <section className="flex flex-col items-center gap-5 w-full">
      <div className="text-center">
        <p className="text-base text-stone-600 dark:text-stone-300">
          <span aria-hidden>🍔</span> A Big Mac costs
        </p>
        <p className="text-6xl font-black tracking-tight text-stone-900 dark:text-white tabular-nums">
          {formatUsd(round.usdPrice)}
        </p>
        <p className="text-base text-stone-600 dark:text-stone-300">
          Which country is it?
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 w-full">
        {round.options.map((o) => {
          let style =
            'bg-white dark:bg-stone-800 border-stone-200 dark:border-stone-700 hover:border-amber-400 active:scale-[0.98]';
          if (reveal) {
            if (o.code === reveal.answer.code)
              style = 'bg-emerald-50 dark:bg-emerald-950 border-emerald-500';
            else if (o.code === reveal.guessCode)
              style = 'bg-rose-50 dark:bg-rose-950 border-rose-500';
            else
              style =
                'bg-white dark:bg-stone-800 border-stone-200 dark:border-stone-700 opacity-50';
          }
          return (
            <button
              key={o.code}
              disabled={!!reveal || submitting}
              onClick={() => onGuess(o.code)}
              className={`flex flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2 py-4 transition cursor-pointer disabled:cursor-default ${style}`}
            >
              <span className="text-4xl leading-none" aria-hidden>
                {o.flag}
              </span>
              <span className="text-sm font-semibold text-stone-800 dark:text-stone-100 text-center">
                {o.name}
              </span>
            </button>
          );
        })}
      </div>

      {reveal && (
        <div className="flex flex-col items-center gap-3 w-full">
          <p className="text-center text-stone-700 dark:text-stone-200">
            <span className="font-bold">
              {reveal.correct ? 'Correct! ' : 'Not quite. '}
            </span>
            In {reveal.answer.flag} {reveal.answer.name} a Big Mac is{' '}
            <span className="font-semibold">
              {formatLocal(reveal.answer.localPrice, reveal.answer.currency)}
            </span>
            .
          </p>
          <button
            onClick={onNext}
            className="h-12 w-full rounded-full bg-stone-900 dark:bg-white text-white dark:text-stone-900 font-semibold cursor-pointer"
          >
            {index === ROUNDS_PER_DAY - 1 ? 'See my results' : 'Next'}
          </button>
        </div>
      )}
    </section>
  );
};

const StatsRow = ({ stats }: { stats: Stats }) => (
  <div className="grid grid-cols-4 gap-2 w-full text-center">
    {[
      ['Played', stats.played],
      ['Streak', stats.streak],
      ['Best', stats.bestStreak],
      ['Perfect', stats.perfectDays],
    ].map(([label, value]) => (
      <div key={label} className="rounded-xl bg-white dark:bg-stone-800 py-2">
        <p className="text-2xl font-bold text-stone-900 dark:text-white tabular-nums">
          {value}
        </p>
        <p className="text-xs text-stone-500 dark:text-stone-400">{label}</p>
      </div>
    ))}
  </div>
);

const Distribution = ({ lb, mine }: { lb: Leaderboard; mine: number }) => {
  const max = Math.max(1, ...lb.distribution);
  return (
    <div className="w-full">
      <p className="text-sm font-semibold text-stone-700 dark:text-stone-200 mb-2">
        How {lb.players} {lb.players === 1 ? 'player' : 'players'} did today
      </p>
      <div className="flex flex-col gap-1">
        {lb.distribution
          .map((count, score) => ({ count, score }))
          .reverse()
          .map(({ count, score }) => (
            <div key={score} className="flex items-center gap-2 text-sm">
              <span className="w-8 text-right tabular-nums text-stone-600 dark:text-stone-300">
                {score}/5
              </span>
              <div className="flex-1 h-5 rounded bg-stone-200/60 dark:bg-stone-800">
                <div
                  className={`h-5 rounded ${score === mine ? 'bg-amber-400' : 'bg-stone-400 dark:bg-stone-600'}`}
                  style={{
                    width: `${Math.max(count ? 6 : 0, (count / max) * 100)}%`,
                  }}
                />
              </div>
              <span className="w-8 tabular-nums text-stone-600 dark:text-stone-300">
                {count}
              </span>
            </div>
          ))}
      </div>
    </div>
  );
};

const LeaderboardList = ({ lb }: { lb: Leaderboard }) => {
  const meInTop = lb.me && lb.top.some((e) => e.username === lb.me?.username);
  const rows = meInTop || !lb.me ? lb.top : [...lb.top, lb.me];
  return (
    <div className="w-full">
      <p className="text-sm font-semibold text-stone-700 dark:text-stone-200 mb-2">
        Leaderboard
      </p>
      <ol className="flex flex-col rounded-xl bg-white dark:bg-stone-800 divide-y divide-stone-100 dark:divide-stone-700">
        {rows.map((e) => (
          <li
            key={e.username}
            className={`flex items-center gap-3 px-3 py-2 text-sm ${e.username === lb.me?.username ? 'font-bold' : ''}`}
          >
            <span className="w-6 text-right tabular-nums text-stone-500">
              {e.rank}
            </span>
            <span className="flex-1 truncate text-stone-800 dark:text-stone-100">
              u/{e.username}
            </span>
            <span className="tabular-nums text-stone-700 dark:text-stone-200">
              {e.correct}/5
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
        Ties go to whoever finished first.
      </p>
    </div>
  );
};

const Results = ({
  init,
  reveals,
  stats,
  lb,
}: {
  init: InitResponse;
  reveals: Reveal[];
  stats: Stats | null;
  lb: Leaderboard | null;
}) => {
  const [sharing, setSharing] = useState(false);
  const correct = reveals.filter((r) => r.correct).length;
  const text = shareText(
    init.day,
    reveals.map((r) => r.correct),
    init.isToday ? (stats?.streak ?? 0) : 0
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Result copied, paste it in the comments!');
    } catch {
      showToast('Could not copy');
    }
  };

  const postComment = async (e: MouseEvent) => {
    setSharing(true);
    try {
      const allowed = await canRunAsUser(e.nativeEvent);
      if (!allowed) {
        await copy();
        return;
      }
      const res = await fetch('/api/share', { method: 'POST' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showToast('Posted your result!');
    } catch (err) {
      console.error('share failed', err);
      await copy();
    } finally {
      setSharing(false);
    }
  };

  const headline =
    correct === 5
      ? 'Perfect passport! 🌍'
      : correct >= 3
        ? 'Well travelled! ✈️'
        : correct >= 1
          ? 'Keep exploring 🧭'
          : 'Lost luggage 🧳';

  return (
    <section className="flex flex-col items-center gap-5 w-full">
      <div className="text-center">
        <p className="text-lg font-semibold text-stone-700 dark:text-stone-200">
          {headline}
        </p>
        <p className="text-6xl font-black text-stone-900 dark:text-white tabular-nums">
          {correct}/{ROUNDS_PER_DAY}
        </p>
        <p className="text-2xl tracking-widest mt-1" aria-hidden>
          {reveals.map((r) => (r.correct ? '🟩' : '🟥')).join('')}
        </p>
      </div>

      {init.username ? (
        <div className="flex gap-2 w-full">
          <button
            onClick={(e) => void postComment(e)}
            disabled={sharing}
            className="flex-1 h-12 rounded-full bg-[#d93900] hover:bg-[#c23300] text-white font-semibold cursor-pointer disabled:opacity-60"
          >
            {sharing ? 'Posting…' : 'Post my result'}
          </button>
          <button
            onClick={() => void copy()}
            className="h-12 px-5 rounded-full border-2 border-stone-300 dark:border-stone-600 text-stone-800 dark:text-stone-100 font-semibold cursor-pointer"
          >
            Copy
          </button>
        </div>
      ) : (
        <button
          onClick={() => showLoginPrompt()}
          className="w-full h-12 rounded-full bg-[#d93900] text-white font-semibold cursor-pointer"
        >
          Log in to save your streak
        </button>
      )}

      {!init.isToday && (
        <p className="text-sm text-center text-stone-600 dark:text-stone-300 rounded-xl bg-amber-100 dark:bg-amber-950 px-3 py-2">
          This was the {prettyDate(init.date)} puzzle. Today's puzzle is in a
          new post, and only today's counts for your streak.
        </p>
      )}

      {stats && <StatsRow stats={stats} />}
      {lb && lb.players > 0 && <Distribution lb={lb} mine={correct} />}
      {lb && lb.top.length > 0 && <LeaderboardList lb={lb} />}

      <div className="w-full">
        <p className="text-sm font-semibold text-stone-700 dark:text-stone-200 mb-2">
          Today's answers
        </p>
        <ul className="flex flex-col gap-1 text-sm text-stone-700 dark:text-stone-200">
          {reveals.map((r, i) => (
            <li key={i} className="flex justify-between gap-2">
              <span>
                {r.correct ? '✅' : '❌'} {r.answer.flag} {r.answer.name}
              </span>
              <span className="tabular-nums text-stone-500 dark:text-stone-400">
                {formatLocal(r.answer.localPrice, r.answer.currency)} ={' '}
                {formatUsd(r.answer.usdPrice)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export const App = () => {
  const {
    status,
    error,
    init,
    reveals,
    stats,
    leaderboard,
    submitting,
    seen,
    guess,
    next,
    reload,
  } = useGame();

  if (status !== 'ready') {
    if (status === 'error') {
      return (
        <main className="flex flex-col items-center justify-center min-h-screen gap-3 p-6 bg-[#fff8ec] dark:bg-stone-950">
          <p className="text-stone-700 dark:text-stone-200">{error}</p>
          <button
            onClick={() => void reload()}
            className="h-11 px-6 rounded-full bg-stone-900 text-white cursor-pointer"
          >
            Try again
          </button>
        </main>
      );
    }
    return (
      <main className="flex items-center justify-center min-h-screen bg-[#fff8ec] dark:bg-stone-950">
        <p className="text-5xl animate-bounce" aria-label="Loading">
          🍔
        </p>
      </main>
    );
  }
  if (!init) return null;

  const done = seen >= ROUNDS_PER_DAY;
  return (
    <main className="min-h-screen bg-[#fff8ec] dark:bg-stone-950">
      <div className="mx-auto flex max-w-md flex-col items-center gap-6 px-4 py-5">
        <Header init={init} reveals={reveals} current={seen} />
        {error && <p className="text-sm text-rose-600">{error}</p>}
        {done ? (
          <Results
            init={init}
            reveals={reveals}
            stats={stats}
            lb={leaderboard}
          />
        ) : (
          <QuestionCard
            key={seen}
            init={init}
            index={seen}
            reveal={reveals[seen]}
            submitting={submitting}
            onGuess={(code) => void guess(code)}
            onNext={next}
          />
        )}
        <footer className="text-center text-xs text-stone-500 dark:text-stone-400">
          Prices: The Economist Big Mac Index ({dataMonth(init.dataDate)}),
          converted to US dollars.
          {!init.username && ' Playing logged out: your score won’t be saved.'}
        </footer>
      </div>
    </main>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
