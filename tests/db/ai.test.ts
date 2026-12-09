import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asService, asUser, createUser, sql, startDb, stopDb } from './harness';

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
const newConv = (who: string, title = '質問') =>
  asUser(who, async (c) => (await c.query('insert into ai_conversations (title) values ($1) returning id', [title])).rows[0].id as string);
const say = (who: string, conv: string, role: 'user' | 'model', content: string) =>
  asUser(who, (c) => c.query('insert into ai_messages (conversation_id, role, content) values ($1,$2,$3)', [conv, role, content]));
const consume = (who: string, limit: number) =>
  asUser(who, async (c) => (await c.query('select consume_ai_quota($1) as r', [limit])).rows[0].r as number);
const remaining = (who: string, limit: number) =>
  asUser(who, async (c) => (await c.query('select ai_quota_remaining($1) as r', [limit])).rows[0].r as number);
const LIMIT_MSG = '今日はここまで。また明日';

describe('AI 相談', () => {
  it('本人は会話と発言を作って読める', async () => {
    const s = await makeStudent();
    const conv = await newConv(s, 'はじめて');
    await say(s, conv, 'user', 'こんにちは');
    await asService((c) =>
      c.query(`insert into ai_messages (conversation_id, role, content) values ($1,'model','こんにちは！')`, [conv]));
    const convs = await asUser(s, async (c) => (await c.query('select * from ai_conversations')).rows);
    expect(convs).toHaveLength(1);
    expect(convs[0].student_id).toBe(s);
    const msgs = await asUser(s, async (c) =>
      (await c.query('select role, content from ai_messages where conversation_id=$1 order by created_at, role desc', [conv])).rows);
    expect(msgs.map((m) => m.content).sort()).toEqual(['こんにちは', 'こんにちは！']);
    // タイトルと更新日時は変えられる
    await asUser(s, (c) => c.query('update ai_conversations set title=$1, updated_at=now() where id=$2', ['新しい', conv]));
  });

  it('生徒が直接入れる発言は 2000 字まで', async () => {
    const s = await makeStudent();
    const conv = await newConv(s);
    await say(s, conv, 'user', 'あ'.repeat(2000));
    await expect(say(s, conv, 'user', 'あ'.repeat(2001))).rejects.toThrow();
  });

  it('先生・同じクラスの生徒・他人は会話も発言も見えない（0行）', async () => {
    const t = await makeTeacher();
    const s = await makeStudent('A');
    const mate = await makeStudent('B');
    const other = await makeStudent('C');
    const cls = await asUser(t, async (c) => (await c.query('select * from create_class($1)', ['組'])).rows[0]);
    await asUser(s, (c) => c.query('select join_class($1)', [cls.student_code]));
    await asUser(mate, (c) => c.query('select join_class($1)', [cls.student_code]));
    const conv = await newConv(s);
    await say(s, conv, 'user', 'ひみつ');
    for (const who of [t, mate, other]) {
      expect(await asUser(who, async (c) => (await c.query('select * from ai_conversations')).rowCount)).toBe(0);
      expect(await asUser(who, async (c) => (await c.query('select * from ai_messages')).rowCount)).toBe(0);
      // 変更・削除もできない
      expect(await asUser(who, async (c) => (await c.query('delete from ai_conversations where id=$1', [conv])).rowCount)).toBe(0);
      expect(await asUser(who, async (c) => (await c.query(`update ai_conversations set title='x' where id=$1`, [conv])).rowCount)).toBe(0);
    }
    expect((await sql('select 1 from ai_conversations where id=$1', [conv])).rowCount).toBe(1);
  });

  it('他人の会話に発言を足せない', async () => {
    const a = await makeStudent('A');
    const b = await makeStudent('B');
    const conv = await newConv(a);
    await expect(say(b, conv, 'user', 'いたずら')).rejects.toThrow();
    expect((await sql('select 1 from ai_messages where conversation_id=$1', [conv])).rowCount).toBe(0);
    // 他人の名前で会話も作れない
    await expect(
      asUser(b, (c) => c.query('insert into ai_conversations (student_id, title) values ($1,$2)', [a, 'x'])),
    ).rejects.toThrow();
  });

  it('consume_ai_quota: 3回までなら 2,1,0 を返し、4回目は「今日はここまで。また明日」', async () => {
    const s = await makeStudent();
    expect(await remaining(s, 3)).toBe(3);
    expect(await consume(s, 3)).toBe(2);
    expect(await consume(s, 3)).toBe(1);
    expect(await consume(s, 3)).toBe(0);
    await expect(consume(s, 3)).rejects.toThrow(LIMIT_MSG);
    expect(await remaining(s, 3)).toBe(0);
    await expect(consume(s, 0)).rejects.toThrow();
    await expect(consume(s, 1001)).rejects.toThrow();
  });

  it('会話を消しても回数は戻らない', async () => {
    const s = await makeStudent();
    const conv = await newConv(s);
    await say(s, conv, 'user', 'q');
    expect(await consume(s, 3)).toBe(2);
    await asUser(s, (c) => c.query('delete from ai_conversations where id=$1', [conv]));
    expect((await sql('select 1 from ai_messages where conversation_id=$1', [conv])).rowCount).toBe(0);
    expect(await remaining(s, 3)).toBe(2);
  });

  it('ai_usage を直接 select/insert/update できない', async () => {
    const s = await makeStudent();
    await consume(s, 3);
    await expect(asUser(s, (c) => c.query('select * from ai_usage'))).rejects.toThrow();
    await expect(
      asUser(s, (c) => c.query(`insert into ai_usage (student_id, day, count) values ($1, '2000-01-01', 0)`, [s])),
    ).rejects.toThrow();
    await expect(asUser(s, (c) => c.query('update ai_usage set count = 0'))).rejects.toThrow();
    await expect(asUser(s, (c) => c.query('delete from ai_usage'))).rejects.toThrow();
  });

  it('refund_ai_quota は service_role だけ。指定した生徒の回数を 1 戻し、0 未満にならない', async () => {
    const s = await makeStudent();
    const other = await makeStudent('他');
    const refund = (id: string) => asService((c) => c.query('select refund_ai_quota($1)', [id]));
    await refund(s); // 行がなくてもエラーにならない
    expect(await remaining(s, 3)).toBe(3);
    await consume(s, 3);
    await consume(s, 3);
    await consume(other, 3);
    expect(await remaining(s, 3)).toBe(1);
    await refund(s);
    expect(await remaining(s, 3)).toBe(2);
    expect(await remaining(other, 3)).toBe(2); // 他の生徒は変わらない
    await refund(s);
    await refund(s);
    await refund(s);
    expect(await remaining(s, 3)).toBe(3);
    expect((await sql('select count from ai_usage where student_id=$1', [s])).rows[0].count).toBe(0);
  });

  it('生徒（authenticated）や anon は refund_ai_quota を呼べない', async () => {
    const s = await makeStudent();
    await consume(s, 3);
    await expect(asUser(s, (c) => c.query('select refund_ai_quota($1)', [s]))).rejects.toThrow();
    await expect(sql(`set role anon; select refund_ai_quota('${s}')`)).rejects.toThrow();
    expect(await remaining(s, 3)).toBe(2);
  });

  it('anon は consume_ai_quota を呼べない', async () => {
    await expect(sql(`set role anon; select consume_ai_quota(3)`)).rejects.toThrow();
  });

  it('AI の返事（role=model）は生徒には入れられず、service_role なら入れられる', async () => {
    const s = await makeStudent();
    const conv = await newConv(s);
    await expect(say(s, conv, 'model', 'なりすまし')).rejects.toThrow();
    await asService((c) =>
      c.query(`insert into ai_messages (conversation_id, role, content) values ($1,'model','返事')`, [conv]));
    const rows = await asUser(s, async (c) => (await c.query('select role from ai_messages where conversation_id=$1', [conv])).rows);
    expect(rows).toEqual([{ role: 'model' }]);
  });

  it('発言の created_at は now() に上書きされる', async () => {
    const s = await makeStudent();
    const conv = await newConv(s);
    await asUser(s, (c) =>
      c.query(`insert into ai_messages (conversation_id, role, content, created_at) values ($1,'user','q','2000-01-01')`, [conv]));
    const r = await sql(`select created_at > now() - interval '1 minute' as ok from ai_messages where conversation_id=$1`, [conv]);
    expect(r.rows[0].ok).toBe(true);
  });

  it('日本時間の日付で数える', async () => {
    const s = await makeStudent();
    // 日本時間の今日の日付で記録される
    await consume(s, 5);
    const jst = (await sql(`select (now() at time zone 'Asia/Tokyo')::date::text as d`)).rows[0].d;
    const rows = (await sql('select day::text as d, count from ai_usage where student_id=$1', [s])).rows;
    expect(rows).toEqual([{ d: jst, count: 1 }]);
    // 日本時間の昨日・明日の行は今日の数に入らない
    await sql(`insert into ai_usage (student_id, day, count) values ($1, ($2::date - 1), 99), ($1, ($2::date + 1), 99)`, [s, jst]);
    expect(await remaining(s, 5)).toBe(4);
    // セッションのタイムゾーンに左右されない
    const tz = await asService(async (c) => {
      await c.query(`set local timezone = 'Pacific/Honolulu'`);
      return (await c.query('select ai_today()::text as d')).rows[0].d;
    });
    expect(tz).toBe(jst);
  });

  it('auth.users を消すと会話・発言・回数も消える', async () => {
    const s = await makeStudent();
    const conv = await newConv(s);
    await say(s, conv, 'user', 'q');
    await consume(s, 3);
    await sql('delete from auth.users where id=$1', [s]);
    expect((await sql('select 1 from ai_conversations where student_id=$1', [s])).rowCount).toBe(0);
    expect((await sql('select 1 from ai_messages where conversation_id=$1', [conv])).rowCount).toBe(0);
    expect((await sql('select 1 from ai_usage where student_id=$1', [s])).rowCount).toBe(0);
  });
});
