import { randomUUID } from 'node:crypto';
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
// 先生1人・生徒1人のクラス
async function setup() {
  const t = await makeTeacher('先生A');
  const cls = await makeClass(t);
  const s = await makeStudent('生徒A');
  await join(s, cls.student_code);
  return { t, s, cls };
}
const post = (who: string, cls: string, body: string | null, extra: Record<string, unknown> = {}) =>
  asUser(who, async (c) =>
    (await c.query(
      `insert into chat_messages (class_id, sender_id, sender_name, sender_is_teacher, body)
       values ($1, $2, $3, $4, $5) returning *`,
      [cls, extra.sender_id ?? who, extra.sender_name ?? 'x', extra.sender_is_teacher ?? false, body])).rows[0]);
const count = (who: string, table = 'chat_messages') =>
  asUser(who, async (c) => (await c.query(`select count(*)::int as n from ${table}`)).rows[0].n as number);
const putObject = (who: string, name: string, owner: string | null = who) =>
  asUser(who, (c) =>
    c.query(`insert into storage.objects (bucket_id, name, owner) values ('chat-files', $1, $2)`, [name, owner]));

beforeAll(async () => { await startDb(); }, 120_000);
afterAll(async () => { await stopDb(); });

describe('chat', () => {
  it('同じクラスの生徒と先生は書けて、全員が読める', async () => {
    const { t, s, cls } = await setup();
    await post(s, cls.id, 'こんにちは');
    await post(t, cls.id, 'はい');
    expect(await count(s)).toBe(2);
    expect(await count(t)).toBe(2);
  });

  it('sender_name と sender_is_teacher はトリガーで入り、クライアントの値は無視される', async () => {
    const { t, s, cls } = await setup();
    const m1 = await post(s, cls.id, 'a', { sender_name: '偽名', sender_is_teacher: true });
    expect(m1.sender_name).toBe('生徒A');
    expect(m1.sender_is_teacher).toBe(false);
    const m2 = await post(t, cls.id, 'b', { sender_name: '偽名', sender_is_teacher: false });
    expect(m2.sender_name).toBe('先生A');
    expect(m2.sender_is_teacher).toBe(true);
  });

  it('ほかのクラスの人は読めない・書けない', async () => {
    const { s, cls } = await setup();
    const other = await setup();
    await post(s, cls.id, 'ひみつ');
    expect(await count(other.s)).toBe(0);
    expect(await count(other.t)).toBe(0);
    await expect(post(other.s, cls.id, 'x')).rejects.toThrow();
    await expect(post(other.t, cls.id, 'x')).rejects.toThrow();
  });

  it('クラスに入っていない生徒は書けない', async () => {
    const { cls } = await setup();
    const loner = await makeStudent('ひとり');
    await expect(post(loner, cls.id, 'x')).rejects.toThrow();
  });

  it('他人になりすまして書けない（sender_id を他人にする）', async () => {
    const { t, s, cls } = await setup();
    await expect(post(s, cls.id, 'x', { sender_id: t })).rejects.toThrow();
  });

  it('終了したクラスには書けないが、読める', async () => {
    const { t, s, cls } = await setup();
    await post(s, cls.id, '終わる前');
    await asUser(t, (c) => c.query('select close_class($1)', [cls.id]));
    await expect(post(s, cls.id, '終わった後')).rejects.toThrow();
    await expect(post(t, cls.id, '終わった後')).rejects.toThrow();
    expect(await count(s)).toBe(1);
  });

  it('本文も添付もない書き込みは断られる／2001文字は断られる', async () => {
    const { s, cls } = await setup();
    await expect(post(s, cls.id, null)).rejects.toThrow();
    await expect(post(s, cls.id, '')).rejects.toThrow();
    await expect(post(s, cls.id, 'あ'.repeat(2001))).rejects.toThrow();
    await post(s, cls.id, 'あ'.repeat(2000));
    // 添付だけの書き込みは通る
    await asUser(s, (c) =>
      c.query(
        `insert into chat_messages (class_id, sender_id, sender_name, sender_is_teacher,
           attachment_path, attachment_name, attachment_size, attachment_type)
         values ($1, $2, 'x', false, $3, 'a.png', 10, 'image/png')`,
        [cls.id, s, `${cls.id}/${randomUUID()}.png`]));
    // 添付の4列がそろっていないと断られる
    await expect(asUser(s, (c) =>
      c.query(
        `insert into chat_messages (class_id, sender_id, sender_name, sender_is_teacher, body, attachment_path)
         values ($1, $2, 'x', false, 'b', $3)`,
        [cls.id, s, `${cls.id}/a.png`]))).rejects.toThrow();
  });

  it('添付のパスが別クラスのフォルダなら断られる', async () => {
    const { s, cls } = await setup();
    const other = await setup();
    await expect(asUser(s, (c) =>
      c.query(
        `insert into chat_messages (class_id, sender_id, sender_name, sender_is_teacher,
           attachment_path, attachment_name, attachment_size, attachment_type)
         values ($1, $2, 'x', false, $3, 'a.png', 10, 'image/png')`,
        [cls.id, s, `${other.cls.id}/a.png`]))).rejects.toThrow();
  });

  it('created_at と attachment_deleted_at はクライアントの値が無視される', async () => {
    const { s, cls } = await setup();
    const r = await asUser(s, async (c) =>
      (await c.query(
        `insert into chat_messages (class_id, sender_id, sender_name, sender_is_teacher, body,
           attachment_path, attachment_name, attachment_size, attachment_type, created_at, attachment_deleted_at)
         values ($1, $2, 'x', false, 'b', $3, 'a.png', 10, 'image/png', '2099-01-01', now()) returning *`,
        [cls.id, s, `${cls.id}/a.png`])).rows[0]);
    expect(Math.abs(new Date(r.created_at).getTime() - Date.now())).toBeLessThan(60_000);
    expect(r.attachment_deleted_at).toBeNull();
  });

  it('自分の書き込みは消せる。他人のもの（先生が生徒のものを含む）は消せない（0行）', async () => {
    const { t, s, cls } = await setup();
    const m = await post(s, cls.id, 'x');
    const byTeacher = await asUser(t, (c) => c.query(`delete from chat_messages where id=$1`, [m.id]));
    expect(byTeacher.rowCount).toBe(0);
    const t1 = await post(t, cls.id, 'y');
    const byStudent = await asUser(s, (c) => c.query(`delete from chat_messages where id=$1`, [t1.id]));
    expect(byStudent.rowCount).toBe(0);
    const own = await asUser(s, (c) => c.query(`delete from chat_messages where id=$1`, [m.id]));
    expect(own.rowCount).toBe(1);
  });

  it('update はできない', async () => {
    const { s, cls } = await setup();
    const m = await post(s, cls.id, 'x');
    await expect(asUser(s, (c) => c.query(`update chat_messages set body='y' where id=$1`, [m.id]))).rejects.toThrow();
    expect((await sql(`select body from chat_messages where id=$1`, [m.id])).rows[0].body).toBe('x');
  });

  it('leave_class した直後から読めない', async () => {
    const { s, cls } = await setup();
    await post(s, cls.id, 'x');
    expect(await count(s)).toBe(1);
    await asUser(s, (c) => c.query('select leave_class()'));
    expect(await count(s)).toBe(0);
  });

  it('退会（auth.users を消す）しても書き込みは残り、sender_id が null になる', async () => {
    const { t, s, cls } = await setup();
    const m = await post(s, cls.id, '残る');
    await sql(`delete from auth.users where id=$1`, [s]);
    const r = (await sql(`select sender_id, sender_name from chat_messages where id=$1`, [m.id])).rows[0];
    expect(r.sender_id).toBeNull();
    expect(r.sender_name).toBe('生徒A');
    expect(await count(t)).toBe(1);
  });

  it('chat_unread_count: 他人の書き込みだけ数え、mark_chat_read のあとは 0', async () => {
    const { t, s, cls } = await setup();
    const unread = (who: string) =>
      asUser(who, async (c) => (await c.query('select chat_unread_count() as n')).rows[0].n as number);
    await post(s, cls.id, '自分');
    await post(t, cls.id, '先生から1');
    await post(t, cls.id, '先生から2');
    expect(await unread(s)).toBe(2);
    expect(await unread(t)).toBe(1);
    await asUser(s, (c) => c.query('select mark_chat_read($1)', [cls.id]));
    expect(await unread(s)).toBe(0);
    await post(t, cls.id, '先生から3');
    expect(await unread(s)).toBe(1);
    // 既読は本人だけ見える
    expect(await count(s, 'chat_reads')).toBe(1);
    expect(await count(t, 'chat_reads')).toBe(0);
  });

  it('mark_chat_read: 自分のクラスでなければ「権限がありません」', async () => {
    const { cls } = await setup();
    const other = await setup();
    await expect(
      asUser(other.s, (c) => c.query('select mark_chat_read($1)', [cls.id])),
    ).rejects.toThrow('権限がありません');
  });

  it('storage: 同じクラスの人はオブジェクトを読める、ほかのクラスの人は読めない', async () => {
    const { t, s, cls } = await setup();
    const other = await setup();
    await putObject(s, `${cls.id}/${randomUUID()}.png`);
    await sql(`insert into storage.objects (bucket_id, name) values ('chat-files', 'not-a-uuid/x.png')`); // uuid でない名前でも例外にならない
    const n = (who: string) => asUser(who, async (c) =>
      (await c.query(`select count(*)::int as n from storage.objects where bucket_id='chat-files' and name like $1`, [`${cls.id}/%`])).rows[0].n as number);
    expect(await n(t)).toBe(1);
    expect(await n(s)).toBe(1);
    expect(await n(other.s)).toBe(0);
    await expect(putObject(other.s, `${cls.id}/${randomUUID()}.png`)).rejects.toThrow();
    // uuid でない名前があっても select は例外にならない
    await asUser(other.s, (c) => c.query(`select count(*) from storage.objects`));
  });

  it('storage: 終了したクラスのフォルダには insert できない', async () => {
    const { t, s, cls } = await setup();
    await asUser(t, (c) => c.query('select close_class($1)', [cls.id]));
    await expect(putObject(s, `${cls.id}/${randomUUID()}.png`)).rejects.toThrow();
  });

  it('storage: 他人のオブジェクトは delete できない', async () => {
    const { t, s, cls } = await setup();
    const name = `${cls.id}/${randomUUID()}.png`;
    await putObject(s, name);
    const byTeacher = await asUser(t, (c) => c.query(`delete from storage.objects where name=$1`, [name]));
    expect(byTeacher.rowCount).toBe(0);
    const own = await asUser(s, (c) => c.query(`delete from storage.objects where name=$1`, [name]));
    expect(own.rowCount).toBe(1);
  });

  it('chat_storage_files と mark_attachments_deleted は authenticated から呼べず、service_role からは呼べる', async () => {
    const { s, cls } = await setup();
    const path = `${cls.id}/${randomUUID()}.png`;
    await asUser(s, (c) =>
      c.query(
        `insert into chat_messages (class_id, sender_id, sender_name, sender_is_teacher,
           attachment_path, attachment_name, attachment_size, attachment_type)
         values ($1, $2, 'x', false, $3, 'a.png', 10, 'image/png')`,
        [cls.id, s, path]));
    await sql(`insert into storage.objects (bucket_id, name, owner, metadata) values ('chat-files', $1, $2, '{"size": 1234}')`, [path, s]);
    await expect(asUser(s, (c) => c.query('select * from chat_storage_files()'))).rejects.toThrow();
    await expect(asUser(s, (c) => c.query('select mark_attachments_deleted($1)', [[path]]))).rejects.toThrow();
    const files = await asService(async (c) => (await c.query('select * from chat_storage_files()')).rows);
    const f = files.find((x) => x.path === path);
    expect(Number(f.size)).toBe(1234);
    await asService((c) => c.query('select mark_attachments_deleted($1)', [[path]]));
    const r = await sql(`select attachment_deleted_at from chat_messages where attachment_path=$1`, [path]);
    expect(r.rows[0].attachment_deleted_at).not.toBeNull();
  });

  it('release_storage_ownership は authenticated から呼べず、service_role からは chat-files のそのユーザーの分だけ owner を外す', async () => {
    const { s, t, cls } = await setup();
    const mine = `${cls.id}/${randomUUID()}.png`;
    const others = `${cls.id}/${randomUUID()}.png`;
    const otherBucket = `${randomUUID()}.png`;
    await sql(`insert into storage.objects (bucket_id, name, owner) values ('chat-files', $1, $2), ('chat-files', $3, $4)`, [mine, s, others, t]);
    await sql(`insert into storage.buckets (id, name) values ('other-bucket', 'other-bucket') on conflict do nothing`);
    await sql(`insert into storage.objects (bucket_id, name, owner) values ('other-bucket', $1, $2)`, [otherBucket, s]);
    await expect(asUser(s, (c) => c.query('select release_storage_ownership($1)', [s]))).rejects.toThrow();
    await asService((c) => c.query('select release_storage_ownership($1)', [s]));
    const owner = async (name: string) =>
      (await sql(`select owner from storage.objects where name=$1`, [name])).rows[0].owner;
    expect(await owner(mine)).toBeNull();
    expect(await owner(others)).toBe(t);
    expect(await owner(otherBucket)).toBe(s);
  });
});
