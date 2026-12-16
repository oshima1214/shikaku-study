import { describe, expect, it } from 'vitest';
import { dayState, monthGrid, scheduleSummary, tasksOn, weekOf, type ScheduleTask } from './view';

const task = (o: Partial<ScheduleTask> & { id: string; due_on: string }): ScheduleTask => ({
  certification_id: 'c',
  unit_id: null,
  kind: 'read',
  title: o.id,
  position: 0,
  done_at: null,
  ...o,
});
const today = '2026-12-11';
const DONE = '2026-12-10T10:00:00Z';

describe('dayState', () => {
  const tasks = [
    task({ id: 'a', due_on: '2026-12-09', done_at: DONE }),
    task({ id: 'b', due_on: '2026-12-09', done_at: DONE }),
    task({ id: 'c', due_on: '2026-12-10', done_at: DONE }),
    task({ id: 'd', due_on: '2026-12-10' }),
    task({ id: 'e', due_on: '2026-12-08' }),
    task({ id: 'f', due_on: '2026-12-11' }),
    task({ id: 'g', due_on: '2026-12-12' }),
  ];
  it('全部 done / 一部 partial / 過ぎた日で0 missed / 今日以降で未 planned / なし none', () => {
    expect(dayState(tasks, '2026-12-09', today)).toBe('done');
    expect(dayState(tasks, '2026-12-10', today)).toBe('partial');
    expect(dayState(tasks, '2026-12-08', today)).toBe('missed');
    expect(dayState(tasks, '2026-12-11', today)).toBe('planned');
    expect(dayState(tasks, '2026-12-12', today)).toBe('planned');
    expect(dayState(tasks, '2026-12-13', today)).toBe('none');
  });
});

describe('monthGrid', () => {
  it('日曜はじまりの週ごと。月の外は null', () => {
    const g = monthGrid('2026-12');
    expect(g[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    expect(g[g.length - 1]).toContain('2026-12-31');
    expect(g.every((w) => w.length === 7)).toBe(true);
    const f = monthGrid('2027-02');
    expect(f.length).toBeGreaterThanOrEqual(4);
    expect(f.flat().filter(Boolean)).toHaveLength(28);
    expect(f[f.length - 1]).toContain('2027-02-28');
  });
});

describe('scheduleSummary', () => {
  it('チェックした割合と試験までの日数', () => {
    const tasks = [0, 1, 2, 3, 4, 5].map((i) => task({ id: `t${i}`, due_on: '2026-12-20', done_at: i < 3 ? DONE : null }));
    expect(scheduleSummary(tasks, today, '2027-01-22')).toEqual({ daysLeft: 42, done: 3, total: 6, percent: 50 });
    expect(scheduleSummary([], today, null)).toEqual({ daysLeft: null, done: 0, total: 0, percent: 0 });
  });
});

describe('tasksOn', () => {
  it('その日のやることを position 順に', () => {
    const tasks = [task({ id: 'b', due_on: today, position: 1 }), task({ id: 'x', due_on: '2026-12-12' }), task({ id: 'a', due_on: today })];
    expect(tasksOn(tasks, today).map((t) => t.id)).toEqual(['a', 'b']);
  });
});

describe('weekOf', () => {
  it('その日を含む日曜はじまりの7日（月をまたいでもよい）', () => {
    expect(weekOf('2026-12-16')).toEqual(['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19']);
    expect(weekOf('2026-12-31')).toEqual(['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(weekOf('2026-12-13')[0]).toBe('2026-12-13');
  });
});
