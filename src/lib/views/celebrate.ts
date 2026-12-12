// 進捗の輪が一周したときの演出を出すかどうか（同じ週・同じ日に何度も出さない）
import { weekStartJST } from '../date';

export type RingKey = 'study' | 'streak' | 'plan';

/** 端末に覚えるキー。勉強時間・連続日数はその週、予定の達成はその日に1回 */
export function celebrationKey(ring: RingKey, today: string): string {
  return `celebrated:${ring}:${ring === 'plan' ? today : weekStartJST(today)}`;
}

/** 一周していて、まだ見ていないときだけ出す */
export function shouldCelebrate(ratio: number, seen: boolean): boolean {
  return ratio >= 1 && !seen;
}
