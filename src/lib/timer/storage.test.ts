import { describe, expect, it } from 'vitest';
import { createTimerStorage, type StorageLike } from './storage';

function fakeStorage(opts: { failGet?: boolean; failSet?: boolean } = {}): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => {
      if (opts.failGet) throw new Error('no storage');
      return data.get(k) ?? null;
    },
    setItem: (k, v) => {
      if (opts.failSet) throw new Error('quota');
      data.set(k, v);
    },
    removeItem: (k) => {
      data.delete(k);
    },
  };
}

describe('createTimerStorage', () => {
  it('ふつうは端末に読み書きする', () => {
    const s = fakeStorage();
    const t = createTimerStorage(() => s);
    t.write('k', 'v');
    expect(s.data.get('k')).toBe('v');
    expect(t.read('k')).toBe('v');
    t.write('k', null);
    expect(t.read('k')).toBeNull();
  });
  it('書き込めない（容量いっぱい）ときも、この画面の中では書いた値が読める', () => {
    const s = fakeStorage({ failSet: true });
    s.data.set('k', 'old');
    const t = createTimerStorage(() => s);
    t.write('k', 'new');
    expect(t.read('k')).toBe('new');
    t.write('k', null);
    expect(t.read('k')).toBeNull();
  });
  it('読めないときも、この画面の中で続けられる', () => {
    const t = createTimerStorage(() => fakeStorage({ failGet: true, failSet: true }));
    expect(t.read('k')).toBeNull();
    t.write('k', 'v');
    expect(t.read('k')).toBe('v');
  });
});
