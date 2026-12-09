import { describe, expect, it } from 'vitest';
import {
  buildAttachmentPath,
  checkAttachmentInput,
  checkFile,
  formatFileSize,
  validateChatBody,
} from './validation';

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

describe('checkAttachmentInput', () => {
  const c = 'c1';
  const good = { path: 'c1/u1.pdf', name: '解説.pdf', size: 100, type: 'application/pdf' };
  const FAIL = '送れませんでした。もう一度お試しください';
  it('正しい入力は通る', () => {
    expect(checkAttachmentInput(c, good)).toEqual({ ok: true, value: good });
  });
  it('オブジェクトでない', () => {
    for (const a of [null, 'x', 1, undefined]) {
      expect(checkAttachmentInput(c, a)).toEqual({ ok: false, error: FAIL });
    }
  });
  it('型が違う', () => {
    expect(checkAttachmentInput(c, { ...good, size: '1' }).ok).toBe(false);
    expect(checkAttachmentInput(c, { ...good, name: 1 }).ok).toBe(false);
    expect(checkAttachmentInput(c, { ...good, type: null }).ok).toBe(false);
    expect(checkAttachmentInput(c, { ...good, path: 1 }).ok).toBe(false);
    expect(checkAttachmentInput(c, { ...good, size: NaN }).ok).toBe(false);
  });
  it('パスの検査', () => {
    for (const path of ['c2/u1.pdf', 'c1/../u1', 'c1/a/b', '/c1/u1', 'c1/', 'c1u1']) {
      expect(checkAttachmentInput(c, { ...good, path })).toEqual({ ok: false, error: FAIL });
    }
  });
  it('サイズ超過と禁止拡張子はcheckFileのメッセージ', () => {
    expect(checkAttachmentInput(c, { ...good, size: 10 * 1024 * 1024 + 1 })).toEqual({
      ok: false,
      error: 'ファイルは10MBまでです',
    });
    expect(checkAttachmentInput(c, { ...good, name: 'a.exe' })).toEqual({
      ok: false,
      error: 'このファイルは送れません',
    });
  });
  it('空のtypeはapplication/octet-streamにする', () => {
    for (const type of ['', '  ']) {
      expect(checkAttachmentInput(c, { ...good, type })).toEqual({
        ok: true,
        value: { ...good, type: 'application/octet-stream' },
      });
    }
  });
  it('nameは255文字、typeは100文字まで', () => {
    expect(checkAttachmentInput(c, { ...good, name: 'a'.repeat(251) + '.pdf' }).ok).toBe(true);
    expect(checkAttachmentInput(c, { ...good, name: 'a'.repeat(252) + '.pdf' })).toEqual({ ok: false, error: FAIL });
    expect(checkAttachmentInput(c, { ...good, type: 'a'.repeat(100) }).ok).toBe(true);
    expect(checkAttachmentInput(c, { ...good, type: 'a'.repeat(101) })).toEqual({ ok: false, error: FAIL });
  });
});
