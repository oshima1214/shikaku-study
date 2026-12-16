import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asService, asUser, createUser, startDb, stopDb, sql } from './harness';

async function makeTeacher() {
  const id = await createUser({ full_name: '先生' });
  await asService((c) => c.query(`update profiles set role='teacher' where id=$1`, [id]));
  return id;
}
async function makeStudent(name = '生徒') {
  const id = await createUser({ full_name: name });
  await asUser(id, (c) => c.query('select set_role_student()'));
  return id;
}
async function addCert(student: string) {
  return asUser(student, async (c) =>
    (await c.query(`insert into certifications (name, exam_date) values ('基本情報', '2027-01-22') returning id`)).rows[0].id as string);
}
async function addUnit(student: string, cert: string, title: string, status = 0) {
  return asUser(student, async (c) =>
    (await c.query(`insert into cert_units (certification_id, title, status) values ($1, $2, $3) returning id`, [cert, title, status])).rows[0].id as string);
}
const day = (offset: number) => `((now() at time zone 'Asia/Tokyo')::date + ${offset})`;
const dayStr = async (offset: number) => (await sql(`select to_char(${day(offset)}, 'YYYY-MM-DD') as d`)).rows[0].d as string;
type T = { unit_id: string | null; due_on: string; kind: string; title: string; position: number };
const replace = (who: string, cert: string, tasks: T[]) =>
  asUser(who, async (c) =>
    (await c.query(`select replace_schedule_tasks($1, '2027-01-22', $2::jsonb) as n`, [cert, JSON.stringify(tasks)])).rows[0].n as number);
const setDone = (who: string, task: string, done: boolean) =>
  asUser(who, (c) => c.query('select set_schedule_task_done($1, $2)', [task, done]));
const tasksOf = async (cert: string) =>
  (await sql(`select id, to_char(due_on,'YYYY-MM-DD') as due_on, kind, title, done_at is not null as done from schedule_tasks where certification_id=$1 order by due_on, position`, [cert])).rows;

beforeAll(async () => { await startDb(); }, 120_000);
afterAll(async () => { await stopDb(); });

describe('スケジュール', () => {
  it('本人はやることを入れられ、スケジュールができる', async () => {
    const s = await makeStudent();
    const cert = await addCert(s);
    const u = await addUnit(s, cert, 'データベース');
    // 日付として読めないものは断られる
    await expect(replace(s, cert, [{ unit_id: u, due_on: '2026-13-40', kind: 'read', title: 'x', position: 0 }])).rejects.toThrow();
    const d0 = await dayStr(0), d1 = await dayStr(1), d2 = await dayStr(2);
    expect(await replace(s, cert, [d0, d1, d2].map((d) => ({ unit_id: u, due_on: d, kind: 'read', title: 'データベース：テキストを読む', position: 0 })))).toBe(3);
    const sch = (await sql('select exam_date::text, replanned_at from study_schedules where certification_id=$1', [cert])).rows[0];
    expect(sch.exam_date).toBe('2027-01-22');
    expect(sch.replanned_at).toBeNull();
  });

  it('組み直し: 過去の未チェックと今日のチェック済みは残り、二重にならない。今日以降の未チェックは入れ替わる', async () => {
    const s = await makeStudent();
    const cert = await addCert(s);
    const u = await addUnit(s, cert, 'DB');
    const [dm1, d0, d1, d2] = [await dayStr(-1), await dayStr(0), await dayStr(1), await dayStr(2)];
    await replace(s, cert, [
      { unit_id: u, due_on: dm1, kind: 'read', title: '昨日', position: 0 },
      { unit_id: u, due_on: d0, kind: 'read', title: '今日', position: 0 },
      { unit_id: u, due_on: d1, kind: 'read', title: '明日', position: 0 },
    ]);
    const today = (await tasksOf(cert)).find((t) => t.title === '今日')!;
    await setDone(s, today.id, true);
    await replace(s, cert, [
      { unit_id: u, due_on: d0, kind: 'read', title: '今日（新）', position: 0 },
      { unit_id: u, due_on: d0, kind: 'practice', title: '今日の問題', position: 1 },
      { unit_id: u, due_on: d2, kind: 'review', title: 'あさって', position: 0 },
    ]);
    expect((await tasksOf(cert)).map((t) => [t.due_on, t.title, t.done])).toEqual([
      [dm1, '昨日', false],
      [d0, '今日', true],
      [d0, '今日の問題', false],
      [d2, 'あさって', false],
    ]);
    const sch = (await sql('select replanned_at from study_schedules where certification_id=$1', [cert])).rows[0];
    expect(sch.replanned_at).not.toBeNull();
  });

  it('チェックすると単元が進み、外しても下がらない', async () => {
    const s = await makeStudent();
    const cert = await addCert(s);
    const u1 = await addUnit(s, cert, 'A');
    const u2 = await addUnit(s, cert, 'B', 3);
    const d0 = await dayStr(0);
    await replace(s, cert, [
      { unit_id: u1, due_on: d0, kind: 'read', title: 'A：読む', position: 0 },
      { unit_id: u2, due_on: d0, kind: 'read', title: 'B：読む', position: 1 },
    ]);
    const [t1, t2] = await tasksOf(cert);
    await setDone(s, t1.id, true);
    await setDone(s, t2.id, true);
    const st = async (u: string) => (await sql('select status from cert_units where id=$1', [u])).rows[0].status;
    expect([await st(u1), await st(u2)]).toEqual([1, 3]);
    await setDone(s, t1.id, false);
    expect((await tasksOf(cert))[0].done).toBe(false);
    expect(await st(u1)).toBe(1);
  });

  it('ほかの生徒の資格・やることは変えられない。担当の先生は見られるが変えられない', async () => {
    const t = await makeTeacher();
    const cls = await asUser(t, async (c) => (await c.query(`select * from create_class('組')`)).rows[0]);
    const a = await makeStudent('A');
    await asUser(a, (c) => c.query('select join_class($1)', [cls.student_code]));
    const b = await makeStudent('B');
    const cert = await addCert(a);
    const u = await addUnit(a, cert, 'DB');
    const d0 = await dayStr(0);
    await replace(a, cert, [{ unit_id: u, due_on: d0, kind: 'read', title: 'x', position: 0 }]);
    const [task] = await tasksOf(cert);
    await expect(replace(b, cert, [{ unit_id: u, due_on: d0, kind: 'read', title: 'y', position: 0 }])).rejects.toThrow();
    await setDone(b, task.id, true);
    await setDone(t, task.id, true);
    expect((await tasksOf(cert))[0].done).toBe(false);
    const seen = await asUser(t, async (c) => (await c.query('select count(*)::int n from schedule_tasks')).rows[0].n);
    expect(seen).toBe(1);
    expect(await asUser(b, async (c) => (await c.query('select count(*)::int n from schedule_tasks')).rows[0].n)).toBe(0);
  });

  it('資格を消すと、スケジュールとやることも消える', async () => {
    const s = await makeStudent();
    const cert = await addCert(s);
    const u = await addUnit(s, cert, 'DB');
    await replace(s, cert, [{ unit_id: u, due_on: await dayStr(0), kind: 'read', title: 'x', position: 0 }]);
    await asUser(s, (c) => c.query('delete from certifications where id=$1', [cert]));
    expect(await tasksOf(cert)).toEqual([]);
    expect((await sql('select count(*)::int n from study_schedules where certification_id=$1', [cert])).rows[0].n).toBe(0);
  });
});

describe('class_overdue_counts', () => {
  it('担当の先生には、生徒ごとの昨日までの未チェックの数（終了した資格は数えない）', async () => {
    const t = await makeTeacher();
    const cls = await asUser(t, async (c) => (await c.query(`select * from create_class('組2')`)).rows[0]);
    const a = await makeStudent('A');
    const b = await makeStudent('B');
    for (const s of [a, b]) await asUser(s, (c) => c.query('select join_class($1)', [cls.student_code]));
    const certA = await addCert(a);
    const endedA = await addCert(a);
    await sql(`update certifications set ended_at = now() where id=$1`, [endedA]);
    const ins = (s: string, cert: string, off: number, done = false) =>
      sql(`insert into schedule_tasks (student_id, certification_id, due_on, kind, title, done_at)
           values ($1, $2, ${day(off)}, 'read', 'x', $3)`, [s, cert, done ? new Date().toISOString() : null]);
    await ins(a, certA, -2);
    await ins(a, certA, -1);
    await ins(a, certA, -1, true);
    await ins(a, certA, 0);
    await ins(a, endedA, -3);
    const counts = await asUser(t, async (c) =>
      (await c.query('select student_id, overdue::int from class_overdue_counts($1)', [cls.id])).rows);
    expect(counts).toEqual([{ student_id: a, overdue: 2 }]);
    // 担当でない先生・生徒には何も返さない
    const other = await makeTeacher();
    expect((await asUser(other, (c) => c.query('select * from class_overdue_counts($1)', [cls.id]))).rows).toEqual([]);
    expect((await asUser(b, (c) => c.query('select * from class_overdue_counts($1)', [cls.id]))).rows).toEqual([]);
  });
});

describe('schedule_counts', () => {
  it('チェックした数と全体の数。資格・日付でしぼれ、終了した資格は数えない。見られる人だけ', async () => {
    const t = await makeTeacher();
    const cls = await asUser(t, async (c) => (await c.query(`select * from create_class('組3')`)).rows[0]);
    const s = await makeStudent('S');
    await asUser(s, (c) => c.query('select join_class($1)', [cls.student_code]));
    const c1 = await addCert(s);
    const c2 = await addCert(s);
    const ended = await addCert(s);
    await sql(`update certifications set ended_at = now() where id=$1`, [ended]);
    const ins = (cert: string, off: number, done = false) =>
      sql(`insert into schedule_tasks (student_id, certification_id, due_on, kind, title, done_at)
           values ($1, $2, ${day(off)}, 'read', 'x', $3)`, [s, cert, done ? new Date().toISOString() : null]);
    await ins(c1, -1, true);
    await ins(c1, 0);
    await ins(c1, 1);
    await ins(c2, 0, true);
    await ins(ended, 0, true);
    const counts = (who: string, cert: string | null, until: string | null) =>
      asUser(who, async (c) =>
        (await c.query('select done::int, total::int from schedule_counts($1, $2, $3)', [s, cert, until])).rows[0]);
    const today = await dayStr(0);
    expect(await counts(s, null, today)).toEqual({ done: 2, total: 3 }); // 輪: 今日まで、終了した資格は除く
    expect(await counts(s, c1, null)).toEqual({ done: 1, total: 3 }); // ゲージ: その資格の全部
    expect(await counts(t, c1, null)).toEqual({ done: 1, total: 3 }); // 担当の先生も見られる
    const other = await makeStudent('他');
    expect(await counts(other, c1, null)).toEqual({ done: 0, total: 0 }); // ほかの人には 0
  });
});

describe('組み直したあとの、過去のやらなかったやること', () => {
  it('遅れ・輪・ゲージ・通知に数えない（チェックしたものは数える）', async () => {
    const t = await makeTeacher();
    const cls = await asUser(t, async (c) => (await c.query(`select * from create_class('組4')`)).rows[0]);
    const s = await makeStudent('S4');
    await asUser(s, (c) => c.query('select join_class($1)', [cls.student_code]));
    await asUser(s, (c) => c.query(`select save_push_subscription('https://push.example.com/s4', 'k', 'a')`));
    const cert = await addCert(s);
    const u = await addUnit(s, cert, 'DB');
    const [dm2, dm1, d0, d1] = [await dayStr(-2), await dayStr(-1), await dayStr(0), await dayStr(1)];
    await replace(s, cert, [
      { unit_id: u, due_on: dm2, kind: 'read', title: 'さぼった日', position: 0 },
      { unit_id: u, due_on: dm1, kind: 'practice', title: 'やった日', position: 0 },
    ]);
    const done = (await tasksOf(cert)).find((x) => x.title === 'やった日')!;
    await setDone(s, done.id, true);
    // 組み直す前は、さぼった日が遅れに数えられる
    const overdue = async () =>
      (await asUser(t, (c) => c.query('select overdue::int from class_overdue_counts($1)', [cls.id]))).rows[0]?.overdue ?? 0;
    expect(await overdue()).toBe(1);
    await replace(s, cert, [
      { unit_id: u, due_on: d0, kind: 'review', title: '今日', position: 0 },
      { unit_id: u, due_on: d1, kind: 'review', title: '明日', position: 0 },
    ]);
    expect(await overdue()).toBe(0);
    const counts = async (until: string | null) =>
      (await asUser(s, (c) => c.query('select done::int, total::int from schedule_counts($1, $2, $3)', [s, cert, until]))).rows[0];
    expect(await counts(null)).toEqual({ done: 1, total: 3 }); // やった日・今日・明日（さぼった日は数えない）
    expect(await counts(d0)).toEqual({ done: 1, total: 2 });
    // 通知も「期限を過ぎた予定」にしない
    const due = (await asService(async (c) => (await c.query(`select * from due_notifications((date_trunc('day', now() at time zone 'Asia/Tokyo') + interval '23 hours 59 minutes') at time zone 'Asia/Tokyo')`)).rows))
      .find((r: { user_id: string }) => r.user_id === s);
    expect(due?.body ?? '').not.toContain('期限を過ぎた予定');
    // カレンダー用には残っている
    expect((await tasksOf(cert)).map((x) => x.title)).toContain('さぼった日');
  });
});

describe('schedule_counts の p_from（今週の分だけ）', () => {
  it('p_from より前の日は数えない', async () => {
    const s = await makeStudent('W');
    const cert = await addCert(s);
    const ins = (off: number, done = false) =>
      sql(`insert into schedule_tasks (student_id, certification_id, due_on, kind, title, done_at)
           values ($1, $2, ${day(off)}, 'read', 'x', $3)`, [s, cert, done ? new Date().toISOString() : null]);
    await ins(-10, true);
    await ins(-1, true);
    await ins(0);
    const from = await dayStr(-1);
    const today = await dayStr(0);
    const r = await asUser(s, async (c) =>
      (await c.query('select done::int, total::int from schedule_counts($1, null, $2, $3)', [s, today, from])).rows[0]);
    expect(r).toEqual({ done: 1, total: 2 });
  });
});
