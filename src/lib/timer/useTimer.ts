'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { parseTimer, timerKey, type TimerState } from './session';

// 同じタブの中での書き換えを知らせる合図（ほかのタブからは storage イベントが来る）
const CHANGE_EVENT = 'study-timer-change';
// localStorage が使えない（プライベートモードなど）ときは、この画面の中だけで持つ
const memory = new Map<string, string>();

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memory.get(key) ?? null;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

/**
 * 端末に保存した勉強タイマー。ユーザーごとのキーで持ち、ログアウトしても消さない。
 * loaded が false の間（サーバーでの描画）は、まだ端末から読んでいない。
 */
export function useTimer(userId: string) {
  const key = timerKey(userId);
  // 文字列のまま受け取り、変わったときだけ読み直す（毎回新しい値を作らない）
  const raw = useSyncExternalStore(
    subscribe,
    () => readRaw(key),
    () => undefined,
  );
  const state: TimerState | null = useMemo(() => (raw === undefined ? null : parseTimer(raw)), [raw]);

  const update = useCallback(
    (next: TimerState | null) => {
      try {
        if (next === null) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, JSON.stringify(next));
      } catch {
        if (next === null) memory.delete(key);
        else memory.set(key, JSON.stringify(next));
      }
      window.dispatchEvent(new Event(CHANGE_EVENT));
    },
    [key],
  );

  return { state, loaded: raw !== undefined, update };
}

/** active の間だけ、1秒ごとに今の時刻を返す（表示の描き直し用） */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}
