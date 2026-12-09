import { describe, expect, it } from 'vitest';
import { applySendResult, makeLocalMessage, type AiViewMessage } from './view';

const msg = (id: string, role: 'user' | 'model', content: string): AiViewMessage => ({
  id,
  role,
  content,
  created_at: '2026-12-09T00:00:00Z',
});

describe('applySendResult', () => {
  const local = makeLocalMessage('こんにちは', 'a', new Date('2026-12-09T00:00:00Z'));

  it('成功: 仮の質問を本物に差し替え、返事を足す', () => {
    const before = [msg('1', 'user', 'まえ'), local];
    const after = applySendResult(before, local.id, {
      ok: true,
      userMessage: msg('2', 'user', 'こんにちは'),
      reply: msg('3', 'model', 'やあ'),
    });
    expect(after.map((m) => m.id)).toEqual(['1', '2', '3']);
  });

  it('失敗: 質問は残る。本物が返れば差し替える', () => {
    expect(applySendResult([local], local.id, { ok: false }).map((m) => m.id)).toEqual([local.id]);
    expect(
      applySendResult([local], local.id, { ok: false, userMessage: msg('2', 'user', 'こんにちは') }).map((m) => m.id),
    ).toEqual(['2']);
  });

  it('同じ返事を二重に足さない', () => {
    const reply = msg('3', 'model', 'やあ');
    const after = applySendResult([local, reply], local.id, { ok: true, userMessage: msg('2', 'user', 'x'), reply });
    expect(after.filter((m) => m.id === '3')).toHaveLength(1);
  });
});
