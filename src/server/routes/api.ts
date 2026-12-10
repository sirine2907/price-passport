import { Hono } from 'hono';
import { context, reddit } from '@devvit/web/server';
import { DATA_DATE } from '../../shared/countries';
import {
  OPTIONS_PER_ROUND,
  ROUNDS_PER_DAY,
  dayNumber,
  isDateKey,
  shareText,
  toDateKey,
} from '../../shared/puzzle';
import type {
  ErrorResponse,
  GuessRequest,
  GuessResponse,
  InitResponse,
  ShareResponse,
} from '../../shared/api';
import {
  getGuesses,
  getLeaderboard,
  getStats,
  puzzleFor,
  recordFinish,
  recordGuess,
} from '../core/game';
import { buildReveal, publicRounds } from '../core/rules';

export const api = new Hono();

const today = () => toDateKey(new Date());

/** The puzzle date comes from the post, so old posts keep showing their own day. */
const puzzleDate = (): string => {
  const raw = context.postData?.date;
  const t = today();
  if (isDateKey(raw) && raw <= t) return raw;
  return t;
};

const error = (message: string): ErrorResponse => ({
  status: 'error',
  message,
});

api.get('/init', async (c) => {
  try {
    const date = puzzleDate();
    const t = today();
    const rounds = puzzleFor(date);
    const { userId } = context;
    const username = (await reddit.getCurrentUsername()) ?? null;

    if (!userId || !username) {
      return c.json<InitResponse>({
        type: 'init',
        date,
        day: dayNumber(date),
        isToday: date === t,
        dataDate: DATA_DATE,
        username: null,
        rounds: publicRounds(rounds),
        reveals: [],
        stats: null,
        leaderboard: null,
      });
    }

    const guesses = await getGuesses(date, userId);
    const reveals = guesses.map((g, i) => buildReveal(rounds[i]!, g));
    const done = guesses.length === ROUNDS_PER_DAY;
    const [stats, leaderboard] = await Promise.all([
      getStats(userId, t),
      done ? getLeaderboard(date, username) : Promise.resolve(null),
    ]);

    return c.json<InitResponse>({
      type: 'init',
      date,
      day: dayNumber(date),
      isToday: date === t,
      dataDate: DATA_DATE,
      username,
      rounds: publicRounds(rounds),
      reveals,
      stats,
      leaderboard,
    });
  } catch (err) {
    console.error('init failed', err);
    return c.json(error('Could not load today’s puzzle.'), 500);
  }
});

api.post('/guess', async (c) => {
  let body: GuessRequest;
  try {
    body = await c.req.json<GuessRequest>();
  } catch {
    return c.json(error('Bad request'), 400);
  }
  const { round, code } = body;
  if (
    !Number.isInteger(round) ||
    round < 0 ||
    round >= ROUNDS_PER_DAY ||
    typeof code !== 'string'
  ) {
    return c.json(error('Bad request'), 400);
  }

  try {
    const date = puzzleDate();
    const t = today();
    const rounds = puzzleFor(date);
    const current = rounds[round]!;
    if (
      !current.options.some((o) => o.code === code) ||
      current.options.length !== OPTIONS_PER_ROUND
    ) {
      return c.json(error('That country isn’t an option.'), 400);
    }

    const { userId } = context;
    const username = (await reddit.getCurrentUsername()) ?? null;

    // Logged-out players can still play; their result just isn't saved.
    if (!userId || !username) {
      return c.json<GuessResponse>({
        type: 'guess',
        reveal: buildReveal(current, code),
        done: round === ROUNDS_PER_DAY - 1,
        stats: null,
        leaderboard: null,
      });
    }

    const result = await recordGuess(date, userId, round, code);
    if (!result.ok) return c.json(error(result.message), 409);

    const done = result.guesses.length === ROUNDS_PER_DAY;
    if (result.justFinished) {
      const correct = result.guesses.filter(
        (g, i) => g === rounds[i]!.answer.code
      ).length;
      await recordFinish({ date, today: t, userId, username, correct });
    }

    const [stats, leaderboard] = await Promise.all([
      getStats(userId, t),
      done ? getLeaderboard(date, username) : Promise.resolve(null),
    ]);

    return c.json<GuessResponse>({
      type: 'guess',
      reveal: buildReveal(current, code),
      done,
      stats,
      leaderboard,
    });
  } catch (err) {
    console.error('guess failed', err);
    return c.json(error('Could not save your guess. Try again.'), 500);
  }
});

/** Posts the player's emoji result grid as a comment, from their own account. */
api.post('/share', async (c) => {
  try {
    const { userId, postId } = context;
    if (!userId || !postId) return c.json(error('Log in to share.'), 401);

    const date = puzzleDate();
    const rounds = puzzleFor(date);
    const guesses = await getGuesses(date, userId);
    if (guesses.length !== ROUNDS_PER_DAY)
      return c.json(error('Finish the puzzle first.'), 400);

    const results = guesses.map((g, i) => g === rounds[i]!.answer.code);
    const stats = await getStats(userId, today());
    const comment = await reddit.submitComment({
      id: postId,
      text: shareText(
        dayNumber(date),
        results,
        date === today() ? stats.streak : 0
      ),
      runAs: 'USER',
    });
    return c.json<ShareResponse>({ type: 'share', commentId: comment.id });
  } catch (err) {
    console.error('share failed', err);
    return c.json(error('Could not post the comment.'), 500);
  }
});
