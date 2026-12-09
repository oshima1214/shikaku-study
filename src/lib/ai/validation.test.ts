import { describe, expect, it } from 'vitest';
import { dailyLimit, titleFrom, validateQuestion } from './validation';

describe('validateQuestion', () => {
  it('空白だけは断る', () => {
    expect(validateQuestion('  ')).toEqual({ ok: false, error: '質問を入れてください' });
  });
  it('2001文字は断る、2000文字は通す', () => {
    expect(validateQuestion('あ'.repeat(2001))).toEqual({ ok: false, error: '質問は2000文字までです' });
    expect(validateQuestion('あ'.repeat(2000)).ok).toBe(true);
  });
  it('前後の空白を除く', () => {
    expect(validateQuestion(' 過去問の解き方 ')).toEqual({ ok: true, value: '過去問の解き方' });
  });
  it('文字列以外は断る', () => {
    expect(validateQuestion(123).ok).toBe(false);
  });
});

describe('titleFrom', () => {
  it('改行を空白にして先頭20文字＋…', () => {
    expect(titleFrom('サブネットマスクが\nよく分かりません。教えて')).toBe('サブネットマスクが よく分かりません。教…');
  });
  it('20文字以内はそのまま', () => {
    expect(titleFrom(' 過去問の解き方 ')).toBe('過去問の解き方');
    expect(titleFrom('あ'.repeat(20))).toBe('あ'.repeat(20));
  });
});

describe('dailyLimit', () => {
  it('なし・不正は20', () => {
    expect(dailyLimit(undefined)).toBe(20);
    for (const v of ['0', 'abc', '2000', '', '1.5']) expect(dailyLimit(v)).toBe(20);
  });
  it('1〜1000 の整数はそのまま', () => {
    expect(dailyLimit('5')).toBe(5);
    expect(dailyLimit('1000')).toBe(1000);
  });
});
