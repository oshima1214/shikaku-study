// 予定の画面（AI のスケジュール）の形を決める純粋な関数
import { daysBetween } from '../date';

export type ScheduleTask = {
  id: string;
  certification_id: string;
  unit_id: string | null;
  due_on: string;
  kind: string;
  title: string;
  position: number;
  done_at: string | null;
};

export type DayState = 'done' | 'partial' | 'missed' | 'planned' | 'none';

/** カレンダーの1日の色。全部やった・一部・過ぎた日で何もしていない・今日以降でまだ・やることなし */
export function dayState(tasks: ScheduleTask[], day: string, today: string): DayState {
  const own = tasks.filter((t) => t.due_on === day);
  if (own.length === 0) return 'none';
  const done = own.filter((t) => t.done_at !== null).length;
  if (done === own.length) return 'done';
  if (done > 0) return 'partial';
  return day < today ? 'missed' : 'planned';
}

/** 'YYYY-MM' の月を、日曜はじまりの週ごとに並べる。月の外は null */
export function monthGrid(month: string): (string | null)[][] {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = Array(first.getUTCDay()).fill(null);
  for (let d = 1; d <= days; d++) cells.push(`${month}-${String(d).padStart(2, '0')}`);
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** 上のカウントダウンとゲージ */
export function scheduleSummary(
  tasks: ScheduleTask[],
  today: string,
  examDate: string | null,
): { daysLeft: number | null; done: number; total: number; percent: number } {
  const done = tasks.filter((t) => t.done_at !== null).length;
  const total = tasks.length;
  return {
    daysLeft: examDate === null ? null : daysBetween(today, examDate),
    done,
    total,
    percent: total === 0 ? 0 : Math.round((done / total) * 100),
  };
}

/** その日のやること（position 順） */
export function tasksOn(tasks: ScheduleTask[], day: string): ScheduleTask[] {
  return tasks.filter((t) => t.due_on === day).sort((a, b) => a.position - b.position);
}

/** その日を含む、日曜はじまりの7日（カレンダーの週の表示） */
export function weekOf(day: string): string[] {
  const [y, m, d] = day.split('-').map(Number);
  const start = Date.UTC(y, m - 1, d) - new Date(Date.UTC(y, m - 1, d)).getUTCDay() * 86_400_000;
  return Array.from({ length: 7 }, (_, i) => new Date(start + i * 86_400_000).toISOString().slice(0, 10));
}
