import { daysBetween } from '../date';
import { isStale, latestScorePercent, weekMinutes } from '../progress';
import type { Certification, StudyLog } from './student';

/** get_class_students が返す形 */
export type ClassStudent = { id: string; display_name: string; account_name: string };

export type StudentRow = {
  id: string;
  displayName: string;
  accountName: string;
  certNames: string[]; // 終了していない資格
  weekMinutes: number;
  latestScore: number | null;
  lastLoggedOn: string | null;
  daysSinceLast: number | null;
  stale: boolean;
  overdueCount: number;
};

export function buildStudentRows(
  students: ClassStudent[],
  certs: Certification[],
  logs: StudyLog[],
  /** 生徒ごとの、昨日までのチェックしていないやることの数（データベースの class_overdue_counts） */
  overdueByStudent: Record<string, number>,
  today: string,
): StudentRow[] {
  return students
    .map((s): StudentRow => {
      const ownCerts = certs.filter((c) => c.student_id === s.id);
      const active = ownCerts.filter((c) => c.ended_at === null);
      const ownLogs = logs.filter((l) => l.student_id === s.id);
      const lastLoggedOn = ownLogs.reduce<string | null>(
        (max, l) => (max === null || l.studied_on > max ? l.studied_on : max),
        null,
      );
      return {
        id: s.id,
        displayName: s.display_name,
        accountName: s.account_name,
        certNames: active.map((c) => c.name),
        weekMinutes: weekMinutes(ownLogs, today),
        latestScore: latestScorePercent(ownLogs),
        lastLoggedOn,
        daysSinceLast: lastLoggedOn === null ? null : daysBetween(lastLoggedOn, today),
        stale: isStale(lastLoggedOn, today),
        overdueCount: overdueByStudent[s.id] ?? 0,
      };
    })
    .sort((a, b) => a.displayName.localeCompare(b.displayName, 'ja'));
}

/**
 * クラスの一覧の上に出す「声をかけたい生徒」。7日以上記録がない（stale）か、遅れがある生徒を、理由つきで。
 * 並びは元の一覧（名前順）のまま。
 */
export function needsAttention(rows: StudentRow[]): { row: StudentRow; reasons: string[] }[] {
  return rows
    .map((row) => {
      const reasons: string[] = [];
      if (row.stale) reasons.push(row.daysSinceLast === null ? 'まだ記録なし' : `${row.daysSinceLast}日記録なし`);
      if (row.overdueCount > 0) reasons.push(`遅れ ${row.overdueCount}`);
      return { row, reasons };
    })
    .filter((r) => r.reasons.length > 0);
}

/** 頭文字の丸の色。白い文字が 4.5:1 以上になる 6 色 */
const AVATAR_COLORS = ['#0066CC', '#1E7E34', '#C4170C', '#7A4D00', '#5B3FB8', '#0E6E73'] as const;

export function avatarColor(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + (ch.codePointAt(0) ?? 0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function initialOf(name: string): string {
  const t = name.trim();
  return t === '' ? '？' : Array.from(t)[0];
}
