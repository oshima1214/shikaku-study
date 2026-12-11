import { describe, expect, it } from 'vitest';
import type { CertUnit } from '@/lib/coverage/coverage';
import { buildProgressView, buildScheduleView, computeMove, weekStrip, type Certification, type PlanItem, type StudyLog } from './student';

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
    const v = buildProgressView([], [], [], [], today);
    expect(v.empty).toBe(true);
    expect(v.certs).toEqual([]);
    expect(v.streakDays).toBe(0);
  });
  it('終了した資格は endedCerts に入り、終了済みだけなら empty', () => {
    const v = buildProgressView(
      [cert({ id: 'a', ended_at: '2026-06-01T00:00:00Z' })],
      [log({ id: 'l', certification_id: 'a', studied_on: '2026-05-01', minutes: 90 })],
      [],
      [],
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
      [],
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
      [],
      [],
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
    const v = buildProgressView([cert({ id: 'a' }), cert({ id: 'b' })], logs, [], [], today);
    const a = v.certs.find((c) => c.id === 'a')!;
    expect(a.totalMinutes).toBe(60);
    expect(a.weekMinutes).toBe(30); // 12/7 月〜
    expect(a.scores).toEqual([25, 75]);
    expect(a.recent.map((l) => l.id)).toEqual(['l9', 'l8', 'l7', 'l6', 'l5']);
    expect(v.certs.find((c) => c.id === 'b')!.recent).toEqual([]);
  });
  it('weekMinutesAll は資格をまたいで今週分を足す（終了した資格は含めない）', () => {
    const v = buildProgressView(
      [cert({ id: 'a' }), cert({ id: 'b' }), cert({ id: 'z', ended_at: '2026-06-01T00:00:00Z' })],
      [
        log({ id: '1', certification_id: 'a', studied_on: '2026-12-08', minutes: 30 }),
        log({ id: '2', certification_id: 'b', studied_on: '2026-12-09', minutes: 45 }),
        log({ id: '3', certification_id: 'b', studied_on: '2026-12-01', minutes: 99 }),
        log({ id: '4', certification_id: 'z', studied_on: '2026-12-09', minutes: 500 }),
      ],
      [],
      [],
      today,
    );
    expect(v.weekMinutesAll).toBe(75);
  });
  it('planDone/planTotal は終了していない資格の、今日までのやることだけ数える', () => {
    const v = buildProgressView(
      [cert({ id: 'a' }), cert({ id: 'z', ended_at: '2026-06-01T00:00:00Z' })],
      [],
      [
        item({ id: 'i1', certification_id: 'a', due_on: '2026-12-08', done_at: '2026-12-01T00:00:00Z' }),
        item({ id: 'i2', certification_id: 'a', due_on: today }),
        item({ id: 'i3', certification_id: 'z', due_on: '2026-12-08', done_at: '2026-12-01T00:00:00Z' }),
        item({ id: 'i4', certification_id: 'a', due_on: '2026-12-10' }), // 明日のやることは数えない
      ],
      [],
      today,
    );
    expect(v.planDone).toBe(1);
    expect(v.planTotal).toBe(2);
  });
  it('資格 0 件でも集計は 0', () => {
    const v = buildProgressView([], [], [], [], today);
    expect([v.weekMinutesAll, v.planDone, v.planTotal, v.recent.length]).toEqual([0, 0, 0, 0]);
  });
  it('recent は資格をまたいだ新しい順 5 件で資格名つき', () => {
    const v = buildProgressView(
      [cert({ id: 'a', name: 'A' }), cert({ id: 'b', name: 'B' })],
      [
        log({ id: '1', certification_id: 'a', studied_on: '2026-12-01' }),
        log({ id: '2', certification_id: 'b', studied_on: '2026-12-05' }),
        log({ id: '3', certification_id: 'a', studied_on: '2026-12-03' }),
      ],
      [],
      [],
      today,
    );
    expect(v.recent.map((r) => [r.log.id, r.certName])).toEqual([['2', 'B'], ['3', 'A'], ['1', 'A']]);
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

describe('buildProgressView の達成率', () => {
  const unit = (certification_id: string, status: number, position: number): CertUnit => ({
    id: `${certification_id}-${position}`,
    student_id: 's',
    certification_id,
    section: null,
    title: 't',
    status,
    position,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  });
  it('単元のない資格は coverage が null', () => {
    const v = buildProgressView([cert({ id: 'a' })], [], [], [], today);
    expect(v.certs[0].coverage).toBeNull();
  });
  it('復習済み2・未着手1 → 67%、done 2 / total 3。ほかの資格の単元は混ざらない', () => {
    const v = buildProgressView(
      [cert({ id: 'a' }), cert({ id: 'b' })],
      [],
      [],
      [unit('a', 3, 0), unit('a', 3, 1), unit('a', 0, 2), unit('b', 1, 0)],
      today,
    );
    expect(v.certs.find((c) => c.id === 'a')?.coverage).toEqual({ percent: 67, done: 2, total: 3 });
    expect(v.certs.find((c) => c.id === 'b')?.coverage).toEqual({ percent: 33, done: 0, total: 1 });
  });
  it('certs[].units にはその資格の単元だけが position 順で入る', () => {
    const v = buildProgressView(
      [cert({ id: 'a' }), cert({ id: 'b' })],
      [],
      [],
      [unit('a', 2, 5), unit('b', 0, 0), unit('a', 0, 1)],
      today,
    );
    expect(v.certs.find((c) => c.id === 'a')?.units).toEqual([
      { id: 'a-1', section: null, title: 't', status: 0, position: 1 },
      { id: 'a-5', section: null, title: 't', status: 2, position: 5 },
    ]);
  });
});

describe('buildScheduleView', () => {
  it('資格 0 件なら empty', () => {
    const v = buildScheduleView([], [], today);
    expect(v.empty).toBe(true);
    expect(v.certs).toEqual([]);
    expect(v.endedCerts).toEqual([]);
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
  it('終了した資格は endedCerts に入り、期限切れにならず、empty は現役の資格だけで決まる', () => {
    const v = buildScheduleView(
      [cert({ id: 'b', ended_at: '2026-12-01T00:00:00Z' })],
      [item({ id: 'i', certification_id: 'b', due_on: '2026-12-01' })],
      today,
    );
    expect(v.empty).toBe(true);
    expect(v.certs).toEqual([]);
    expect(v.endedCerts).toEqual([
      { id: 'b', name: 'b', items: [{ id: 'i', due_on: '2026-12-01', title: 'i', done: false, overdue: false }] },
    ]);
  });
  it('終了した資格と他資格の項目は certs に含めない', () => {
    const v = buildScheduleView(
      [cert({ id: 'a' }), cert({ id: 'b', ended_at: '2026-12-01T00:00:00Z' })],
      [item({ id: 'i', certification_id: 'b' })],
      today,
    );
    expect(v.certs.map((c) => c.id)).toEqual(['a']);
    expect(v.certs[0].items).toEqual([]);
  });
});

describe('computeMove', () => {
  const mk = (id: string, position: number, due_on = '2026-12-20') => ({ id, position, due_on });
  const three = [mk('a', 0), mk('b', 1), mk('c', 2)];
  it('真ん中を上へ', () => {
    expect(computeMove(three, 'b', 'up')).toEqual([
      { id: 'a', position: 1 },
      { id: 'b', position: 0 },
    ]);
  });
  it('真ん中を下へ', () => {
    expect(computeMove(three, 'b', 'down')).toEqual([
      { id: 'b', position: 2 },
      { id: 'c', position: 1 },
    ]);
  });
  it('先頭を上へ・末尾を下へ・不明な id は空', () => {
    expect(computeMove(three, 'a', 'up')).toEqual([]);
    expect(computeMove(three, 'c', 'down')).toEqual([]);
    expect(computeMove(three, 'zzz', 'up')).toEqual([]);
  });
  it('position が同じなら表示順に 0..n-1 へ振り直してから入れ替える', () => {
    const tied = [mk('a', 5, '2026-12-22'), mk('b', 5, '2026-12-21'), mk('c', 5, '2026-12-23')];
    // 表示順 b, a, c → 0,1,2。a を上へ → a=0, b=1。c=2 は変化あり(5→2)
    expect(computeMove(tied, 'a', 'up')).toEqual([
      { id: 'b', position: 1 },
      { id: 'a', position: 0 },
      { id: 'c', position: 2 },
    ]);
  });
});

describe('weekStrip', () => {
  it('今日を含む月曜から日曜の7日を返す', () => {
    const w = weekStrip('2026-12-10', [{ due_on: '2026-12-12', done: false }]);
    expect(w).toHaveLength(7);
    expect(w[0]).toMatchObject({ date: '2026-12-07', weekday: '月', day: 7 });
    expect(w[6].weekday).toBe('日');
    expect(w.filter((d) => d.today).map((d) => d.day)).toEqual([10]);
    expect(w.filter((d) => d.hasItem).map((d) => d.day)).toEqual([12]);
  });
  it('日曜が今日でも月曜は同じ週の月曜', () => {
    const w = weekStrip('2026-12-13', []);
    expect(w[0].date).toBe('2026-12-07');
    expect(w[6].today).toBe(true);
  });
});
