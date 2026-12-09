import { describe, expect, it, vi } from 'vitest';
import { withTimeout } from './timeout';

describe('withTimeout', () => {
  it('間に合えば結果を返す', async () => {
    await expect(withTimeout(Promise.resolve(1), 100, 'x')).resolves.toBe(1);
  });
  it('間に合わなければ message で失敗する', async () => {
    vi.useFakeTimers();
    const p = withTimeout(new Promise<number>(() => {}), 1000, 'タイムアウト');
    const assertion = expect(p).rejects.toThrow('タイムアウト');
    await vi.advanceTimersByTimeAsync(1000);
    await assertion;
    vi.useRealTimers();
  });
  it('元の失敗はそのまま通す', async () => {
    await expect(withTimeout(Promise.reject(new Error('e')), 100, 'x')).rejects.toThrow('e');
  });
});
