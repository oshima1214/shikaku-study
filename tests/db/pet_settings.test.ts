import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asUser, createUser, startDb, stopDb } from './harness';

async function makeStudent(name = '生徒') {
  const id = await createUser({ full_name: name });
  await asUser(id, (c) => c.query('select set_role_student()'));
  return id;
}
const myProfile = (who: string) =>
  asUser(who, async (c) => (await c.query('select * from get_my_profile()')).rows[0]);
const setPet = (who: string, pet: string, motion: string) =>
  asUser(who, (c) => c.query('update profiles set pet_id=$1, pet_motion=$2 where id=auth.uid()', [pet, motion]));

beforeAll(async () => { await startDb(); }, 120_000);
afterAll(async () => { await stopDb(); });

describe('ペットの設定', () => {
  it('はじめは cat-1 と smooth', async () => {
    const s = await makeStudent();
    const p = await myProfile(s);
    expect([p.pet_id, p.pet_motion]).toEqual(['cat-1', 'smooth']);
  });

  it('本人は変えられ、get_my_profile に出る', async () => {
    const s = await makeStudent();
    await setPet(s, 'cat-3', 'two');
    const p = await myProfile(s);
    expect([p.pet_id, p.pet_motion]).toEqual(['cat-3', 'two']);
  });

  it('形のおかしい値は断られる', async () => {
    const s = await makeStudent();
    await expect(setPet(s, 'Cat 1', 'smooth')).rejects.toThrow();
    await expect(setPet(s, '', 'smooth')).rejects.toThrow();
    await expect(setPet(s, 'cat-2', 'fast')).rejects.toThrow();
  });

  it('ほかの人のペットは変えられない', async () => {
    const a = await makeStudent('A');
    const b = await makeStudent('B');
    const r = await asUser(b, (c) => c.query(`update profiles set pet_id='cat-5' where id=$1`, [a]));
    expect(r.rowCount).toBe(0);
    expect((await myProfile(a)).pet_id).toBe('cat-1');
  });
});
