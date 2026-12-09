import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asService, asUser, createUser, startDb, stopDb } from './harness';

beforeAll(async () => { await startDb(); }, 120_000);
afterAll(async () => { await stopDb(); });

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
const join = (student: string, code: string) => asUser(student, (c) => c.query('select join_class($1)', [code]));

// 本人の目標は get_my_profile で読む（列の select は付けていない）
const goalOf = (who: string) =>
  asUser(who, async (c) =>
    (await c.query('select weekly_goal_minutes from get_my_profile()')).rows[0]?.weekly_goal_minutes as number);
const goalVia = (who: string, of: string) =>
  asUser(who, async (c) => (await c.query('select get_student_goal($1) as g', [of])).rows[0].g as number);
const setGoal = (who: string, minutes: number, target = who) =>
  asUser(who, (c) => c.query('update profiles set weekly_goal_minutes=$1 where id=$2', [minutes, target]));

describe('weekly_goal_minutes', () => {
  it('はじめは 300', async () => {
    const s = await createUser({ full_name: '生徒' });
    expect(await goalOf(s)).toBe(300);
  });

  it('本人は 30〜3000 に変えられる', async () => {
    const s = await createUser({ full_name: '生徒' });
    await setGoal(s, 30);
    expect(await goalOf(s)).toBe(30);
    await setGoal(s, 3000);
    expect(await goalOf(s)).toBe(3000);
    await setGoal(s, 600);
    expect(await goalOf(s)).toBe(600);
  });

  it('29 と 3001 は断られる', async () => {
    const s = await createUser({ full_name: '生徒' });
    await expect(setGoal(s, 29)).rejects.toThrow();
    await expect(setGoal(s, 3001)).rejects.toThrow();
    expect(await goalOf(s)).toBe(300);
  });

  it('他人の目標は変えられない', async () => {
    const a = await createUser({ full_name: 'A' });
    const b = await createUser({ full_name: 'B' });
    const r = await setGoal(a, 900, b);
    expect(r.rowCount).toBe(0);
    expect(await goalOf(b)).toBe(300);
  });

  it('get_my_profile が weekly_goal_minutes を返す', async () => {
    const s = await createUser({ full_name: '生徒' });
    await setGoal(s, 450);
    const row = await asUser(s, async (c) => (await c.query('select * from get_my_profile()')).rows[0]);
    expect(row.weekly_goal_minutes).toBe(450);
  });

  it('同じクラスの生徒は目標の列を読めない', async () => {
    const t = await makeTeacher();
    const cls = await makeClass(t);
    const a = await makeStudent('A');
    const b = await makeStudent('B');
    await join(a, cls.student_code);
    await join(b, cls.student_code);
    // 表示名は読める（同じクラス）が、目標の列は読めない
    const name = await asUser(a, async (c) => (await c.query('select display_name from profiles where id=$1', [b])).rows[0]);
    expect(name.display_name).toBe('B');
    await expect(
      asUser(a, (c) => c.query('select weekly_goal_minutes from profiles where id=$1', [b])),
    ).rejects.toThrow();
    await expect(goalVia(a, b)).rejects.toThrow('権限がありません');
  });

  it('本人は get_student_goal で自分の目標を読める', async () => {
    const s = await makeStudent();
    await setGoal(s, 540);
    expect(await goalVia(s, s)).toBe(540);
  });

  it('担当の先生は get_student_goal で読める。ほかのクラスの先生は断られる', async () => {
    const t = await makeTeacher('担当');
    const cls = await makeClass(t);
    const other = await makeTeacher('別');
    await makeClass(other);
    const s = await makeStudent();
    await join(s, cls.student_code);
    await setGoal(s, 720);
    expect(await goalVia(t, s)).toBe(720);
    await expect(goalVia(other, s)).rejects.toThrow('権限がありません');
  });
});
