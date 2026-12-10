import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COUNTRIES } from '../../shared/countries.ts';
import {
  OPTIONS_PER_ROUND,
  ROUNDS_PER_DAY,
  addDays,
  generatePuzzle,
} from '../../shared/puzzle.ts';
import {
  buildReveal,
  isStreakAlive,
  publicRounds,
  statsAfterFinish,
  statsFromStored,
} from './rules.ts';

const TODAY = '2026-12-10';

void test('the browser never receives the answer', () => {
  for (let i = 0; i < 365; i++) {
    const rounds = generatePuzzle(addDays('2026-12-01', i), COUNTRIES);
    for (const round of publicRounds(rounds)) {
      assert.deepEqual(Object.keys(round).sort(), ['options', 'usdPrice']);
      for (const option of round.options)
        assert.deepEqual(Object.keys(option).sort(), ['code', 'flag', 'name']);
    }
  }
});

void test('the right answer is not always in the same slot', () => {
  const slotCounts = Array.from({ length: OPTIONS_PER_ROUND }, () => 0);
  for (let i = 0; i < 365; i++) {
    for (const r of generatePuzzle(addDays('2026-12-01', i), COUNTRIES)) {
      const slot = r.options.findIndex((o) => o.code === r.answer.code);
      slotCounts[slot]! += 1;
    }
  }
  const total = 365 * ROUNDS_PER_DAY;
  for (const count of slotCounts) assert.ok(count > total * 0.15, `${count}`);
});

void test('a reveal says whether the guess was right', () => {
  const [round] = generatePuzzle(TODAY, COUNTRIES);
  const wrong = round!.options.find((o) => o.code !== round!.answer.code)!;
  assert.equal(buildReveal(round!, round!.answer.code).correct, true);
  assert.equal(buildReveal(round!, wrong.code).correct, false);
  assert.equal(buildReveal(round!, wrong.code).answer.code, round!.answer.code);
});

void test('a streak stays alive until a day is missed', () => {
  assert.ok(isStreakAlive(TODAY, TODAY));
  assert.ok(isStreakAlive('2026-12-09', TODAY));
  assert.ok(!isStreakAlive('2026-12-08', TODAY));
  assert.ok(!isStreakAlive(undefined, TODAY));
  assert.ok(isStreakAlive('2026-12-31', '2027-01-01'));
});

void test('a new player has empty stats', () => {
  assert.deepEqual(statsFromStored({}, TODAY), {
    played: 0,
    streak: 0,
    bestStreak: 0,
    perfectDays: 0,
  });
});

void test('stats show a broken streak as 0 but keep the best streak', () => {
  const stored = {
    played: '9',
    streak: '6',
    bestStreak: '6',
    perfectDays: '2',
    lastDate: '2026-12-07',
  };
  assert.deepEqual(statsFromStored(stored, TODAY), {
    played: 9,
    streak: 0,
    bestStreak: 6,
    perfectDays: 2,
  });
});

void test('finishing the day after the last game continues the streak', () => {
  const stored = {
    played: '3',
    streak: '3',
    bestStreak: '5',
    perfectDays: '1',
    lastDate: '2026-12-09',
  };
  assert.deepEqual(statsAfterFinish(stored, TODAY, ROUNDS_PER_DAY), {
    played: '4',
    streak: '4',
    bestStreak: '5',
    perfectDays: '2',
    lastDate: TODAY,
  });
});

void test('missing a day restarts the streak at 1', () => {
  const stored = {
    played: '3',
    streak: '3',
    bestStreak: '3',
    perfectDays: '0',
    lastDate: '2026-12-08',
  };
  const next = statsAfterFinish(stored, TODAY, 2);
  assert.equal(next.streak, '1');
  assert.equal(next.bestStreak, '3');
  assert.equal(next.perfectDays, '0');
});

void test('the best streak goes up when the current streak passes it', () => {
  const stored = {
    played: '5',
    streak: '5',
    bestStreak: '5',
    perfectDays: '0',
    lastDate: '2026-12-09',
  };
  assert.equal(statsAfterFinish(stored, TODAY, 3).bestStreak, '6');
});

void test('the first game ever starts every counter at 1', () => {
  assert.deepEqual(statsAfterFinish({}, TODAY, 4), {
    played: '1',
    streak: '1',
    bestStreak: '1',
    perfectDays: '0',
    lastDate: TODAY,
  });
});

void test('a streak carries over New Year', () => {
  const stored = {
    played: '1',
    streak: '1',
    bestStreak: '1',
    perfectDays: '0',
    lastDate: '2026-12-31',
  };
  assert.equal(statsAfterFinish(stored, '2027-01-01', 1).streak, '2');
});
