import { describe, expect, it } from 'vitest';
import { homeSummary } from './homeSummary';
import type { ProgressViewModel } from './student';

const cert = (name: string, days: number | null): ProgressViewModel['certs'][number] => ({
  id: name,
  name,
  examDate: null,
  daysUntilExam: days,
  weekMinutes: 0,
  totalMinutes: 0,
  scores: [],
  recent: [],
  coverage: null,
  units: [],
});
const model = (certs: ProgressViewModel['certs'], streakDays = 3, weekMinutesAll = 135): ProgressViewModel => ({
  empty: certs.length === 0,
  streakDays,
  weekMinutesAll,
  planDone: 0,
  planTotal: 0,
  recent: [],
  certs,
  endedCerts: [],
});

describe('homeSummary', () => {
  it('連続日数・今週・目標の割合・いちばん近い試験', () => {
    expect(homeSummary(model([cert('簿記', 60), cert('基本情報', 37), cert('過去', -3)]), 300)).toEqual({
      streak: 3,
      weekMinutes: 135,
      goalMinutes: 300,
      percent: 45,
      nearest: { name: '基本情報', days: 37 },
    });
  });
  it('試験日がない・過ぎたものだけなら nearest は null。今日の試験は 0 日', () => {
    expect(homeSummary(model([cert('a', null), cert('b', -1)]), 300).nearest).toBeNull();
    expect(homeSummary(model([cert('c', 0)]), 300).nearest).toEqual({ name: 'c', days: 0 });
  });
  it('目標 0 なら 0%、目標を超えたら 100%', () => {
    expect(homeSummary(model([], 0, 100), 0).percent).toBe(0);
    expect(homeSummary(model([], 0, 900), 300).percent).toBe(100);
  });
});
