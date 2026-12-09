import { describe, it, expect } from 'vitest';
import { trimHistory } from './history';
import type { AiTurn } from './provider';

const make = (n: number, firstRole: 'user' | 'model' = 'user'): AiTurn[] =>
  Array.from({ length: n }, (_, i) => ({
    role: (i % 2 === 0) === (firstRole === 'user') ? 'user' : 'model',
    text: `t${i}`,
  }));

describe('trimHistory', () => {
  it('keeps the latest 20 and starts with user', () => {
    const r = trimHistory(make(25));
    expect(r.length).toBeLessThanOrEqual(20);
    expect(r[0].role).toBe('user');
    expect(r[r.length - 1].text).toBe('t24');
  });
  it('drops a leading model turn', () => {
    // 25 turns: last 20 start at index 5 (model) -> dropped
    const r = trimHistory(make(25));
    expect(r).toHaveLength(19);
    expect(r[0].text).toBe('t6');
  });
  it('keeps short history as is', () => {
    expect(trimHistory(make(3))).toHaveLength(3);
  });
  it('honors max', () => {
    expect(trimHistory(make(10), 4).length).toBeLessThanOrEqual(4);
  });
});
