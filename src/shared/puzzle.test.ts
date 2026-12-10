import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COUNTRIES } from './countries.ts';
import {
  MIN_PRICE_GAP_USD,
  OPTIONS_PER_ROUND,
  ROUNDS_PER_DAY,
  addDays,
  correctFromScore,
  dayNumber,
  generatePuzzle,
  isDateKey,
  leaderboardScore,
  shareText,
} from './puzzle.ts';

void test('same date gives the same puzzle', () => {
  const a = generatePuzzle('2026-12-10', COUNTRIES);
  const b = generatePuzzle('2026-12-10', COUNTRIES);
  assert.deepEqual(a, b);
});

void test('different dates give different puzzles', () => {
  const a = generatePuzzle('2026-12-10', COUNTRIES).map((r) => r.answer.code);
  const b = generatePuzzle('2026-12-11', COUNTRIES).map((r) => r.answer.code);
  assert.notDeepEqual(a, b);
});

void test('every round over two years is fair and well-formed', () => {
  for (let i = 0; i < 730; i++) {
    const date = addDays('2026-12-01', i);
    const rounds = generatePuzzle(date, COUNTRIES);
    assert.equal(rounds.length, ROUNDS_PER_DAY);
    assert.equal(
      new Set(rounds.map((r) => r.answer.code)).size,
      ROUNDS_PER_DAY,
      date
    );
    for (const r of rounds) {
      assert.equal(r.options.length, OPTIONS_PER_ROUND, date);
      assert.equal(
        new Set(r.options.map((o) => o.code)).size,
        OPTIONS_PER_ROUND,
        date
      );
      assert.ok(
        r.options.some((o) => o.code === r.answer.code),
        date
      );
      for (const o of r.options) {
        if (o.code === r.answer.code) continue;
        assert.ok(
          Math.abs(o.usdPrice - r.answer.usdPrice) >= MIN_PRICE_GAP_USD,
          date
        );
      }
    }
  }
});

void test('dates and day numbers', () => {
  assert.equal(dayNumber('2026-12-01'), 1);
  assert.equal(dayNumber('2027-01-01'), 32);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.ok(isDateKey('2026-12-10'));
  assert.ok(!isDateKey('2026-13-45'));
  assert.ok(!isDateKey('hello'));
});

void test('leaderboard ranks more correct first, then earlier finish', () => {
  const t = Date.parse('2026-12-10T12:00:00Z');
  assert.ok(leaderboardScore(5, t + 60_000) > leaderboardScore(4, t));
  assert.ok(leaderboardScore(3, t) > leaderboardScore(3, t + 1000));
  assert.equal(correctFromScore(leaderboardScore(4, t)), 4);
  assert.equal(correctFromScore(leaderboardScore(0, t)), 0);
});

void test('share text', () => {
  assert.equal(
    shareText(10, [true, false, true, true, true], 3),
    '🍔 Price Passport #10 — 4/5\n🟩🟥🟩🟩🟩 · 🔥 3-day streak'
  );
});

void test('dataset has sane prices', () => {
  assert.equal(COUNTRIES.length, 53);
  for (const c of COUNTRIES)
    assert.ok(c.usdPrice > 1 && c.usdPrice < 15, c.name);
});
