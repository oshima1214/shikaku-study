import { formatMinutes } from '../progress';

// みんなの記録（class_week_ranking の結果）を画面で使う形にする

export type RankingEntry = { rank: number; name: string; minutes: number; isMe: boolean; petId: string };
export type RankingView = {
  joined: boolean;
  weekStart: string;
  weekEnd: string;
  entries: RankingEntry[];
  hiddenCount: number;
  myMinutes: number;
  /** 本人の先週（月〜日）の合計 */
  myLastWeekMinutes: number;
};

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** 形がおかしければ null（画面では「読み込めませんでした」にする） */
export function parseRanking(data: unknown): RankingView | null {
  if (typeof data !== 'object' || data === null) return null;
  const o = data as Record<string, unknown>;
  if (typeof o.joined !== 'boolean' || !isDay(o.week_start) || !isDay(o.week_end)) return null;
  if (!Array.isArray(o.entries) || !isCount(o.hidden_count) || !isCount(o.my_minutes) || !isCount(o.my_last_week_minutes)) return null;
  const entries: RankingEntry[] = [];
  for (const e of o.entries) {
    if (typeof e !== 'object' || e === null) return null;
    const r = e as Record<string, unknown>;
    if (
      !isCount(r.rank) ||
      typeof r.display_name !== 'string' ||
      !isCount(r.minutes) ||
      typeof r.is_me !== 'boolean' ||
      typeof r.pet_id !== 'string'
    ) {
      return null;
    }
    entries.push({ rank: r.rank, name: r.display_name, minutes: r.minutes, isMe: r.is_me, petId: r.pet_id });
  }
  return {
    joined: o.joined,
    weekStart: o.week_start,
    weekEnd: o.week_end,
    entries,
    hiddenCount: o.hidden_count,
    myMinutes: o.my_minutes,
    myLastWeekMinutes: o.my_last_week_minutes,
  };
}

/** '2026-12-07', '2026-12-13' → '12/7〜12/13' */
export function weekLabel(start: string, end: string): string {
  const md = (d: string) => {
    const [, m, day] = d.split('-').map(Number);
    return `${m}/${day}`;
  };
  return `${md(start)}〜${md(end)}`;
}

/** バーの長さ（%）。1位（max）を100とする。少しでも勉強していれば見えるように最低2 */
export function barPercent(minutes: number, max: number): number {
  if (!(max > 0) || !(minutes > 0)) return 0;
  return Math.max(2, Math.round((minutes / max) * 100));
}

/** 表彰台に乗せる上位3人を、2位・1位・3位の並びで返す（同率は同じ順位）。足りなければいる人だけ */
export function podiumOrder(entries: RankingEntry[]): { place: 1 | 2 | 3; entry: RankingEntry }[] {
  const top = entries.slice(0, 3).map((entry) => ({ place: Math.min(3, entry.rank) as 1 | 2 | 3, entry }));
  if (top.length < 2) return top;
  return [top[1], top[0], ...top.slice(2)];
}

/** 本人の「先週より +1時間20分」。両方0なら出さない */
export function growthLabel(thisWeek: number, lastWeek: number): string | null {
  if (thisWeek === 0 && lastWeek === 0) return null;
  const diff = thisWeek - lastWeek;
  if (diff === 0) return '先週と同じ';
  return `先週より ${diff > 0 ? '+' : '-'}${formatMinutes(Math.abs(diff))}`;
}
