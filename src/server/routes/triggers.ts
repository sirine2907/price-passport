import { Hono } from 'hono';
import type { TriggerResponse } from '@devvit/web/shared';
import { createDailyPost } from '../core/post';

export const triggers = new Hono();

/** When a moderator installs the app, post today's puzzle straight away. */
triggers.post('/on-app-install', async (c) => {
  try {
    await createDailyPost();
  } catch (error) {
    console.error(`Error creating post on install: ${error}`);
  }
  return c.json<TriggerResponse>({}, 200);
});
