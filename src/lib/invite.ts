import { timingSafeEqual } from 'node:crypto';

/** 先生の招待コードを確認する。前後の空白は無視し、定数時間で比べる。 */
export function verifyInviteCode(input: string, expected: string | undefined): boolean {
  const exp = (expected ?? '').trim();
  if (exp === '') return false;
  const a = Buffer.from(input.trim());
  const b = Buffer.from(exp);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
