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

beforeAll(async () => { await startDb(); }, 120_000);
afterAll(async () => { await stopDb(); });

describe('classes', () => {
  it('profile が自動で作られ、名前が入る', async () => {
    const a = await createUser({ full_name: '山田' });
    const b = await createUser({ name: '鈴木' });
    const c0 = await createUser();
    const rows = (await sql(`select id, display_name, account_name, role from profiles where id = any($1)`, [[a, b, c0]])).rows;
    const m = Object.fromEntries(rows.map((r) => [r.id, r]));
    expect(m[a].display_name).toBe('山田');
    expect(m[a].account_name).toBe('山田');
    expect(m[b].display_name).toBe('鈴木');
    expect(m[c0].display_name).toBe('名前なし');
    expect(m[a].role).toBeNull();
  });

  it('生徒は自分の role を teacher に書き換えられない', async () => {
    const s = await makeStudent();
    await expect(
      asUser(s, (c) => c.query(`update profiles set role='teacher' where id=$1`, [s])),
    ).rejects.toThrow();
    const r = await sql(`select role from profiles where id=$1`, [s]);
    expect(r.rows[0].role).toBe('student');
    // display_name は更新できる
    await asUser(s, (c) => c.query(`update profiles set display_name='新名' where id=$1`, [s]));
    expect((await sql(`select display_name from profiles where id=$1`, [s])).rows[0].display_name).toBe('新名');
  });

  it('先生でない人は create_class できない', async () => {
    const s = await makeStudent();
    await expect(asUser(s, (c) => c.query('select * from create_class($1)', ['x']))).rejects.toThrow();
  });

  it('create_class: コードは 8 文字で紛らわしい文字を含まない', async () => {
    const t = await makeTeacher();
    const cls = await makeClass(t);
    for (const code of [cls.student_code, cls.teacher_code]) {
      expect(code).toMatch(/^[A-HJKMN-NP-Z2-9]{8}$/);
    }
    const r = await sql(`select 1 from class_teachers where class_id=$1 and teacher_id=$2`, [cls.id, t]);
    expect(r.rowCount).toBe(1);
  });

  it('join_class: 正しいコードで入れる', async () => {
    const t = await makeTeacher();
    const cls = await makeClass(t);
    const s = await makeStudent();
    const id = await asUser(s, async (c) => (await c.query('select join_class($1) as id', [cls.student_code])).rows[0].id);
    expect(id).toBe(cls.id);
    const r = await sql(`select 1 from class_members where class_id=$1 and student_id=$2`, [cls.id, s]);
    expect(r.rowCount).toBe(1);
  });

  it('join_class: 存在しないコードは「クラスコードが見つかりません」', async () => {
    const s = await makeStudent();
    await expect(asUser(s, (c) => c.query('select join_class($1)', ['ZZZZZZZZ']))).rejects.toThrow('クラスコードが見つかりません');
  });

  it('join_class: 終了したクラスは「このクラスは終了しています」', async () => {
    const t = await makeTeacher();
    const cls = await makeClass(t);
    await asUser(t, (c) => c.query('select close_class($1)', [cls.id]));
    const s = await makeStudent();
    await expect(asUser(s, (c) => c.query('select join_class($1)', [cls.student_code]))).rejects.toThrow('このクラスは終了しています');
  });

  it('join_class: 2つ目のクラスは「すでにクラスに入っています」', async () => {
    const t = await makeTeacher();
    const c1 = await makeClass(t);
    const c2 = await makeClass(t);
    const s = await makeStudent();
    await asUser(s, (c) => c.query('select join_class($1)', [c1.student_code]));
    await expect(asUser(s, (c) => c.query('select join_class($1)', [c2.student_code]))).rejects.toThrow('すでにクラスに入っています');
  });

  it('join_class_as_teacher で2人目の先生が入り、そのクラスを見られる', async () => {
    const t1 = await makeTeacher();
    const t2 = await makeTeacher();
    const cls = await makeClass(t1);
    const s = await makeStudent('見える生徒');
    await asUser(s, (c) => c.query('select join_class($1)', [cls.student_code]));
    await asUser(t2, (c) => c.query('select join_class_as_teacher($1)', [cls.teacher_code]));
    const seen = await asUser(t2, async (c) => ({
      classes: (await c.query('select id from classes')).rows,
      members: (await c.query('select student_id from class_members')).rows,
      profiles: (await c.query('select id from profiles where id=$1', [s])).rows,
      isT: (await c.query('select is_teacher_of_student($1) as v', [s])).rows[0].v,
    }));
    expect(seen.classes.map((r) => r.id)).toContain(cls.id);
    expect(seen.members.map((r) => r.student_id)).toContain(s);
    expect(seen.profiles).toHaveLength(1);
    expect(seen.isT).toBe(true);
    // 生徒は先生用コードでは入れない（生徒用 join_class_as_teacher は不可）
    await expect(asUser(s, (c) => c.query('select join_class_as_teacher($1)', [cls.teacher_code]))).rejects.toThrow();
  });

  it('ほかのクラスの先生はクラスもメンバーも見えない', async () => {
    const t1 = await makeTeacher();
    const other = await makeTeacher();
    const cls = await makeClass(t1);
    const s = await makeStudent();
    await asUser(s, (c) => c.query('select join_class($1)', [cls.student_code]));
    const seen = await asUser(other, async (c) => ({
      classes: (await c.query('select id from classes where id=$1', [cls.id])).rows,
      members: (await c.query('select 1 from class_members where class_id=$1', [cls.id])).rows,
      teachers: (await c.query('select 1 from class_teachers where class_id=$1', [cls.id])).rows,
      profile: (await c.query('select 1 from profiles where id=$1', [s])).rows,
      isT: (await c.query('select is_teacher_of_student($1) as v', [s])).rows[0].v,
    }));
    expect(seen.classes).toHaveLength(0);
    expect(seen.members).toHaveLength(0);
    expect(seen.teachers).toHaveLength(0);
    expect(seen.profile).toHaveLength(0);
    expect(seen.isT).toBe(false);
  });

  it('同じクラスの生徒は互いの profile とクラスを見られる', async () => {
    const t = await makeTeacher();
    const cls = await makeClass(t);
    const s1 = await makeStudent();
    const s2 = await makeStudent();
    for (const s of [s1, s2]) await asUser(s, (c) => c.query('select join_class($1)', [cls.student_code]));
    const seen = await asUser(s1, async (c) => ({
      p: (await c.query('select 1 from profiles where id=$1', [s2])).rows,
      t: (await c.query('select 1 from profiles where id=$1', [t])).rows,
      cl: (await c.query('select 1 from classes where id=$1', [cls.id])).rows,
    }));
    expect(seen.p).toHaveLength(1);
    expect(seen.t).toHaveLength(1);
    expect(seen.cl).toHaveLength(1);
  });

  it('remove_student はそのクラスの先生だけ', async () => {
    const t = await makeTeacher();
    const other = await makeTeacher();
    const cls = await makeClass(t);
    const s = await makeStudent();
    await asUser(s, (c) => c.query('select join_class($1)', [cls.student_code]));
    await expect(asUser(other, (c) => c.query('select remove_student($1,$2)', [cls.id, s]))).rejects.toThrow();
    await expect(asUser(s, (c) => c.query('select remove_student($1,$2)', [cls.id, s]))).rejects.toThrow();
    expect((await sql(`select 1 from class_members where student_id=$1`, [s])).rowCount).toBe(1);
    await asUser(t, (c) => c.query('select remove_student($1,$2)', [cls.id, s]));
    expect((await sql(`select 1 from class_members where student_id=$1`, [s])).rowCount).toBe(0);
  });

  it('leave_class で自分のクラスを抜けられる', async () => {
    const t = await makeTeacher();
    const cls = await makeClass(t);
    const s = await makeStudent();
    await asUser(s, (c) => c.query('select join_class($1)', [cls.student_code]));
    await asUser(s, (c) => c.query('select leave_class()'));
    expect((await sql(`select 1 from class_members where student_id=$1`, [s])).rowCount).toBe(0);
  });

  it('close_class はそのクラスの先生だけ', async () => {
    const t = await makeTeacher();
    const other = await makeTeacher();
    const cls = await makeClass(t);
    await expect(asUser(other, (c) => c.query('select close_class($1)', [cls.id]))).rejects.toThrow();
    await asUser(t, (c) => c.query('select close_class($1)', [cls.id]));
    expect((await sql(`select closed_at from classes where id=$1`, [cls.id])).rows[0].closed_at).not.toBeNull();
  });

  it('生徒は class_members に直接 insert できない', async () => {
    const t = await makeTeacher();
    const cls = await makeClass(t);
    const s = await makeStudent();
    await expect(
      asUser(s, (c) => c.query('insert into class_members(class_id, student_id) values ($1,$2)', [cls.id, s])),
    ).rejects.toThrow();
    await expect(
      asUser(t, (c) => c.query('insert into classes(name, student_code, teacher_code, created_by) values ($1,$2,$3,$4)', ['x', 'AAAAAAAA', 'BBBBBBBB', t])),
    ).rejects.toThrow();
  });

  it('anon は RPC を呼べない', async () => {
    await expect(sql(`set role anon; select set_role_student()`)).rejects.toThrow();
  });

  it('生徒はクラスの teacher_code / student_code を読めず、先生は RPC で両方得る', async () => {
    const t = await makeTeacher();
    const other = await makeTeacher();
    const cls = await makeClass(t);
    const s = await makeStudent();
    await asUser(s, (c) => c.query('select join_class($1)', [cls.student_code]));
    await expect(asUser(s, (c) => c.query('select teacher_code from classes'))).rejects.toThrow();
    await expect(asUser(s, (c) => c.query('select * from classes'))).rejects.toThrow();
    await expect(asUser(t, (c) => c.query('select teacher_code from classes'))).rejects.toThrow();
    const codes = await asUser(t, async (c) => (await c.query('select * from get_class_codes($1)', [cls.id])).rows[0]);
    expect(codes).toEqual({ student_code: cls.student_code, teacher_code: cls.teacher_code });
    await expect(asUser(s, (c) => c.query('select * from get_class_codes($1)', [cls.id]))).rejects.toThrow('権限がありません');
    await expect(asUser(other, (c) => c.query('select * from get_class_codes($1)', [cls.id]))).rejects.toThrow('権限がありません');
  });

  it('同級生は account_name を読めず、先生は get_class_students、本人は get_my_profile で得る', async () => {
    const t = await makeTeacher();
    const cls = await makeClass(t);
    const s1 = await makeStudent('表示名1');
    const s2 = await makeStudent('表示名2');
    for (const s of [s1, s2]) await asUser(s, (c) => c.query('select join_class($1)', [cls.student_code]));
    await sql(`update profiles set account_name='本名2' where id=$1`, [s2]);
    await expect(asUser(s1, (c) => c.query('select account_name from profiles where id=$1', [s2]))).rejects.toThrow();
    await expect(asUser(s1, (c) => c.query('select * from profiles where id=$1', [s2]))).rejects.toThrow();
    const dn = await asUser(s1, async (c) => (await c.query('select display_name from profiles where id=$1', [s2])).rows[0]);
    expect(dn.display_name).toBe('表示名2');
    const rows = await asUser(t, async (c) => (await c.query('select * from get_class_students($1)', [cls.id])).rows);
    expect(rows.find((r) => r.id === s2)).toEqual({ id: s2, display_name: '表示名2', account_name: '本名2' });
    await expect(asUser(s1, (c) => c.query('select * from get_class_students($1)', [cls.id]))).rejects.toThrow('権限がありません');
    const me = await asUser(s2, async (c) => (await c.query('select * from get_my_profile()')).rows[0]);
    expect(me).toEqual({ id: s2, role: 'student', display_name: '表示名2', account_name: '本名2', weekly_goal_minutes: 300, pet_id: 'cat-1', pet_motion: 'smooth', share_study_time: false });
  });
});
