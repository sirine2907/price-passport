import { reddit } from '@devvit/web/server';
import { dayNumber, toDateKey } from '../../shared/puzzle';
import { getDailyPostId, setDailyPostId } from './game';

const prettyDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

/**
 * Creates the post for a day's puzzle. If one already exists for that date
 * (e.g. the daily job ran twice), it returns the existing post id instead.
 */
export const createDailyPost = async (
  date: string = toDateKey(new Date())
): Promise<{ id: string; created: boolean }> => {
  const existing = await getDailyPostId(date);
  if (existing) return { id: existing, created: false };

  const day = dayNumber(date);
  const post = await reddit.submitCustomPost({
    title: `🍔 Price Passport #${day} (${prettyDate(date)}): Guess the country from the Big Mac price!`,
    postData: { date },
    textFallback: {
      text: `Price Passport #${day}: a daily game. A Big Mac costs $X here: which country is it? Open this post on new Reddit or the app to play.`,
    },
  });
  await setDailyPostId(date, post.id);
  return { id: post.id, created: true };
};
