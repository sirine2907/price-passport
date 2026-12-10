import { ROUNDS_PER_DAY, addDays, type Round } from '../../shared/puzzle.ts';
import type { Country } from '../../shared/countries.ts';
import type {
  CountryOption,
  PublicRound,
  Reveal,
  Stats,
} from '../../shared/api.ts';

export type StoredStats = Record<string, string | undefined>;

const toOption = (c: Country): CountryOption => ({
  code: c.code,
  name: c.name,
  flag: c.flag,
});

/** The client only ever sees the price and the 4 options, never which one is right. */
export const publicRounds = (rounds: Round[]): PublicRound[] =>
  rounds.map((r) => ({
    usdPrice: r.answer.usdPrice,
    options: r.options.map(toOption),
  }));

export const buildReveal = (round: Round, guessCode: string): Reveal => ({
  correct: guessCode === round.answer.code,
  guessCode,
  answer: {
    ...toOption(round.answer),
    localPrice: round.answer.localPrice,
    currency: round.answer.currency,
    usdPrice: round.answer.usdPrice,
  },
});

/** A streak is still alive if the last finished puzzle was today or yesterday. */
export const isStreakAlive = (
  lastDate: string | undefined,
  today: string
): boolean => lastDate === today || lastDate === addDays(today, -1);

export const statsFromStored = (raw: StoredStats, today: string): Stats => {
  if (!raw.played)
    return { played: 0, streak: 0, bestStreak: 0, perfectDays: 0 };
  return {
    played: Number(raw.played) || 0,
    streak: isStreakAlive(raw.lastDate, today) ? Number(raw.streak) || 0 : 0,
    bestStreak: Number(raw.bestStreak) || 0,
    perfectDays: Number(raw.perfectDays) || 0,
  };
};

/** New stored stats after a player finishes today's puzzle with `correct` right answers. */
export const statsAfterFinish = (
  raw: StoredStats,
  today: string,
  correct: number
): Record<string, string> => {
  const continuing = raw.lastDate === addDays(today, -1);
  const streak = continuing ? (Number(raw.streak) || 0) + 1 : 1;
  return {
    played: String((Number(raw.played) || 0) + 1),
    streak: String(streak),
    bestStreak: String(Math.max(streak, Number(raw.bestStreak) || 0)),
    perfectDays: String(
      (Number(raw.perfectDays) || 0) + (correct === ROUNDS_PER_DAY ? 1 : 0)
    ),
    lastDate: today,
  };
};
