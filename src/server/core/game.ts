import { redis } from '@devvit/web/server';
import { COUNTRIES } from '../../shared/countries';
import {
  ROUNDS_PER_DAY,
  correctFromScore,
  generatePuzzle,
  leaderboardScore,
  type Round,
} from '../../shared/puzzle';
import type { Leaderboard, Stats } from '../../shared/api';
import { statsAfterFinish, statsFromStored } from './rules';

const keys = {
  progress: (date: string, userId: string) => `day:${date}:u:${userId}`,
  leaderboard: (date: string) => `day:${date}:lb`,
  distribution: (date: string) => `day:${date}:dist`,
  stats: (userId: string) => `stats:${userId}`,
  dailyPost: (date: string) => `post:${date}`,
};

export const puzzleFor = (date: string): Round[] =>
  generatePuzzle(date, COUNTRIES);

/** Guesses the user has already made for this date, in round order. */
export const getGuesses = async (
  date: string,
  userId: string
): Promise<string[]> => {
  const progress = await redis.hGetAll(keys.progress(date, userId));
  const guesses: string[] = [];
  for (let i = 0; i < ROUNDS_PER_DAY; i++) {
    const g = progress[`g${i}`];
    if (!g) break;
    guesses.push(g);
  }
  return guesses;
};

export type GuessResult =
  | { ok: true; guesses: string[]; justFinished: boolean }
  | { ok: false; message: string };

/**
 * Records one guess. Each round can only be answered once (hSetNX), and rounds
 * must be answered in order, so refreshing or replaying can't change a result.
 */
export const recordGuess = async (
  date: string,
  userId: string,
  round: number,
  code: string
): Promise<GuessResult> => {
  const key = keys.progress(date, userId);
  const existing = await getGuesses(date, userId);
  if (round !== existing.length) {
    return { ok: false, message: 'That round was already answered.' };
  }
  const added = await redis.hSetNX(key, `g${round}`, code);
  if (!added) return { ok: false, message: 'That round was already answered.' };
  await redis.expire(key, 60 * 60 * 24 * 60);

  const guesses = [...existing, code];
  let justFinished = false;
  if (guesses.length === ROUNDS_PER_DAY) {
    justFinished =
      (await redis.hSetNX(key, 'finishedAt', String(Date.now()))) === 1;
  }
  return { ok: true, guesses, justFinished };
};

export const getStats = async (userId: string, today: string): Promise<Stats> =>
  statsFromStored(await redis.hGetAll(keys.stats(userId)), today);

/** Called once when a user finishes a day's puzzle. */
export const recordFinish = async (opts: {
  date: string;
  today: string;
  userId: string;
  username: string;
  correct: number;
}): Promise<void> => {
  const { date, today, userId, username, correct } = opts;

  await redis.zAdd(keys.leaderboard(date), {
    member: username,
    score: leaderboardScore(correct, Date.now()),
  });
  await redis.hIncrBy(keys.distribution(date), String(correct), 1);

  // Only today's puzzle counts towards streaks, so old posts can't be farmed.
  if (date !== today) return;
  const statsKey = keys.stats(userId);
  const raw = await redis.hGetAll(statsKey);
  await redis.hSet(statsKey, statsAfterFinish(raw, today, correct));
};

export const getLeaderboard = async (
  date: string,
  username: string | null
): Promise<Leaderboard> => {
  const lbKey = keys.leaderboard(date);
  const [topRaw, players, distRaw] = await Promise.all([
    redis.zRange(lbKey, 0, 9, { by: 'rank', reverse: true }),
    redis.zCard(lbKey),
    redis.hGetAll(keys.distribution(date)),
  ]);

  const top = topRaw.map((e, i) => ({
    rank: i + 1,
    username: e.member,
    correct: correctFromScore(e.score),
  }));

  let me: Leaderboard['me'] = null;
  if (username) {
    const [ascRank, score] = await Promise.all([
      redis.zRank(lbKey, username),
      redis.zScore(lbKey, username),
    ]);
    if (ascRank !== undefined && score !== undefined) {
      me = {
        rank: players - ascRank,
        username,
        correct: correctFromScore(score),
      };
    }
  }

  const distribution = Array.from(
    { length: ROUNDS_PER_DAY + 1 },
    (_, i) => Number(distRaw[String(i)]) || 0
  );

  return { top, me, players, distribution };
};

export const getDailyPostId = async (
  date: string
): Promise<string | undefined> => redis.get(keys.dailyPost(date));

export const setDailyPostId = async (
  date: string,
  postId: string
): Promise<void> => {
  await redis.set(keys.dailyPost(date), postId);
};
