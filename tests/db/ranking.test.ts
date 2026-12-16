import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asService, asUser, createUser, startDb, stopDb, sql } from './harness';

async function makeTeacher(name = '先生') {
  const id = await createUser({ full_name: name });
  await asService((c) => c.query(`update profiles set role='teacher' where id=$1`, [id]));
  return id;
}
async function makeStudent(name: string) {
  const id = await createUser({ full_name: name });
  await asUser(id, (c) => c.query('select set_role_student()'));
  return id;
}
async function makeClass(teacher: string) {
  return asUser(teacher, async (c) => (await c.query('select * from create_class($1)', ['組'])).rows[0]);
}
async function join(student: string, code: string) {
  await asUser(student, (c) => c.query('select join_class($1)', [code]));
}
async function share(student: string, on = true) {
  await asUser(student, (c) => c.query('update profiles set share_study_time=$1 where id=auth.uid()', [on]));
}
/** 日本時間の今日から days 日ずらした日に minutes 分の記録 */
async function log(student: string, minutes: number, days = 0) {
  const cert = await asUser(student, async (c) =>
    (await c.query(`insert into certifications (name) values ('資格') returning id`)).rows[0].id as string);
  await sql(
    `insert into study_logs (student_id, certification_id, studied_on, minutes)
     values ($1, $2, (now() at time zone 'Asia/Tokyo')::date + $3::int, $4)`,
    [student, cert, days, minutes],
  );
}
type Ranking = {
  joined: boolean;
  week_start: string;
  week_end: string;
  entries: { rank: number; display_name: string; minutes: number; is_me: boolean; pet_id: string }[];
  hidden_count: number;
  my_minutes: number;
  my_last_week_minutes: number;
};
const ranking = (who: string) =>
  asUser(who, async (c) => (await c.query('select class_week_ranking() as r')).rows[0].r as Ranking);

beforeAll(async () => { await startDb(); }, 120_000);
afterAll(async () => { await stopDb(); });

describe('みんなの記録', () => {
  it('同じクラスの、公開している生徒だけを今週の時間の多い順に並べる', async () => {
    const t = await makeTeacher();
    const cls = await makeClass(t);
    const a = await makeStudent('A');
    const b = await makeStudent('B');
    const c = await makeStudent('C');
    const d = await makeStudent('D');
    for (const s of [a, b, c, d]) await join(s, cls.student_code);
    const other = await makeClass(await makeTeacher('別の先生'));
    const e = await makeStudent('E');
    await join(e, other.student_code);
    for (const s of [a, b, d, e]) await share(s);
    await asUser(a, (c) => c.query(`update profiles set pet_id='cat-4' where id=auth.uid()`));
    await log(a, 90);
    await log(a, 500, -8); // 先週
    await log(b, 30);
    await log(c, 999);
    await log(e, 1000);
    const r = await ranking(a);
    expect(r.joined).toBe(true);
    expect(r.entries).toEqual([
      { rank: 1, display_name: 'A', minutes: 90, is_me: true, pet_id: 'cat-4' },
      { rank: 2, display_name: 'B', minutes: 30, is_me: false, pet_id: 'cat-1' },
      { rank: 3, display_name: 'D', minutes: 0, is_me: false, pet_id: 'cat-1' },
    ]);
    expect(r.hidden_count).toBe(1);
    expect(r.my_minutes).toBe(90);
    // 先週（月〜日）の合計。-8日は必ず先週以前なので、先週ちょうどかどうかを日付で確かめる
    const lastWeek = (await sql(`select ((now() at time zone 'Asia/Tokyo')::date - 8)
      >= date_trunc('week', (now() at time zone 'Asia/Tokyo'))::date - 7 as in_last_week`)).rows[0].in_last_week;
    expect(r.my_last_week_minutes).toBe(lastWeek ? 500 : 0);
    expect(r.week_start <= r.week_end).toBe(true);

    // 公開していない C には自分の時間だけ返り、C 自身は非公開の人数に入らない
    const rc = await ranking(c);
    expect(rc.entries.map((x) => x.display_name)).toEqual(['A', 'B', 'D']);
    expect(rc.my_minutes).toBe(999);
    expect(rc.hidden_count).toBe(0);
  });

  it('同じ時間なら同じ順位', async () => {
    const t = await makeTeacher();
    const cls = await makeClass(t);
    const [x, y, z] = [await makeStudent('X'), await makeStudent('Y'), await makeStudent('Z')];
    for (const s of [x, y, z]) {
      await join(s, cls.student_code);
      await share(s);
    }
    await log(x, 60);
    await log(y, 60);
    await log(z, 10);
    const r = await ranking(x);
    expect(r.entries.map((e) => [e.display_name, e.rank])).toEqual([['X', 1], ['Y', 1], ['Z', 3]]);
  });

  it('未来の日付の記録は数えない', async () => {
    const t = await makeTeacher();
    const cls = await makeClass(t);
    const s = await makeStudent('S');
    await join(s, cls.student_code);
    await share(s);
    await log(s, 40);
    await log(s, 300, 8);
    expect((await ranking(s)).my_minutes).toBe(40);
  });

  it('先生とクラスに入っていない生徒には何も返さない', async () => {
    const t = await makeTeacher();
    await makeClass(t);
    const loner = await makeStudent('ひとり');
    for (const who of [t, loner]) {
      const r = await ranking(who);
      expect(r.joined).toBe(false);
      expect(r.entries).toEqual([]);
      expect(r.hidden_count).toBe(0);
    }
  });

  it('公開は本人だけが変えられ、get_my_profile に出る', async () => {
    const a = await makeStudent('A2');
    const b = await makeStudent('B2');
    const me = async (who: string) =>
      (await asUser(who, (c) => c.query('select share_study_time from get_my_profile()'))).rows[0].share_study_time;
    expect(await me(a)).toBe(false);
    await share(a);
    expect(await me(a)).toBe(true);
    const r = await asUser(b, (c) => c.query('update profiles set share_study_time=true where id=$1', [a]));
    expect(r.rowCount).toBe(0);
  });
});

describe('先生のみんなの記録（class_week_ranking_for）', () => {
  const forTeacher = (who: string, cls: string) =>
    asUser(who, async (c) => (await c.query('select class_week_ranking_for($1) as r', [cls])).rows[0].r as Ranking);

  it('担当の先生には、公開している生徒だけ。公開していない人は人数だけ', async () => {
    const t = await makeTeacher();
    const cls = await makeClass(t);
    const a = await makeStudent('TA');
    const b = await makeStudent('TB');
    for (const s of [a, b]) await join(s, cls.student_code);
    await share(a);
    await log(a, 50);
    await log(b, 999);
    const r = await forTeacher(t, cls.id);
    expect(r.joined).toBe(true);
    expect(r.entries).toEqual([{ rank: 1, display_name: 'TA', minutes: 50, is_me: false, pet_id: 'cat-1' }]);
    expect(r.hidden_count).toBe(1);
    expect(r.my_minutes).toBe(0);
  });

  it('担当でない先生・生徒には何も返さない', async () => {
    const t = await makeTeacher();
    const cls = await makeClass(t);
    const s = await makeStudent('TC');
    await join(s, cls.student_code);
    await share(s);
    const other = await makeTeacher('他の先生');
    for (const who of [other, s]) {
      const r = await forTeacher(who, cls.id);
      expect(r.joined).toBe(false);
      expect(r.entries).toEqual([]);
    }
  });
});
