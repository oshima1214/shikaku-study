import { describe, expect, it } from 'vitest';
import type { Certification, PlanItem, StudyLog } from './student';
import { buildStudentRows, type ClassStudent } from './teacher';

const today = '2026-12-09'; // 水曜

const stu = (id: string, display_name = id): ClassStudent => ({ id, display_name, account_name: `${id}-acc` });
const cert = (o: Partial<Certification> & { id: string; student_id: string }): Certification => ({
  name: o.id,
  exam_date: null,
  ended_at: null,
  created_at: '2026-01-01T00:00:00Z',
  ...o,
});
const log = (o: Partial<StudyLog> & { id: string; student_id: string; studied_on: string }): StudyLog => ({
  certification_id: 'c',
  minutes: 30,
  memo: null,
  score: null,
  max_score: null,
  created_at: '2026-01-01T00:00:00Z',
  ...o,
});
const item = (o: Partial<PlanItem> & { id: string; student_id: string; certification_id: string }): PlanItem => ({
  due_on: '2026-12-20',
  title: 't',
  done_at: null,
  position: 0,
  created_at: '2026-01-01T00:00:00Z',
  ...o,
});

describe('buildStudentRows', () => {
  it('表示名の localeCompare(ja) 順に並ぶ', () => {
    const students = [stu('1', '佐藤'), stu('2', '鈴木'), stu('3', '青木')];
    const rows = buildStudentRows(students, [], [], [], today);
    const expected = ['佐藤', '鈴木', '青木'].sort((a, b) => a.localeCompare(b, 'ja'));
    expect(rows.map((r) => r.displayName)).toEqual(expected);
  });

  it('記録なしの生徒は lastLoggedOn null・stale', () => {
    const [r] = buildStudentRows([stu('a')], [], [], [], today);
    expect(r).toMatchObject({
      id: 'a',
      accountName: 'a-acc',
      lastLoggedOn: null,
      daysSinceLast: null,
      stale: true,
      weekMinutes: 0,
      latestScore: null,
      overdueCount: 0,
      certNames: [],
    });
  });

  it('最後の記録が12日前なら daysSinceLast 12・stale', () => {
    const logs = [
      log({ id: 'l1', student_id: 'a', studied_on: '2026-11-27' }),
      log({ id: 'l0', student_id: 'a', studied_on: '2026-11-01' }),
    ];
    const [r] = buildStudentRows([stu('a')], [], logs, [], today);
    expect(r.lastLoggedOn).toBe('2026-11-27');
    expect(r.daysSinceLast).toBe(12);
    expect(r.stale).toBe(true);
  });

  it('今日記録があれば stale でない。今週の分・最新点数を出す。他の生徒の記録は混ざらない', () => {
    const logs = [
      log({ id: 'l1', student_id: 'a', studied_on: today, minutes: 45, score: 8, max_score: 10 }),
      log({ id: 'l2', student_id: 'a', studied_on: '2026-12-07', minutes: 15, score: 5, max_score: 10 }),
      log({ id: 'l3', student_id: 'b', studied_on: today, minutes: 99 }),
    ];
    const [r] = buildStudentRows([stu('a')], [], logs, [], today);
    expect(r.weekMinutes).toBe(60);
    expect(r.latestScore).toBe(80);
    expect(r.daysSinceLast).toBe(0);
    expect(r.stale).toBe(false);
  });

  it('終了した資格は certNames に入らない', () => {
    const certs = [
      cert({ id: 'c1', student_id: 'a', name: '基本情報' }),
      cert({ id: 'c2', student_id: 'a', name: '簿記', ended_at: '2026-10-01T00:00:00Z' }),
      cert({ id: 'c3', student_id: 'b', name: '別の人' }),
    ];
    const [r] = buildStudentRows([stu('a')], certs, [], [], today);
    expect(r.certNames).toEqual(['基本情報']);
  });

  it('overdueCount は予定から数える（終わったもの・期限内・他の生徒は除く）', () => {
    const certs = [cert({ id: 'c1', student_id: 'a' })];
    const items = [
      item({ id: 'i1', student_id: 'a', certification_id: 'c1', due_on: '2026-12-01' }),
      item({ id: 'i2', student_id: 'a', certification_id: 'c1', due_on: '2026-12-02', done_at: '2026-12-03T00:00:00Z' }),
      item({ id: 'i3', student_id: 'a', certification_id: 'c1', due_on: '2026-12-31' }),
      item({ id: 'i4', student_id: 'b', certification_id: 'cb', due_on: '2026-12-01' }),
    ];
    const [r] = buildStudentRows([stu('a')], certs, [], items, today);
    expect(r.overdueCount).toBe(1);
  });
});
