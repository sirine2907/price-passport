import type { Country } from './countries.ts';

export const ROUNDS_PER_DAY = 5;
export const OPTIONS_PER_ROUND = 4;
/** Distractor prices must differ from the answer by at least this many USD, so every round is fair. */
export const MIN_PRICE_GAP_USD = 0.5;
/** Day #1 of the game. */
export const EPOCH_DATE = '2026-12-01';

export type Round = {
  answer: Country;
  options: Country[];
};

/** YYYY-MM-DD in UTC. */
export const toDateKey = (d: Date): string => d.toISOString().slice(0, 10);

export const isDateKey = (s: unknown): s is string =>
  typeof s === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

export const addDays = (dateKey: string, days: number): string => {
  const d = new Date(`${dateKey}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return toDateKey(d);
};

export const dayNumber = (dateKey: string): number =>
  Math.round(
    (Date.parse(`${dateKey}T00:00:00Z`) -
      Date.parse(`${EPOCH_DATE}T00:00:00Z`)) /
      86_400_000
  ) + 1;

/** FNV-1a string hash -> 32-bit seed. */
const hashString = (s: string): number => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
};

/** Mulberry32 seeded PRNG: same seed -> same sequence on every server. */
const mulberry32 = (seed: number) => {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const shuffle = <T>(items: readonly T[], rand: () => number): T[] => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = out[i]!;
    out[i] = out[j]!;
    out[j] = tmp;
  }
  return out;
};

/**
 * Builds the puzzle for a given day. Deterministic: everyone gets the same
 * rounds for the same date, and nothing needs to be stored.
 */
export const generatePuzzle = (
  dateKey: string,
  countries: readonly Country[],
  salt = 'price-passport-v1'
): Round[] => {
  const rand = mulberry32(hashString(`${salt}:${dateKey}`));
  const answers = shuffle(countries, rand).slice(0, ROUNDS_PER_DAY);

  return answers.map((answer) => {
    const candidates = shuffle(
      countries.filter(
        (c) =>
          c.code !== answer.code &&
          Math.abs(c.usdPrice - answer.usdPrice) >= MIN_PRICE_GAP_USD
      ),
      rand
    );
    // Also keep distractors apart from each other where possible, so no two options look identical.
    const distractors: Country[] = [];
    for (const c of candidates) {
      if (distractors.length === OPTIONS_PER_ROUND - 1) break;
      if (distractors.every((d) => d.usdPrice !== c.usdPrice))
        distractors.push(c);
    }
    return { answer, options: shuffle([answer, ...distractors], rand) };
  });
};

/** Higher is better: more correct answers first, then whoever finished earlier. */
export const leaderboardScore = (
  correct: number,
  finishedAtMs: number
): number => correct * 1e10 + (1e10 - Math.floor(finishedAtMs / 1000));

export const correctFromScore = (score: number): number =>
  Math.floor(score / 1e10);

export const shareText = (
  day: number,
  results: readonly boolean[],
  streak: number
): string => {
  const correct = results.filter(Boolean).length;
  const grid = results.map((r) => (r ? '🟩' : '🟥')).join('');
  const streakText = streak > 1 ? ` · 🔥 ${streak}-day streak` : '';
  return `🍔 Price Passport #${day} — ${correct}/${results.length}\n${grid}${streakText}`;
};

export const formatUsd = (n: number): string => `$${n.toFixed(2)}`;

export const formatLocal = (amount: number, currency: string): string =>
  `${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${currency}`;
