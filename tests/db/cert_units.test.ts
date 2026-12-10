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
async function addCert(student: string, name = '基本情報') {
  return asUser(student, async (c) =>
    (await c.query(`insert into certifications (name) values ($1) returning id`, [name])).rows[0].id as string);
}
async function addUnit(student: string, cert: string, title = '基礎理論', section: string | null = 'テクノロジ系') {
  return asUser(student, async (c) =>
    (await c.query(
      `insert into cert_units (certification_id, section, title) values ($1, $2, $3) returning id`,
      [cert, section, title])).rows[0].id as string);
}
function insertUnits(student: string, cert: string, units: { section: string | null; title: string }[], onlyIfEmpty: boolean) {
  return asUser(student, async (c) =>
    (await c.query('select insert_cert_units($1, $2::jsonb, $3) as n', [cert, JSON.stringify(units), onlyIfEmpty])).rows[0].n as number);
}
const count = (who: string) =>
  asUser(who, async (c) => (await c.query(`select count(*)::int as n from cert_units`)).rows[0].n as number);
const unitsOf = async (cert: string) =>
  (await sql(`select title, position, status from cert_units where certification_id=$1 order by position`, [cert])).rows;

beforeAll(async () => { await startDb(); }, 120_000);
afterAll(async () => { await stopDb(); });

describe('cert_units', () => {
  it('本人は単元を作れて、状態を 0〜3 に変えられる', async () => {
    const s = await makeStudent();
    const cert = await addCert(s);
    const u = await addUnit(s, cert);
    for (const st of [1, 2, 3, 0]) {
      await asUser(s, (c) => c.query('update cert_units set status=$1 where id=$2', [st, u]));
    }
    await expect(asUser(s, (c) => c.query('update cert_units set status=4 where id=$1', [u]))).rejects.toThrow();
    await expect(asUser(s, (c) => c.query('update cert_units set status=-1 where id=$1', [u]))).rejects.toThrow();
    expect(await count(s)).toBe(1);
    expect((await sql('select student_id from cert_units where id=$1', [u])).rows[0].student_id).toBe(s);
  });

  it('担当の先生は見られるが、更新・削除・追加はできない', async () => {
    const t = await makeTeacher();
    const cls = await makeClass(t);
    const s = await makeStudent();
    await asUser(s, (c) => c.query('select join_class($1)', [cls.student_code]));
    const cert = await addCert(s);
    await addUnit(s, cert);
    expect(await count(t)).toBe(1);
    const w = async (q: string, p: unknown[] = []) => (await asUser(t, (c) => c.query(q, p))).rowCount;
    expect(await w('update cert_units set status=3')).toBe(0);
    expect(await w('delete from cert_units')).toBe(0);
    await expect(asUser(t, (c) => c.query(
      `insert into cert_units (student_id, certification_id, title) values ($1,$2,'x')`, [s, cert]))).rejects.toThrow();
    await expect(insertUnits(t, cert, [{ section: null, title: 'x' }], false)).rejects.toThrow();
    expect((await unitsOf(cert)).map((r) => r.status)).toEqual([0]);
  });

  it('ほかの生徒・クラス外の先生には見えない', async () => {
    const s = await makeStudent();
    const cert = await addCert(s);
    await addUnit(s, cert);
    const other = await makeStudent('他');
    const t = await makeTeacher('他の先生');
    await makeClass(t);
    expect(await count(other)).toBe(0);
    expect(await count(t)).toBe(0);
  });

  it('ほかの生徒の資格の certification_id では作れない', async () => {
    const a = await makeStudent('A');
    const b = await makeStudent('B');
    const certA = await addCert(a);
    await expect(addUnit(b, certA)).rejects.toThrow();
    await expect(insertUnits(b, certA, [{ section: null, title: 'x' }], false)).rejects.toThrow();
    const certB = await addCert(b);
    const ub = await addUnit(b, certB);
    await expect(asUser(b, (c) => c.query('update cert_units set certification_id=$1 where id=$2', [certA, ub]))).rejects.toThrow();
    expect(await unitsOf(certA)).toEqual([]);
  });

  it('title 空・101文字、section 51文字は断られる', async () => {
    const s = await makeStudent();
    const cert = await addCert(s);
    await expect(addUnit(s, cert, '   ')).rejects.toThrow();
    await expect(addUnit(s, cert, 'あ'.repeat(101))).rejects.toThrow();
    await expect(addUnit(s, cert, '単元', 'あ'.repeat(51))).rejects.toThrow();
    await addUnit(s, cert, 'あ'.repeat(100), 'あ'.repeat(50));
    await addUnit(s, cert, '区分なし', null);
  });

  it('資格を消すと単元も消える', async () => {
    const s = await makeStudent();
    const cert = await addCert(s);
    await addUnit(s, cert);
    await asUser(s, (c) => c.query('delete from certifications where id=$1', [cert]));
    expect(await unitsOf(cert)).toEqual([]);
  });

  it('insert_cert_units: 3件入れると 3 を返し、position は既存の最大+1 から続く', async () => {
    const s = await makeStudent();
    const cert = await addCert(s);
    await addUnit(s, cert, '最初');
    await asUser(s, (c) => c.query('update cert_units set position=4 where certification_id=$1', [cert]));
    const n = await insertUnits(s, cert, [
      { section: 'A', title: '一' }, { section: null, title: '二' }, { section: 'A', title: '三' },
    ], false);
    expect(n).toBe(3);
    expect(await unitsOf(cert)).toEqual([
      { title: '最初', position: 4, status: 0 },
      { title: '一', position: 5, status: 0 },
      { title: '二', position: 6, status: 0 },
      { title: '三', position: 7, status: 0 },
    ]);
  });

  it('insert_cert_units: p_only_if_empty=true で単元がすでにあれば断られ、1 件も増えない', async () => {
    const s = await makeStudent();
    const cert = await addCert(s);
    expect(await insertUnits(s, cert, [{ section: null, title: '一' }], true)).toBe(1);
    await expect(insertUnits(s, cert, [{ section: null, title: '二' }], true)).rejects.toThrow('単元はすでにあります');
    expect((await unitsOf(cert)).map((r) => r.title)).toEqual(['一']);
  });

  it('200件を超える追加は（RPC でも直接 insert でも）断られる', async () => {
    const s = await makeStudent();
    const cert = await addCert(s);
    const many = Array.from({ length: 199 }, (_, i) => ({ section: null, title: `単元${i}` }));
    expect(await insertUnits(s, cert, many, false)).toBe(199);
    await expect(insertUnits(s, cert, [{ section: null, title: 'a' }, { section: null, title: 'b' }], false))
      .rejects.toThrow('単元は1つの資格に200までです');
    expect((await unitsOf(cert)).length).toBe(199);
    await addUnit(s, cert, '200個目');
    await expect(addUnit(s, cert, '201個目')).rejects.toThrow('単元は1つの資格に200までです');
    expect((await unitsOf(cert)).length).toBe(200);
  });

  it('updated_at は status を変えると進む', async () => {
    const s = await makeStudent();
    const cert = await addCert(s);
    const u = await addUnit(s, cert);
    await sql(`update cert_units set updated_at = now() - interval '1 day' where id=$1`, [u]);
    const before = (await sql('select updated_at from cert_units where id=$1', [u])).rows[0].updated_at as Date;
    await asUser(s, (c) => c.query('update cert_units set status=2 where id=$1', [u]));
    const after = (await sql('select updated_at from cert_units where id=$1', [u])).rows[0].updated_at as Date;
    expect(after.getTime()).toBeGreaterThan(before.getTime());
  });
  it('ほかの生徒の資格（単元200件）に入れようとしても、件数は分からず権限で断られる', async () => {
    const a = await makeStudent('A');
    const b = await makeStudent('B');
    const certA = await addCert(a);
    await insertUnits(a, certA, Array.from({ length: 200 }, (_, i) => ({ section: null, title: `u${i}` })), false);
    await expect(addUnit(b, certA)).rejects.toThrow('row-level security');
  });

  it('単元を別の資格へ移しても 200 件を超えられない', async () => {
    const s = await makeStudent();
    const full = await addCert(s, '満杯');
    const other = await addCert(s, '別');
    await insertUnits(s, full, Array.from({ length: 200 }, (_, i) => ({ section: null, title: `u${i}` })), false);
    const u = await addUnit(s, other);
    await expect(asUser(s, (c) => c.query('update cert_units set certification_id=$1 where id=$2', [full, u])))
      .rejects.toThrow('単元は1つの資格に200までです');
    expect((await unitsOf(full)).length).toBe(200);
    // 資格を変えない更新は、満杯でもできる
    await asUser(s, (c) => c.query(`update cert_units set status=3 where certification_id=$1`, [full]));
  });
});
