import { expect, test } from 'vitest';
import {
  daysUntil,
  formatMinutes,
  isOverdue,
  isStale,
  latestScorePercent,
  scoreSeries,
  streakDays,
  weekMinutes,
} from './progress';

function l(date: string, minutes: number, score: number | null = null, max: number | null = null) {
  return { studied_on: date, minutes, score, max_score: max };
}

test('streakDays: 今日まで3日連続', () => {
  expect(streakDays(['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-08'], '2026-12-08')).toBe(3);
});
test('streakDays: 今日まだでも昨日までの連続を数える', () => {
  expect(streakDays(['2026-12-06', '2026-12-07'], '2026-12-08')).toBe(2);
});
test('streakDays: 一昨日で止まっていれば 0', () => {
  expect(streakDays(['2026-12-06'], '2026-12-08')).toBe(0);
});
test('weekMinutes: 月曜からの合計だけ', () => {
  const logs = [l('2026-12-06', 30), l('2026-12-07', 60), l('2026-12-08', 20)];
  expect(weekMinutes(logs, '2026-12-08')).toBe(80);
});
test('scoreSeries / latestScorePercent', () => {
  const logs = [
    l('2026-12-08', 10, 72, 100),
    l('2026-12-01', 10, 55, 100),
    l('2026-12-05', 10, null, null),
    l('2026-12-03', 10, 19, 30),
  ];
  expect(scoreSeries(logs)).toEqual([55, 63, 72]);
  expect(latestScorePercent(logs)).toBe(72);
  expect(latestScorePercent([])).toBeNull();
});
test('daysUntil', () => {
  expect(daysUntil('2027-01-19', '2026-12-08')).toBe(42);
  expect(daysUntil(null, '2026-12-08')).toBeNull();
});
test('isOverdue', () => {
  expect(isOverdue({ due_on: '2026-12-07', done_at: null }, '2026-12-08')).toBe(true);
  expect(isOverdue({ due_on: '2026-12-08', done_at: null }, '2026-12-08')).toBe(false);
  expect(isOverdue({ due_on: '2026-12-01', done_at: '2026-12-02T00:00:00Z' }, '2026-12-08')).toBe(false);
});
test('isStale: 7日以上で true', () => {
  expect(isStale('2026-12-01', '2026-12-08')).toBe(true);
  expect(isStale('2026-12-02', '2026-12-08')).toBe(false);
  expect(isStale(null, '2026-12-08')).toBe(true);
});
test('formatMinutes', () => {
  expect(formatMinutes(380)).toBe('6時間20分');
  expect(formatMinutes(45)).toBe('45分');
  expect(formatMinutes(120)).toBe('2時間');
});
