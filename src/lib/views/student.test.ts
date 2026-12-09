import { describe, expect, it } from 'vitest';
import { buildProgressView, buildScheduleView, type Certification, type PlanItem, type StudyLog } from './student';

const cert = (o: Partial<Certification> & { id: string }): Certification => ({
  student_id: 's',
  name: o.id,
  exam_date: null,
  ended_at: null,
  created_at: '2026-01-01T00:00:00Z',
  ...o,
});
const log = (o: Partial<StudyLog> & { id: string; certification_id: string; studied_on: string }): StudyLog => ({
  student_id: 's',
  minutes: 30,
  memo: null,
  score: null,
  max_score: null,
  created_at: '2026-01-01T00:00:00Z',
  ...o,
});
const today = '2026-12-09'; // 水曜

describe('buildProgressView', () => {
  it('資格 0 件なら empty', () => {
    const v = buildProgressView([], [], today);
    expect(v.empty).toBe(true);
    expect(v.certs).toEqual([]);
    expect(v.streakDays).toBe(0);
  });
  it('終了した資格は endedCerts に入り、終了済みだけなら empty', () => {
    const v = buildProgressView(
      [cert({ id: 'a', ended_at: '2026-06-01T00:00:00Z' })],
      [log({ id: 'l', certification_id: 'a', studied_on: '2026-05-01', minutes: 90 })],
      today,
    );
    expect(v.empty).toBe(true);
    expect(v.certs).toEqual([]);
    expect(v.endedCerts).toEqual([{ id: 'a', name: 'a', totalMinutes: 90 }]);
  });
  it('試験日の近い順、試験日なしは最後', () => {
    const v = buildProgressView(
      [
        cert({ id: 'none' }),
        cert({ id: 'late', exam_date: '2027-03-01' }),
        cert({ id: 'soon', exam_date: '2026-12-20' }),
      ],
      [],
      today,
    );
    expect(v.certs.map((c) => c.id)).toEqual(['soon', 'late', 'none']);
    expect(v.certs[0].daysUntilExam).toBe(11);
    expect(v.certs[2].daysUntilExam).toBeNull();
  });
  it('streakDays は資格をまたいで数える', () => {
    const v = buildProgressView(
      [cert({ id: 'a' }), cert({ id: 'b' })],
      [
        log({ id: '1', certification_id: 'a', studied_on: '2026-12-09' }),
        log({ id: '2', certification_id: 'b', studied_on: '2026-12-08' }),
        log({ id: '3', certification_id: 'a', studied_on: '2026-12-07' }),
      ],
      today,
    );
    expect(v.streakDays).toBe(3);
  });
  it('資格ごとの集計・点数・直近5件（新しい順）', () => {
    const logs = [4, 5, 6, 7, 8, 9].map((d) =>
      log({
        id: `l${d}`,
        certification_id: 'a',
        studied_on: `2026-12-0${d}`,
        minutes: 10,
        score: d === 4 || d === 5 ? 50 * (d - 3) - 25 : null,
        max_score: d === 4 || d === 5 ? 100 : null,
      }),
    );
    const v = buildProgressView([cert({ id: 'a' }), cert({ id: 'b' })], logs, today);
    const a = v.certs.find((c) => c.id === 'a')!;
    expect(a.totalMinutes).toBe(60);
    expect(a.weekMinutes).toBe(30); // 12/7 月〜
    expect(a.scores).toEqual([25, 75]);
    expect(a.recent.map((l) => l.id)).toEqual(['l9', 'l8', 'l7', 'l6', 'l5']);
    expect(v.certs.find((c) => c.id === 'b')!.recent).toEqual([]);
  });
});

const item = (o: Partial<PlanItem> & { id: string; certification_id: string }): PlanItem => ({
  student_id: 's',
  due_on: '2026-12-20',
  title: o.id,
  done_at: null,
  position: 0,
  created_at: '2026-01-01T00:00:00Z',
  ...o,
});

describe('buildScheduleView', () => {
  it('資格 0 件なら empty', () => {
    const v = buildScheduleView([], [], today);
    expect(v.empty).toBe(true);
    expect(v.certs).toEqual([]);
  });
  it('期限が昨日で未完了は overdue、完了済みは overdue でない', () => {
    const v = buildScheduleView(
      [cert({ id: 'a', exam_date: '2027-01-10' })],
      [
        item({ id: 'x', certification_id: 'a', due_on: '2026-12-08' }),
        item({ id: 'y', certification_id: 'a', due_on: '2026-12-08', done_at: '2026-12-07T00:00:00Z', position: 1 }),
      ],
      today,
    );
    const c = v.certs[0];
    expect(c.items[0]).toMatchObject({ id: 'x', overdue: true, done: false });
    expect(c.items[1]).toMatchObject({ id: 'y', overdue: false, done: true });
    expect(c.overdueCount).toBe(1);
    expect(c.examDate).toBe('2027-01-10');
    expect(c.daysUntilExam).toBe(32);
  });
  it('position 順、同じなら due_on 順', () => {
    const v = buildScheduleView(
      [cert({ id: 'a' })],
      [
        item({ id: 'p2', certification_id: 'a', position: 2 }),
        item({ id: 'p1late', certification_id: 'a', position: 1, due_on: '2026-12-25' }),
        item({ id: 'p1early', certification_id: 'a', position: 1, due_on: '2026-12-21' }),
      ],
      today,
    );
    expect(v.certs[0].items.map((i) => i.id)).toEqual(['p1early', 'p1late', 'p2']);
  });
  it('終了した資格と他資格の項目は含めない', () => {
    const v = buildScheduleView(
      [cert({ id: 'a' }), cert({ id: 'b', ended_at: '2026-12-01T00:00:00Z' })],
      [item({ id: 'i', certification_id: 'b' })],
      today,
    );
    expect(v.certs.map((c) => c.id)).toEqual(['a']);
    expect(v.certs[0].items).toEqual([]);
  });
});
