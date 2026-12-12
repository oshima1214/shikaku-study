import { describe, expect, it } from 'vitest';
import { celebrationKey, shouldCelebrate } from './celebrate';

describe('達成の演出', () => {
  it('勉強時間・連続日数は週ごと、予定の達成は日ごとのキー', () => {
    expect(celebrationKey('study', '2026-12-11')).toBe('celebrated:study:2026-12-07');
    expect(celebrationKey('streak', '2026-12-13')).toBe('celebrated:streak:2026-12-07');
    expect(celebrationKey('plan', '2026-12-11')).toBe('celebrated:plan:2026-12-11');
  });
  it('一周していて、まだ見ていないときだけ', () => {
    expect(shouldCelebrate(1, false)).toBe(true);
    expect(shouldCelebrate(0.99, false)).toBe(false);
    expect(shouldCelebrate(1, true)).toBe(false);
  });
});
