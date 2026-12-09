import { describe, expect, it } from 'vitest';
import { verifyInviteCode } from './invite';

describe('verifyInviteCode', () => {
  it('一致すれば true', () => {
    expect(verifyInviteCode('abc123', 'abc123')).toBe(true);
  });
  it('前後の空白は無視する', () => {
    expect(verifyInviteCode(' abc123 ', 'abc123')).toBe(true);
  });
  it('違えば false', () => {
    expect(verifyInviteCode('abc124', 'abc123')).toBe(false);
  });
  it('長さが違っても例外にならない', () => {
    expect(verifyInviteCode('abc', 'abc123')).toBe(false);
  });
  it('expected が空なら常に false', () => {
    expect(verifyInviteCode('', undefined)).toBe(false);
    expect(verifyInviteCode('', '')).toBe(false);
    expect(verifyInviteCode('x', '  ')).toBe(false);
  });
});
