import { describe, expect, it } from 'vitest';
import { buildAttachmentPath, checkFile, formatFileSize, validateChatBody } from './validation';

describe('validateChatBody', () => {
  it('空で添付なしはエラー', () => {
    expect(validateChatBody('  ', false)).toEqual({ ok: false, error: 'メッセージを入れてください' });
  });
  it('空でも添付があれば null', () => {
    expect(validateChatBody('  ', true)).toEqual({ ok: true, value: null });
  });
  it('前後の空白を取る', () => {
    expect(validateChatBody(' こんにちは ', false)).toEqual({ ok: true, value: 'こんにちは' });
  });
  it('2000文字はOK、2001文字はNG', () => {
    expect(validateChatBody('あ'.repeat(2000), false).ok).toBe(true);
    expect(validateChatBody('あ'.repeat(2001), false)).toEqual({ ok: false, error: 'メッセージは2000文字までです' });
  });
});

describe('checkFile', () => {
  const MB10 = 10 * 1024 * 1024;
  it('10MBちょうどはOK', () => {
    expect(checkFile({ name: 'a.pdf', size: MB10, type: 'application/pdf' })).toEqual({ ok: true });
  });
  it('10MB超はNG', () => {
    expect(checkFile({ name: 'a.pdf', size: MB10 + 1, type: 'application/pdf' })).toEqual({ ok: false, error: 'ファイルは10MBまでです' });
  });
  it('実行ファイルはNG（大文字小文字不問）', () => {
    expect(checkFile({ name: 'SETUP.EXE', size: 10, type: '' })).toEqual({ ok: false, error: 'このファイルは送れません' });
    expect(checkFile({ name: 'run.sh', size: 10, type: '' })).toEqual({ ok: false, error: 'このファイルは送れません' });
  });
  it('末尾のドット・空白や全角でも実行ファイルはNG', () => {
    for (const name of ['a.exe.', 'a.exe ', 'a.exe. .', 'A.ＥＸＥ']) {
      expect(checkFile({ name, size: 10, type: '' })).toEqual({ ok: false, error: 'このファイルは送れません' });
    }
  });
  it('拡張子なしはOK', () => {
    expect(checkFile({ name: 'メモ', size: 10, type: '' })).toEqual({ ok: true });
  });
});

describe('buildAttachmentPath', () => {
  it('拡張子を小文字で付ける', () => {
    expect(buildAttachmentPath('c1', '過去問 解説.PDF', 'u1')).toBe('c1/u1.pdf');
  });
  it('拡張子がなければ付けない', () => {
    expect(buildAttachmentPath('c1', 'メモ', 'u1')).toBe('c1/u1');
  });
  it('英数字でない・長すぎる拡張子は付けない', () => {
    expect(buildAttachmentPath('c1', 'a.資料', 'u1')).toBe('c1/u1');
    expect(buildAttachmentPath('c1', 'a.12345678901', 'u1')).toBe('c1/u1');
    expect(buildAttachmentPath('c1', 'a.1234567890', 'u1')).toBe('c1/u1.1234567890');
  });
});

describe('formatFileSize', () => {
  it('単位をつける', () => {
    expect(formatFileSize(532)).toBe('532 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(3_500_000)).toBe('3.3 MB');
  });
});
