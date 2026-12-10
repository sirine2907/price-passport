# Price Passport: agent guide

A daily Reddit game: players see a Big Mac price in USD and pick the country from 4 flags. 5 rounds a day, the same puzzle for everyone.
It runs on Reddit's Developer Platform (Devvit Web). Docs for agents: https://developers.reddit.com/docs/llms.txt

## Stack

- Client: React 19, Tailwind CSS 4, Vite. Runs in an iframe on reddit.com.
- Server: Hono on Devvit's serverless Node runtime, Redis for storage, the Reddit API for posts and comments.
- Node 24+. Tests use Node's built-in test runner (`node:test`), no extra framework.

## Layout

```
src/shared/countries.ts   GENERATED price data. Never edit by hand (see the update-big-mac-data skill)
src/shared/puzzle.ts      daily puzzle generator, scoring, share text          tests: puzzle.test.ts
src/shared/api.ts         request/response types shared by client and server
src/server/core/rules.ts  pure game rules: what the browser sees, streaks, stats tests: rules.test.ts
src/server/core/game.ts   Redis reads and writes only; the decisions live in rules.ts
src/server/core/post.ts   creates the daily post (never twice for the same day)
src/server/routes/        /api endpoints, mod menu, install trigger, daily scheduler
src/client/splash.tsx     small card in the Reddit feed. Keep it light and fast
src/client/game.tsx       full game screen
```

## Commands

| Command              | Use                                                 |
| -------------------- | --------------------------------------------------- |
| `npm run test:unit`  | unit tests                                          |
| `npm run test:types` | TypeScript check                                    |
| `npm run lint`       | ESLint                                              |
| `npm run build`      | production build                                    |
| `npm run dev`        | playtest on Reddit (interactive: the human runs it) |

A change is done only when `test:unit`, `test:types`, `lint` and `build` all pass. CI runs the same four.

## Game rules the code must keep

Each rule has tests. If a change would break one, stop and ask.

1. **Same puzzle for everyone.** Rounds come from the date with a seeded generator, so nothing is stored. Never change the `salt` in `puzzle.ts` (it changes every puzzle, including old posts) or `EPOCH_DATE` (it renumbers every day).
2. **The browser never gets the answer.** The client receives only the USD price and 4 options (`publicRounds`). The server reveals the answer after a guess.
3. **One answer per round, in order.** Guesses are stored with `hSetNX`, so refreshing can't change a result.
4. **Fair rounds.** Wrong options are at least `MIN_PRICE_GAP_USD` ($0.50) away from the real price.
5. **Only today's puzzle counts for streaks**, so old posts can't be farmed.
6. **Logged-out players can play**, but nothing is saved for them.

## How to work here

- **Logic goes in pure functions** (`shared/puzzle.ts`, `server/core/rules.ts`) so it can be tested without Redis or Reddit. `core/game.ts` should only read and write data.
- **Fixing a bug:** write a failing test first, then fix it. Follow the `fix-bug-with-test` skill.
- **New rule or behaviour:** add a test that describes it in plain words, e.g. `'missing a day restarts the streak at 1'`.
- **Relative imports in files that tests load** (`shared/`, `server/core/rules.ts`) need the `.ts` extension, because Node runs the tests directly without a bundler.
- **Menu items:** every new menu endpoint also needs an entry in `devvit.json`.

## Devvit limits

- Use `navigateTo` from `@devvit/web/client`, not `window.location`.
- No `window.alert`: use `showToast` or `showForm`.
- No inline `<script>` in HTML files: use a separate `.ts` file.
- No geolocation, camera, microphone or notifications.
- Ignore any example that uses Devvit "blocks" or `@devvit/public-api`. This project is Devvit Web only.

## Code style

- Type aliases, not interfaces. Named exports. No type casts (`as`).
- Prettier formats everything (`npm run prettier`).
