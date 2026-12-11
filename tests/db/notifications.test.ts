import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asService, asUser, createUser, sql, startDb, stopDb } from './harness';

beforeAll(async () => { await startDb(); }, 120_000);
afterAll(async () => { await stopDb(); });

async function makeTeacher() {
  const id = await createUser({ full_name: '先生' });
  await asService((c) => c.query(`update profiles set role='teacher' where id=$1`, [id]));
  return id;
}
async function makeStudent(subscribed = true) {
  const id = await createUser({ full_name: '生徒' });
  await asUser(id, (c) => c.query('select set_role_student()'));
  if (subscribed) await subscribe(id);
  return id;
}
let seq = 0;
const subscribe = (who: string, endpoint = `https://push.example.com/${who}/${seq++}`) =>
  asUser(who, (c) => c.query('select save_push_subscription($1, $2, $3)', [endpoint, 'p256dh-key', 'auth-key']));

const JST = (t: string) => `2026-12-10 ${t}+09`;
const due = (now: string) =>
  asService(async (c) => (await c.query('select * from due_notifications($1)', [now])).rows as { user_id: string; kind: string; body: string }[]);
const dueFor = async (who: string, now: string) => (await due(now)).find((r) => r.user_id === who);
const mark = (who: string, now: string) =>
  asService(async (c) => (await c.query('select mark_notified($1, $2) as r', [who, now])).rows[0].r as boolean);

async function cert(student: string, ended = false) {
  const r = await sql(
    `insert into certifications (student_id, name, ended_at) values ($1, '資格', $2) returning id`,
    [student, ended ? '2026-12-01 00:00+09' : null],
  );
  return r.rows[0].id as string;
}
async function log(student: string, day: string) {
  const c = await cert(student);
  await sql(`insert into study_logs (student_id, certification_id, studied_on, minutes) values ($1,$2,$3,30)`, [student, c, day]);
}
// 期限を過ぎたかどうかは、AI のスケジュールのやること（schedule_tasks）で見る
async function plan(student: string, certId: string, dueOn: string, title: string, opts: { done?: boolean; created?: string } = {}) {
  await sql(
    `insert into schedule_tasks (student_id, certification_id, due_on, kind, title, done_at, created_at)
     values ($1,$2,$3,'read',$4,$5, coalesce($6::timestamptz, now()))`,
    [student, certId, dueOn, title, opts.done ? '2026-12-01 00:00+09' : null, opts.created ?? null],
  );
}
const setSettings = (who: string, set: string) =>
  asUser(who, async (c) => {
    await c.query('insert into notification_settings (user_id) values ($1) on conflict do nothing', [who]);
    return c.query(`update notification_settings set ${set} where user_id = $1`, [who]);
  });

describe('設定と購読の権限', () => {
  it('本人は設定と購読を読み書きでき、先生・他人は見えない・書けない', async () => {
    const s = await makeStudent();
    const other = await makeStudent();
    const t = await makeTeacher();
    await asUser(s, (c) => c.query('insert into notification_settings (user_id) values ($1)', [s]));
    await setSettings(s, `daily_message = 'こんにちは', idle_days = 3, daily_time = '07:30'`);
    const mine = await asUser(s, async (c) => (await c.query('select * from notification_settings')).rows);
    expect(mine).toHaveLength(1);
    expect(mine[0].daily_message).toBe('こんにちは');
    expect(mine[0].idle_days).toBe(3);
    const subs = await asUser(s, async (c) => (await c.query('select * from push_subscriptions')).rows);
    expect(subs).toHaveLength(1);
    await asUser(s, (c) => c.query('delete from push_subscriptions'));
    expect(await asUser(s, async (c) => (await c.query('select * from push_subscriptions')).rows)).toHaveLength(0);
    await subscribe(s);
    for (const who of [other, t]) {
      expect(await asUser(who, async (c) => (await c.query('select * from notification_settings where user_id=$1', [s])).rows)).toHaveLength(0);
      expect(await asUser(who, async (c) => (await c.query('select * from push_subscriptions where user_id=$1', [s])).rows)).toHaveLength(0);
      const u = await asUser(who, (c) => c.query(`update notification_settings set daily_message='x' where user_id=$1`, [s]));
      expect(u.rowCount).toBe(0);
      const d = await asUser(who, (c) => c.query('delete from push_subscriptions where user_id=$1', [s]));
      expect(d.rowCount).toBe(0);
      // s はもう行があるので、主キーの重複ではなく RLS で断られることを、行がない生徒で確かめる
      const fresh = await makeStudent(false);
      await expect(
        asUser(who, (c) => c.query('insert into notification_settings (user_id) values ($1)', [fresh])),
      ).rejects.toThrow(/row-level security/);
      await expect(
        asUser(who, (c) => c.query('insert into notification_settings (user_id) values ($1) on conflict (user_id) do nothing', [fresh])),
      ).rejects.toThrow(/row-level security/);
      expect((await sql('select 1 from notification_settings where user_id=$1', [fresh])).rowCount).toBe(0);
      await expect(
        asUser(who, (c) => c.query(`insert into push_subscriptions (user_id, endpoint, p256dh, auth) values ($1,'https://x.example/1','a','b')`, [s])),
      ).rejects.toThrow();
    }
    expect((await sql('select daily_message from notification_settings where user_id=$1', [s])).rows[0].daily_message).toBe('こんにちは');
  });

  it('本人は last_sent_on を書き換えられない', async () => {
    const s = await makeStudent();
    await expect(setSettings(s, `last_sent_on = '2026-12-10'`)).rejects.toThrow();
    await expect(
      asUser(s, (c) => c.query(`insert into notification_settings (user_id, last_sent_on) values ($1, '2026-12-10')`, [s])),
    ).rejects.toThrow();
    await mark(s, JST('20:01'));
    await expect(setSettings(s, `last_sent_on = null`)).rejects.toThrow();
    expect((await sql('select last_sent_on::text d from notification_settings where user_id=$1', [s])).rows[0].d).toBe('2026-12-10');
  });

  it('本人は user_id を書き換えられない', async () => {
    const s = await makeStudent();
    const other = await makeStudent();
    await setSettings(s, `daily_message = 'もとの文面'`);
    await expect(
      asUser(s, (c) => c.query('update notification_settings set user_id = $1 where user_id = $2', [other, s])),
    ).rejects.toThrow(/permission denied/);
    expect((await sql('select user_id from notification_settings where user_id=$1', [s])).rowCount).toBe(1);
    expect((await sql('select 1 from notification_settings where user_id=$1', [other])).rowCount).toBe(0);
  });

  it('文面 61 文字・日数 0 と 15 は断られる', async () => {
    const s = await makeStudent();
    await expect(setSettings(s, `daily_message = '${'あ'.repeat(61)}'`)).rejects.toThrow();
    await expect(setSettings(s, `idle_message = '${'あ'.repeat(61)}'`)).rejects.toThrow();
    await expect(setSettings(s, `daily_message = ''`)).rejects.toThrow();
    await expect(setSettings(s, `idle_days = 0`)).rejects.toThrow();
    await expect(setSettings(s, `idle_days = 15`)).rejects.toThrow();
    await setSettings(s, `daily_message = '${'あ'.repeat(60)}', idle_days = 14`);
  });
});

// saveNotificationSettings が PostgREST 経由で流す SQL と同じものを、生徒として流す
describe('設定の保存（アプリが流す SQL）', () => {
  const cols = 'user_id, daily_enabled, daily_time, daily_message, idle_enabled, idle_days, idle_message';
  const values = (who: string, msg: string, days: number) => [who, false, '07:15', msg, true, days, 'まだだよ'];
  const insertDoNothing = (who: string, msg: string, days: number) =>
    asUser(who, (c) =>
      c.query(
        `insert into notification_settings (${cols}) values ($1,$2,$3,$4,$5,$6,$7) on conflict (user_id) do nothing`,
        values(who, msg, days),
      ),
    );
  const update = (who: string, msg: string, days: number) =>
    asUser(who, (c) =>
      c.query(
        `update notification_settings set daily_enabled=$2, daily_time=$3, daily_message=$4, idle_enabled=$5, idle_days=$6, idle_message=$7
         where user_id = $1`,
        values(who, msg, days),
      ),
    );
  const read = async (who: string) =>
    (await sql('select daily_enabled, daily_time::text t, daily_message, idle_enabled, idle_days, idle_message from notification_settings where user_id=$1', [who])).rows;

  it('はじめての保存: insert … on conflict do nothing → update で保存される', async () => {
    const s = await makeStudent();
    const ins = await insertDoNothing(s, '朝の文面', 3);
    expect(ins.rowCount).toBe(1);
    const up = await update(s, '朝の文面', 3);
    expect(up.rowCount).toBe(1);
    expect(await read(s)).toEqual([
      { daily_enabled: false, t: '07:15:00', daily_message: '朝の文面', idle_enabled: true, idle_days: 3, idle_message: 'まだだよ' },
    ]);
  });

  it('2 回目の保存: insert は何もせず、update で書き換わる', async () => {
    const s = await makeStudent();
    await insertDoNothing(s, '1回目', 3);
    await update(s, '1回目', 3);
    const ins = await insertDoNothing(s, '2回目', 5);
    expect(ins.rowCount).toBe(0);
    const up = await update(s, '2回目', 5);
    expect(up.rowCount).toBe(1);
    expect(await read(s)).toMatchObject([{ daily_message: '2回目', idle_days: 5 }]);
  });

  it('前の upsert（on conflict do update set user_id = excluded.user_id …）は user_id の UPDATE 権限がないので断られる', async () => {
    const s = await makeStudent();
    await expect(
      asUser(s, (c) =>
        c.query(
          `insert into notification_settings (${cols}) values ($1,$2,$3,$4,$5,$6,$7)
           on conflict (user_id) do update set user_id = excluded.user_id, daily_enabled = excluded.daily_enabled,
             daily_time = excluded.daily_time, daily_message = excluded.daily_message, idle_enabled = excluded.idle_enabled,
             idle_days = excluded.idle_days, idle_message = excluded.idle_message`,
          values(s, '文面', 3),
        ),
      ),
    ).rejects.toThrow(/permission denied/);
    expect(await read(s)).toHaveLength(0);
  });
});

describe('due_notifications', () => {
  it('設定の行がない生徒は 20:00 から毎日の通知の対象になる', async () => {
    const s = await makeStudent();
    await log(s, '2026-12-09');
    expect(await dueFor(s, JST('19:59'))).toBeUndefined();
    const r = await dueFor(s, JST('20:01'));
    expect(r).toMatchObject({ kind: 'daily', body: '今日の勉強を記録しよう' });
  });

  it('記録が 2 日ない生徒は idle になる', async () => {
    const s = await makeStudent();
    await log(s, '2026-12-08');
    expect(await dueFor(s, JST('20:01'))).toMatchObject({ kind: 'idle', body: '2日記録がないよ。5分だけでもやってみよう' });
  });

  it('記録が昨日ある生徒は daily', async () => {
    const s = await makeStudent();
    await log(s, '2026-12-09');
    expect((await dueFor(s, JST('20:01')))?.kind).toBe('daily');
  });

  it('記録が1件もない生徒は idle', async () => {
    const s = await makeStudent();
    expect((await dueFor(s, JST('20:01')))?.kind).toBe('idle');
  });

  it('期限切れでチェックのない予定があると「期限を過ぎた予定があるよ: テキスト 4〜7章」', async () => {
    const s = await makeStudent();
    await log(s, '2026-12-10');
    const c = await cert(s);
    const ended = await cert(s, true);
    await plan(s, c, '2026-12-08', 'テキスト 8章');
    await plan(s, c, '2026-12-05', 'テキスト 4〜7章');
    await plan(s, c, '2026-12-01', 'チェック済み', { done: true });
    await plan(s, c, '2026-12-10', '今日が期限');
    await plan(s, ended, '2026-11-01', '終了した資格');
    expect(await dueFor(s, JST('20:01'))).toMatchObject({ kind: 'idle', body: '期限を過ぎた予定があるよ: テキスト 4〜7章' });
  });

  it('同じ期限なら先に作った予定のやることを使う', async () => {
    const s = await makeStudent();
    const c = await cert(s);
    await plan(s, c, '2026-12-05', '後', { created: '2026-12-02 10:00+09' });
    await plan(s, c, '2026-12-05', '先', { created: '2026-12-01 10:00+09' });
    expect((await dueFor(s, JST('20:01')))?.body).toBe('期限を過ぎた予定があるよ: 先');
  });

  it('終了した資格だけ・チェック済みだけなら期限切れ扱いにしない', async () => {
    const s = await makeStudent();
    await log(s, '2026-12-10');
    const ended = await cert(s, true);
    const c = await cert(s);
    await plan(s, ended, '2026-11-01', '終了した資格');
    await plan(s, c, '2026-11-01', '済み', { done: true });
    expect(await dueFor(s, JST('20:01'))).toMatchObject({ kind: 'daily' });
  });

  it('毎日オフ・idle オン・条件に当たる → idle、当たらない → 対象外', async () => {
    const hit = await makeStudent();
    await setSettings(hit, 'daily_enabled = false');
    expect((await dueFor(hit, JST('20:01')))?.kind).toBe('idle');
    const miss = await makeStudent();
    await log(miss, '2026-12-10');
    await setSettings(miss, 'daily_enabled = false');
    expect(await dueFor(miss, JST('20:01'))).toBeUndefined();
  });

  it('毎日オン・idle オフ・条件に当たる → daily', async () => {
    const s = await makeStudent();
    await setSettings(s, 'idle_enabled = false');
    expect((await dueFor(s, JST('20:01')))?.kind).toBe('daily');
  });

  it('両方オフ → 対象外', async () => {
    const s = await makeStudent();
    await setSettings(s, 'daily_enabled = false, idle_enabled = false');
    expect(await dueFor(s, JST('20:01'))).toBeUndefined();
  });

  it('購読がない生徒・先生は対象外', async () => {
    const nosub = await makeStudent(false);
    const t = await makeTeacher();
    await subscribe(t);
    const rows = await due(JST('20:01'));
    expect(rows.find((r) => r.user_id === nosub)).toBeUndefined();
    expect(rows.find((r) => r.user_id === t)).toBeUndefined();
  });
});

describe('mark_notified', () => {
  it('mark_notified は1日1回だけ true、2回目は false、対象から外れる', async () => {
    const s = await makeStudent();
    expect(await dueFor(s, JST('20:01'))).toBeDefined();
    expect(await mark(s, JST('20:01'))).toBe(true);
    expect(await mark(s, JST('20:02'))).toBe(false);
    expect(await dueFor(s, JST('20:03'))).toBeUndefined();
  });

  it('同時に呼んでも true は1回だけ', async () => {
    const s = await makeStudent();
    const rs = await Promise.all([1, 2, 3, 4, 5].map(() => mark(s, JST('20:01'))));
    expect(rs.filter(Boolean)).toHaveLength(1);
  });

  it('23:58 設定で JST 0:02 の実行は前日の分を送らない（last_sent_on は前日、今日の時刻にはまだならない）', async () => {
    const s = await makeStudent();
    await setSettings(s, `daily_time = '23:58'`);
    expect(await dueFor(s, '2026-12-10 23:58:30+09')).toBeDefined();
    expect(await mark(s, '2026-12-10 23:58:30+09')).toBe(true);
    expect(await dueFor(s, '2026-12-11 00:02+09')).toBeUndefined();
    expect((await sql('select last_sent_on::text d from notification_settings where user_id=$1', [s])).rows[0].d).toBe('2026-12-10');
  });

  it('日付が変わると、また対象になる', async () => {
    const s = await makeStudent();
    await mark(s, JST('20:01'));
    expect(await dueFor(s, '2026-12-11 19:59+09')).toBeUndefined();
    expect(await dueFor(s, '2026-12-11 20:00+09')).toBeDefined();
    expect(await mark(s, '2026-12-11 20:00+09')).toBe(true);
  });

  it('UTC では前日でも JST の日付で数える', async () => {
    const s = await makeStudent();
    // 2026-12-10 20:01 JST = 2026-12-10 11:01 UTC。 2026-12-11 08:00 JST = 2026-12-10 23:00 UTC
    await mark(s, '2026-12-10T11:01:00Z');
    expect(await mark(s, '2026-12-10T23:00:00Z')).toBe(true);
  });
});

describe('save_push_subscription と権限', () => {
  it('save_push_subscription: 同じ endpoint を別の生徒が登録すると、行はその生徒のものになる', async () => {
    const a = await makeStudent(false);
    const b = await makeStudent(false);
    const ep = 'https://push.example.com/shared';
    await subscribe(a, ep);
    await subscribe(b, ep);
    const rows = (await sql('select user_id from push_subscriptions where endpoint=$1', [ep])).rows;
    expect(rows).toEqual([{ user_id: b }]);
    await subscribe(b, ep);
    expect((await sql('select 1 from push_subscriptions where endpoint=$1', [ep])).rowCount).toBe(1);
  });

  it('save_push_subscription は https と長さを検べる', async () => {
    const a = await makeStudent(false);
    const call = (ep: string, p = 'p', au = 'a') => asUser(a, (c) => c.query('select save_push_subscription($1,$2,$3)', [ep, p, au]));
    await expect(call('http://push.example.com/x')).rejects.toThrow();
    await expect(call('https://x.example/' + 'a'.repeat(1000))).rejects.toThrow();
    await expect(call('https://push.example.com/x', '')).rejects.toThrow();
    await expect(call('https://push.example.com/x', 'p', '')).rejects.toThrow();
    await expect(call('https://push.example.com/x', 'p'.repeat(201))).rejects.toThrow();
    await call('https://push.example.com/x');
  });

  it('due_notifications・mark_notified・subscriptions_for・delete_subscription は authenticated から呼べない', async () => {
    const s = await makeStudent();
    const run = (q: string, p: unknown[]) => asUser(s, (c) => c.query(q, p));
    await expect(run('select * from due_notifications($1)', [JST('20:01')])).rejects.toThrow();
    await expect(run('select mark_notified($1,$2)', [s, JST('20:01')])).rejects.toThrow();
    await expect(run('select * from subscriptions_for($1)', [s])).rejects.toThrow();
    await expect(run('select delete_subscription($1)', ['00000000-0000-0000-0000-000000000000'])).rejects.toThrow();
  });

  it('subscriptions_for と delete_subscription は service_role から使える', async () => {
    const s = await makeStudent();
    const subs = await asService(async (c) => (await c.query('select * from subscriptions_for($1)', [s])).rows);
    expect(subs).toHaveLength(1);
    expect(Object.keys(subs[0]).sort()).toEqual(['auth', 'endpoint', 'id', 'p256dh']);
    await asService((c) => c.query('select delete_subscription($1)', [subs[0].id]));
    expect(await asService(async (c) => (await c.query('select * from subscriptions_for($1)', [s])).rows)).toHaveLength(0);
  });

  it('auth.users を消すと設定と購読も消える', async () => {
    const s = await makeStudent();
    await mark(s, JST('20:01'));
    await sql('delete from auth.users where id=$1', [s]);
    expect((await sql('select 1 from notification_settings where user_id=$1', [s])).rowCount).toBe(0);
    expect((await sql('select 1 from push_subscriptions where user_id=$1', [s])).rowCount).toBe(0);
  });
});
