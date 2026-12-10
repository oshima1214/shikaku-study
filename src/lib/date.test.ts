import { describe, expect, it, test } from 'vitest';
import { daysBetween, formatDayJa, todayJST, weekStartJST } from './date';

describe('date', () => {
  test('todayJST: UTC 15:30 は日本時間の翌日', () => {
    expect(todayJST(new Date('2026-12-07T15:30:00Z'))).toBe('2026-12-08');
    expect(todayJST(new Date('2026-12-07T14:59:00Z'))).toBe('2026-12-07');
  });
  test('weekStartJST: 月曜はじまり', () => {
    expect(weekStartJST('2026-12-08')).toBe('2026-12-07'); // 火→月
    expect(weekStartJST('2026-12-07')).toBe('2026-12-07'); // 月
    expect(weekStartJST('2026-12-13')).toBe('2026-12-07'); // 日
  });
  test('daysBetween', () => {
    expect(daysBetween('2026-12-01', '2026-12-08')).toBe(7);
    expect(daysBetween('2026-12-08', '2026-12-08')).toBe(0);
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
  });
});

describe('formatDayJa', () => {
  it('月日と曜日', () => {
    expect(formatDayJa('2026-12-10')).toBe('12月10日（木）');
    expect(formatDayJa('2027-01-03')).toBe('1月3日（日）');
  });
});
