import { describe, expect, it } from 'vitest';
import { badgeLabel } from './TabBar';

describe('badgeLabel', () => {
  it('0 以下は出さない', () => {
    expect(badgeLabel(0)).toBeNull();
    expect(badgeLabel(-1)).toBeNull();
  });
  it('1〜9 はそのまま', () => {
    expect(badgeLabel(1)).toBe('1');
    expect(badgeLabel(3)).toBe('3');
    expect(badgeLabel(9)).toBe('9');
  });
  it('10 以上は 9+', () => {
    expect(badgeLabel(10)).toBe('9+');
    expect(badgeLabel(120)).toBe('9+');
  });
});
