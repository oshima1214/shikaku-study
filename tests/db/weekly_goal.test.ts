import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asUser, createUser, startDb, stopDb } from './harness';

beforeAll(async () => { await startDb(); }, 120_000);
afterAll(async () => { await stopDb(); });

const goalOf = (who: string, of = who) =>
  asUser(who, async (c) =>
    (await c.query('select weekly_goal_minutes from profiles where id=$1', [of])).rows[0]?.weekly_goal_minutes as number);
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
});
