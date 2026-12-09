import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asService, asUser, createUser, startDb, stopDb, sql } from './harness';

async function makeTeacher(name = '先生') {
  const id = await createUser({ full_name: name });
  await asService((c) => c.query(`update profiles set role='teacher' where id=$1`, [id]));
  return id;
}
async function makeStudent(name = '生徒') {
  const id = await createUser({ full_name: name });
  await asUser(id, (c) => c.query('select set_role_student()'));
  return id;
}
async function makeClass(teacher: string) {
  return asUser(teacher, async (c) => (await c.query('select * from create_class($1)', ['テスト組'])).rows[0]);
}
async function join(student: string, code: string) {
  await asUser(student, (c) => c.query('select join_class($1)', [code]));
}
async function addCert(student: string, name = '基本情報') {
  return asUser(student, async (c) =>
    (await c.query(`insert into certifications (name) values ($1) returning id`, [name])).rows[0].id as string);
}
async function addLog(student: string, cert: string, minutes = 30) {
  return asUser(student, async (c) =>
    (await c.query(
      `insert into study_logs (certification_id, studied_on, minutes) values ($1, '2026-12-01', $2) returning id`,
      [cert, minutes])).rows[0].id as string);
}
async function addPlan(student: string, cert: string) {
  return asUser(student, async (c) =>
    (await c.query(
      `insert into plan_items (certification_id, due_on, title) values ($1, '2026-12-10', '第1章') returning id`,
      [cert])).rows[0].id as string);
}
const count = (who: string, table: string) =>
  asUser(who, async (c) => (await c.query(`select count(*)::int as n from ${table}`)).rows[0].n as number);

beforeAll(async () => { await startDb(); }, 120_000);
afterAll(async () => { await stopDb(); });

/** 先生 t・クラス・生徒 s（入室済み）、資格・記録・予定を 1 件ずつ */
async function setup() {
  const t = await makeTeacher();
  const cls = await makeClass(t);
  const s = await makeStudent();
  await join(s, cls.student_code);
  const cert = await addCert(s);
  await addLog(s, cert);
  await addPlan(s, cert);
  return { t, cls, s, cert };
}

describe('study data', () => {
  it('生徒は自分の資格・記録・予定を作れて見られる', async () => {
    const s = await makeStudent();
    const cert = await addCert(s);
    await addLog(s, cert, 45);
    await addPlan(s, cert);
    expect(await count(s, 'certifications')).toBe(1);
    expect(await count(s, 'study_logs')).toBe(1);
    expect(await count(s, 'plan_items')).toBe(1);
    const row = (await sql(`select student_id from study_logs where certification_id=$1`, [cert])).rows[0];
    expect(row.student_id).toBe(s);
  });

  it('minutes 0, -5, 1441 は断られる', async () => {
    const s = await makeStudent();
    const cert = await addCert(s);
    for (const m of [0, -5, 1441]) {
      await expect(addLog(s, cert, m)).rejects.toThrow();
    }
    await addLog(s, cert, 1440);
  });

  it('score だけ、score > max_score, max_score 0 は断られる', async () => {
    const s = await makeStudent();
    const cert = await addCert(s);
    const ins = (score: number | null, max: number | null) =>
      asUser(s, (c) => c.query(
        `insert into study_logs (certification_id, studied_on, minutes, score, max_score)
         values ($1, '2026-12-01', 10, $2, $3)`, [cert, score, max]));
    await expect(ins(5, null)).rejects.toThrow();
    await expect(ins(null, 10)).rejects.toThrow();
    await expect(ins(11, 10)).rejects.toThrow();
    await expect(ins(0, 0)).rejects.toThrow();
    await expect(ins(-1, 10)).rejects.toThrow();
    await ins(10, 10);
    await ins(null, null);
  });

  it('ほかの人の資格に記録をつけられない', async () => {
    const a = await makeStudent('A');
    const b = await makeStudent('B');
    const certA = await addCert(a);
    await expect(addLog(b, certA)).rejects.toThrow();
    await expect(addPlan(b, certA)).rejects.toThrow();
    // student_id を偽っても通らない
    await expect(asUser(b, (c) => c.query(
      `insert into study_logs (student_id, certification_id, studied_on, minutes) values ($1,$2,'2026-12-01',10)`,
      [a, certA]))).rejects.toThrow();
    // 自分の資格 id を付け替えて更新もできない
    const certB = await addCert(b);
    const logB = await addLog(b, certB);
    await expect(asUser(b, (c) => c.query(
      `update study_logs set certification_id=$1 where id=$2`, [certA, logB]))).rejects.toThrow();
    expect((await sql(`select count(*)::int n from study_logs where certification_id=$1`, [certA])).rows[0].n).toBe(0);
  });

  it('同じクラスの先生は見られるが、update も delete もできない', async () => {
    const { t, s, cert } = await setup();
    expect(await count(t, 'certifications')).toBe(1);
    expect(await count(t, 'study_logs')).toBe(1);
    expect(await count(t, 'plan_items')).toBe(1);
    const w = async (q: string, p: unknown[] = []) => (await asUser(t, (c) => c.query(q, p))).rowCount;
    await expect(asUser(t, (c) => c.query(
      `insert into study_logs (student_id, certification_id, studied_on, minutes) values ($1,$2,'2026-12-01',10)`,
      [s, cert]))).rejects.toThrow();
    expect(await w(`update certifications set name='x'`)).toBe(0);
    expect(await w(`update study_logs set minutes=1`)).toBe(0);
    expect(await w(`update plan_items set title='x'`)).toBe(0);
    expect(await w(`delete from certifications`)).toBe(0);
    expect(await w(`delete from study_logs`)).toBe(0);
    expect(await w(`delete from plan_items`)).toBe(0);
    expect(await count(s, 'certifications')).toBe(1);
    expect((await sql(`select minutes from study_logs where student_id=$1`, [s])).rows.every((r) => r.minutes === 30)).toBe(true);
  });

  it('ほかのクラスの先生、同じクラスのほかの生徒は見えない', async () => {
    const { cls } = await setup();
    const otherTeacher = await makeTeacher('他の先生');
    await makeClass(otherTeacher);
    const mate = await makeStudent('同級生');
    await join(mate, cls.student_code);
    const loner = await makeStudent('無所属');
    for (const who of [otherTeacher, mate, loner]) {
      for (const tbl of ['certifications', 'study_logs', 'plan_items']) {
        // 自分の分だけ（同級生・無所属は 0 件、他の先生も 0 件）
        expect(await count(who, tbl)).toBe(0);
      }
    }
  });

  it('leave_class した直後から、元の先生には見えない', async () => {
    const { t, s } = await setup();
    expect(await count(t, 'study_logs')).toBe(1);
    await asUser(s, (c) => c.query('select leave_class()'));
    expect(await count(t, 'certifications')).toBe(0);
    expect(await count(t, 'study_logs')).toBe(0);
    expect(await count(t, 'plan_items')).toBe(0);
    expect(await count(s, 'study_logs')).toBe(1);
  });

  it('remove_student された直後から、元の先生には見えない', async () => {
    const { t, cls, s } = await setup();
    expect(await count(t, 'plan_items')).toBe(1);
    await asUser(t, (c) => c.query('select remove_student($1,$2)', [cls.id, s]));
    expect(await count(t, 'certifications')).toBe(0);
    expect(await count(t, 'study_logs')).toBe(0);
    expect(await count(t, 'plan_items')).toBe(0);
  });

  it('先生は、生徒がクラスに入る前の記録と終了した資格も見られる', async () => {
    const t = await makeTeacher();
    const cls = await makeClass(t);
    const s = await makeStudent();
    const oldCert = await addCert(s, '昔の資格');
    await addLog(s, oldCert);
    await asUser(s, (c) => c.query(`update certifications set ended_at = now() where id=$1`, [oldCert]));
    await join(s, cls.student_code);
    expect(await count(t, 'certifications')).toBe(1);
    expect(await count(t, 'study_logs')).toBe(1);
  });

  it('auth.users を消すと資格・記録・予定も消える', async () => {
    const s = await makeStudent();
    const cert = await addCert(s);
    await addLog(s, cert);
    await addPlan(s, cert);
    await sql(`delete from auth.users where id=$1`, [s]);
    for (const tbl of ['certifications', 'study_logs', 'plan_items']) {
      expect((await sql(`select count(*)::int n from ${tbl} where student_id=$1`, [s])).rows[0].n).toBe(0);
    }
  });
});
