'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { parseTimer, timerKey, type TimerState } from './session';
import { createTimerStorage } from './storage';
import { todayJST } from '@/lib/date';
import { hourJST as hourOfJST } from '@/lib/home/sky';

// 同じタブの中での書き換えを知らせる合図（ほかのタブからは storage イベントが来る）
const CHANGE_EVENT = 'study-timer-change';
const store = createTimerStorage(() => window.localStorage);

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
    () => store.read(key),
    () => undefined,
  );
  const state: TimerState | null = useMemo(() => (raw === undefined ? null : parseTimer(raw)), [raw]);

  const update = useCallback(
    (next: TimerState | null) => {
      store.write(key, next === null ? null : JSON.stringify(next));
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

function subscribeDay(onChange: () => void) {
  // 1分ごとと、アプリに戻ってきたとき（翌朝ホーム画面から開いたときなど）に読み直す
  const id = window.setInterval(onChange, 60_000);
  document.addEventListener('visibilitychange', onChange);
  return () => {
    window.clearInterval(id);
    document.removeEventListener('visibilitychange', onChange);
  };
}

/** 端末の今日（日本時間）。サーバーでの描画では serverToday */
export function useTodayJST(serverToday: string): string {
  return useSyncExternalStore(subscribeDay, () => todayJST(), () => serverToday);
}

/** 端末の今の時（日本時間 0〜23）。サーバーでの描画では昼（12）として扱い、画面を開いたあとに合わせる */
export function useHourJST(): number {
  return useSyncExternalStore(subscribeDay, () => hourOfJST(new Date()), () => 12);
}
