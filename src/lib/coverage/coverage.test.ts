import { describe, expect, it } from 'vitest';
import { computeCoverage, groupUnitsBySection, type CertUnit } from './coverage';

function unit(section: string | null, position: number, status = 0): CertUnit {
  return {
    id: `u${position}`,
    student_id: 's',
    certification_id: 'c',
    section,
    title: `単元${position}`,
    status,
    position,
    created_at: '2026-12-10T00:00:00Z',
    updated_at: '2026-12-10T00:00:00Z',
  };
}

describe('computeCoverage', () => {
  it('単元がなければ null', () => {
    expect(computeCoverage([])).toBeNull();
  });
  it('復習済み1・読んだ1 → 67%', () => {
    expect(computeCoverage([{ status: 3 }, { status: 1 }])).toEqual({ percent: 67, counts: [0, 1, 0, 1], total: 2 });
  });
  it('23単元中 復習済み1・読んだ1 → 6%', () => {
    const units = [{ status: 3 }, { status: 1 }, ...Array.from({ length: 21 }, () => ({ status: 0 }))];
    expect(computeCoverage(units)?.percent).toBe(6);
  });
});

describe('groupUnitsBySection', () => {
  it('区分なしが先頭、ほかは最初に出た順。中は position 順', () => {
    const groups = groupUnitsBySection([unit('B', 3), unit('A', 2), unit(null, 1), unit('B', 0)]);
    expect(groups.map((g) => g.section)).toEqual([null, 'B', 'A']);
    expect(groups[1].units.map((u) => u.position)).toEqual([0, 3]);
  });
});
