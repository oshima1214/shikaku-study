import { describe, expect, it } from 'vitest';
import { buildRings, ringOffset } from './rings';

describe('buildRings', () => {
  it('目標を超えたら ratio は 1 で止まり、value は実際の値', () => {
    const r = buildRings({ weekMinutes: 720, goalMinutes: 600, streakDays: 5, planDone: 0, planTotal: 0 });
    expect(r.study).toEqual({ value: 720, goal: 600, ratio: 1 });
    expect(r.streak.ratio).toBeCloseTo(5 / 7);
    expect(r.streak.goal).toBe(7);
    expect(r.plan.ratio).toBe(0);
  });
  it('連続日数は 7 日で頭打ち、目標 0 でも落ちない', () => {
    const r = buildRings({ weekMinutes: 0, goalMinutes: 0, streakDays: 10, planDone: 3, planTotal: 5 });
    expect(r.streak.ratio).toBe(1);
    expect(r.study.ratio).toBe(0);
    expect(r.plan).toEqual({ value: 3, goal: 5, ratio: 0.6 });
  });
});

describe('ringOffset', () => {
  it('円周 × (1 - ratio)', () => {
    expect(ringOffset(100, 0.25)).toBe(75);
    expect(ringOffset(100, 1)).toBe(0);
  });
});
