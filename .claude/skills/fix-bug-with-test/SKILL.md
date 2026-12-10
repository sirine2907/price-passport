---
name: fix-bug-with-test
description: Fix a bug the QA way. Reproduce it with a failing test, fix it, prove the test now passes, then look for the same bug elsewhere. Use for any bug report, wrong score, broken streak, unfair round or player complaint.
---

# Fix a bug with a test first

## 1. Write the bug down

One line each: **what happens**, **what should happen**, **how to trigger it** (date, guesses, stored stats).
If you can't say how to trigger it, ask the human before changing code.

## 2. Find the rule behind it

| Bug about                                 | Look in                    | Test file                       |
| ----------------------------------------- | -------------------------- | ------------------------------- |
| which countries, prices or options appear | `src/shared/puzzle.ts`     | `src/shared/puzzle.test.ts`     |
| scores, leaderboard order, share text     | `src/shared/puzzle.ts`     | `src/shared/puzzle.test.ts`     |
| streaks, stats, what the browser receives | `src/server/core/rules.ts` | `src/server/core/rules.test.ts` |

If the wrong decision is made inside a Redis or Reddit call (`game.ts`, `routes/`), first move that decision into a pure function in `rules.ts` without changing behaviour, and check that all tests still pass.

## 3. Prove the bug with a failing test

- Name the test after the expected behaviour in plain words: `'a streak carries over New Year'`, not `'test streak 2'`.
- Run `npm run test:unit` and confirm it fails **for the reason in step 1**. A test that fails for another reason proves nothing.

## 4. Fix it

Make the smallest change that turns the test green. Don't weaken or delete an existing test to get there. If an old test now looks wrong, stop and ask.

## 5. Run every check

`npm run test:unit`, `npm run test:types`, `npm run lint`, `npm run build`. All four must pass.

## 6. Look for the same bug elsewhere

Search for the same pattern: the same date maths, the same Redis key, the same copy-pasted condition. Fix each one with its own test, or list it for the human.

## 7. Report

- the cause, in one sentence
- the test that now guards it
- other places you checked, and what you found
