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
async function makeClass(teacher: string, name = 'テスト組') {
  return asUser(teacher, async (c) => (await c.query('select * from create_class($1)', [name])).rows[0]);
}
const soleOpen = (who: string) =>
  asUser(who, async (c) => (await c.query('select * from sole_open_classes()')).rows.map((r) => r.name as string).sort());

beforeAll(async () => { await startDb(); }, 120_000);
afterAll(async () => { await stopDb(); });

describe('先生のアカウントの削除', () => {
  it('sole_open_classes: 自分だけが担当の、終了していないクラスの名前を返す', async () => {
    const t = await makeTeacher();
    const other = await makeTeacher('副担任');
    await makeClass(t, '1組');
    const shared = await makeClass(t, '2組');
    const closed = await makeClass(t, '3組');
    await asUser(other, (c) => c.query('select join_class_as_teacher($1)', [shared.teacher_code]));
    await asUser(t, (c) => c.query('select close_class($1)', [closed.id]));
    expect(await soleOpen(t)).toEqual(['1組']);
    expect(await soleOpen(other)).toEqual([]);
  });

  it('生徒が呼ぶと空', async () => {
    const s = await makeStudent();
    expect(await soleOpen(s)).toEqual([]);
  });

  it('クラスを作った先生のアカウントを消せて、クラスは残り created_by は null になる', async () => {
    const t = await makeTeacher();
    const other = await makeTeacher('副担任');
    const cls = await makeClass(t, '共有');
    await asUser(other, (c) => c.query('select join_class_as_teacher($1)', [cls.teacher_code]));
    await sql('delete from auth.users where id=$1', [t]);
    const row = (await sql('select created_by from classes where id=$1', [cls.id])).rows[0];
    expect(row.created_by).toBeNull();
    expect((await sql('select teacher_id from class_teachers where class_id=$1', [cls.id])).rows.map((r) => r.teacher_id)).toEqual([other]);
  });
});
