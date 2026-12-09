const jstFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Tokyo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const MS_PER_DAY = 86_400_000;

function toUtcMs(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUtcMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** 日本時間での今日の日付 (YYYY-MM-DD) */
export function todayJST(now: Date = new Date()): string {
  return jstFormatter.format(now);
}

/** その週の月曜日の日付 (YYYY-MM-DD)。月曜はじまり */
export function weekStartJST(today: string): string {
  const ms = toUtcMs(today);
  const dow = new Date(ms).getUTCDay(); // 0=日
  const sinceMonday = (dow + 6) % 7;
  return fromUtcMs(ms - sinceMonday * MS_PER_DAY);
}

/** to - from の日数。同じ日なら 0 */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / MS_PER_DAY);
}
