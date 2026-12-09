import { describe, expect, it } from 'vitest';
import { buildProgressView, type Certification, type StudyLog } from './student';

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
