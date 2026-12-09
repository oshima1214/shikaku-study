import { describe, expect, it } from 'vitest';
import { pickFilesToDelete } from './cleanup';

const f = (path: string, size: number, created_at: string) => ({ path, size, created_at });

describe('pickFilesToDelete', () => {
  it('90% ちょうどは超えていないので消さない', () => {
    expect(pickFilesToDelete([f('a', 50, '2026-01-01'), f('b', 40, '2026-01-02')], 100)).toEqual([]);
  });
  it('古い順に 80% 以下になるまで', () => {
    expect(pickFilesToDelete([f('b', 40, '2026-01-02'), f('a', 30, '2026-01-01'), f('c', 25, '2026-01-03')], 100)).toEqual(['a']);
    expect(pickFilesToDelete([f('a', 10, '2026-01-01'), f('b', 10, '2026-01-02'), f('c', 75, '2026-01-03')], 100)).toEqual(['a', 'b']);
  });
});
