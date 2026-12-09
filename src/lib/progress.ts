import { daysBetween, weekStartJST } from './date';

export type LogLike = {
  studied_on: string;
  minutes: number;
  score: number | null;
  max_score: number | null;
};

/**
 * 連続日数。今日の記録があれば今日から、なければ昨日から、さかのぼって途切れるまで数える。
 * 昨日も今日もなければ 0。
 */
export function streakDays(dates: string[], today: string): number {
  // 今日より後の日付は無視し、重複を除いて新しい順に並べる
  const uniq = Array.from(new Set(dates))
    .filter((d) => daysBetween(d, today) >= 0)
    .sort((a, b) => daysBetween(a, b));
  if (uniq.length === 0) return 0;

  // 最新の記録が今日(0)か昨日(1)でなければ連続は途切れている
  const start = daysBetween(uniq[0], today);
  if (start > 1) return 0;

  let count = 0;
  for (const d of uniq) {
    if (daysBetween(d, today) === start + count) {
      count++;
    } else {
      break;
    }
  }
  return count;
}

/** 今週（月曜〜今日）の学習時間の合計（分） */
export function weekMinutes(logs: LogLike[], today: string): number {
  const monday = weekStartJST(today);
  return logs
    .filter((log) => log.studied_on >= monday && log.studied_on <= today)
    .reduce((sum, log) => sum + log.minutes, 0);
}

/** 全期間の学習時間の合計（分） */
export function totalMinutes(logs: LogLike[]): number {
  return logs.reduce((sum, log) => sum + log.minutes, 0);
}

/** 点数のある記録を日付の古い順に、得点率（％・四捨五入）の配列にする */
export function scoreSeries(logs: LogLike[]): number[] {
  return logs
    .filter((log) => log.score !== null && log.max_score !== null && log.max_score > 0)
    .slice()
    .sort((a, b) => (a.studied_on < b.studied_on ? -1 : a.studied_on > b.studied_on ? 1 : 0))
    .map((log) => Math.round(((log.score as number) / (log.max_score as number)) * 100));
}

/** 最新の得点率（％）。点数のある記録がなければ null */
export function latestScorePercent(logs: LogLike[]): number | null {
  const series = scoreSeries(logs);
  return series.length > 0 ? series[series.length - 1] : null;
}

/** 試験日までの日数。試験日が未設定なら null */
export function daysUntil(examDate: string | null, today: string): number | null {
  if (examDate === null) return null;
  return daysBetween(today, examDate);
}

/** 期限を過ぎていて、まだ終わっていない項目か */
export function isOverdue(
  item: { due_on: string; done_at: string | null },
  today: string,
): boolean {
  return item.done_at === null && item.due_on < today;
}

/** 最後の記録から7日以上たっている（記録なしも含む）か */
export function isStale(lastLoggedOn: string | null, today: string): boolean {
  if (lastLoggedOn === null) return true;
  return daysBetween(lastLoggedOn, today) >= 7;
}

/** 分を「○時間○分」の表記にする（例: 380 → 6時間20分, 45 → 45分, 120 → 2時間） */
export function formatMinutes(min: number): string {
  const hours = Math.floor(min / 60);
  const rest = min % 60;
  if (hours === 0) return `${rest}分`;
  if (rest === 0) return `${hours}時間`;
  return `${hours}時間${rest}分`;
}
