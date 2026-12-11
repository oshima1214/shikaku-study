import { daysBetween } from '../date';
import { isOverdue, isStale, latestScorePercent, weekMinutes } from '../progress';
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
  /** 期限の数え方に使うやること（AI のスケジュール） */
  items: { student_id: string; certification_id: string; due_on: string; done_at: string | null }[],
  today: string,
): StudentRow[] {
  return students
    .map((s): StudentRow => {
      const ownCerts = certs.filter((c) => c.student_id === s.id);
      const active = ownCerts.filter((c) => c.ended_at === null);
      const activeIds = new Set(active.map((c) => c.id));
      const ownLogs = logs.filter((l) => l.student_id === s.id);
      const ownItems = items.filter((i) => i.student_id === s.id && activeIds.has(i.certification_id));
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
        overdueCount: ownItems.filter((i) => isOverdue(i, today)).length,
      };
    })
    .sort((a, b) => a.displayName.localeCompare(b.displayName, 'ja'));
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
