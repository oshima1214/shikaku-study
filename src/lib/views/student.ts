import type { Database } from '@/lib/supabase/types';
import { daysUntil, isOverdue, scoreSeries, streakDays, totalMinutes, weekMinutes } from '../progress';

export type Certification = Database['public']['Tables']['certifications']['Row'];
export type StudyLog = Database['public']['Tables']['study_logs']['Row'];
export type PlanItem = Database['public']['Tables']['plan_items']['Row'];

export type ProgressViewModel = {
  empty: boolean;
  streakDays: number;
  certs: {
    id: string;
    name: string;
    daysUntilExam: number | null;
    weekMinutes: number;
    totalMinutes: number;
    scores: number[];
    recent: StudyLog[];
  }[];
  endedCerts: { id: string; name: string; totalMinutes: number }[];
};

export function buildProgressView(
  certs: Certification[],
  logs: StudyLog[],
  today: string,
): ProgressViewModel {
  const logsOf = (id: string) => logs.filter((l) => l.certification_id === id);
  const active = certs.filter((c) => c.ended_at === null);
  const ended = certs.filter((c) => c.ended_at !== null);

  const sorted = active.slice().sort((a, b) => {
    if (a.exam_date === b.exam_date) return 0;
    if (a.exam_date === null) return 1;
    if (b.exam_date === null) return -1;
    return a.exam_date < b.exam_date ? -1 : 1;
  });

  return {
    empty: active.length === 0,
    streakDays: streakDays(
      logs.map((l) => l.studied_on),
      today,
    ),
    certs: sorted.map((c) => {
      const own = logsOf(c.id);
      return {
        id: c.id,
        name: c.name,
        daysUntilExam: daysUntil(c.exam_date, today),
        weekMinutes: weekMinutes(own, today),
        totalMinutes: totalMinutes(own),
        scores: scoreSeries(own),
        recent: own
          .slice()
          .sort((a, b) =>
            a.studied_on === b.studied_on
              ? a.created_at < b.created_at ? 1 : -1
              : a.studied_on < b.studied_on ? 1 : -1,
          )
          .slice(0, 5),
      };
    }),
    endedCerts: ended.map((c) => ({
      id: c.id,
      name: c.name,
      totalMinutes: totalMinutes(logsOf(c.id)),
    })),
  };
}

export type ScheduleItem = { id: string; due_on: string; title: string; done: boolean; overdue: boolean };

export type ScheduleViewModel = {
  empty: boolean;
  certs: {
    id: string;
    name: string;
    examDate: string | null;
    daysUntilExam: number | null;
    items: ScheduleItem[];
    overdueCount: number;
  }[];
  endedCerts: { id: string; name: string; items: ScheduleItem[] }[];
};

export function buildScheduleView(
  certs: Certification[],
  items: PlanItem[],
  today: string,
): ScheduleViewModel {
  const active = certs.filter((c) => c.ended_at === null);
  const ended = certs.filter((c) => c.ended_at !== null);
  const sorted = active.slice().sort((a, b) => {
    if (a.exam_date === b.exam_date) return 0;
    if (a.exam_date === null) return 1;
    if (b.exam_date === null) return -1;
    return a.exam_date < b.exam_date ? -1 : 1;
  });
  // 終了した資格は終わったものとして扱うので、期限切れにはしない
  const itemsOf = (certId: string, markOverdue: boolean): ScheduleItem[] =>
    items
      .filter((i) => i.certification_id === certId)
      .sort(comparePlanItems)
      .map((i) => ({
        id: i.id,
        due_on: i.due_on,
        title: i.title,
        done: i.done_at !== null,
        overdue: markOverdue && isOverdue(i, today),
      }));
  return {
    empty: active.length === 0,
    endedCerts: ended.map((c) => ({ id: c.id, name: c.name, items: itemsOf(c.id, false) })),
    certs: sorted.map((c) => {
      const own = itemsOf(c.id, true);
      return {
        id: c.id,
        name: c.name,
        examDate: c.exam_date,
        daysUntilExam: daysUntil(c.exam_date, today),
        items: own,
        overdueCount: own.filter((i) => i.overdue).length,
      };
    }),
  };
}

/** 表示順: position 順、同じなら due_on 順 */
export function comparePlanItems(
  a: { position: number; due_on: string },
  b: { position: number; due_on: string },
): number {
  if (a.position !== b.position) return a.position - b.position;
  return a.due_on === b.due_on ? 0 : a.due_on < b.due_on ? -1 : 1;
}

/**
 * 表示順で隣と position を入れ替える。同じ position があれば先に 0..n-1 に振り直す。
 * position が変わる行だけを返す（動かせないときは空）。
 */
export function computeMove(
  items: { id: string; position: number; due_on: string }[],
  id: string,
  dir: 'up' | 'down',
): { id: string; position: number }[] {
  const list = items.slice().sort(comparePlanItems);
  const idx = list.findIndex((i) => i.id === id);
  const other = dir === 'up' ? idx - 1 : idx + 1;
  if (idx < 0 || other < 0 || other >= list.length) return [];
  const hasTie = list.some((i, n) => n > 0 && i.position === list[n - 1].position);
  const pos = list.map((i, n) => (hasTie ? n : i.position));
  [pos[idx], pos[other]] = [pos[other], pos[idx]];
  return list
    .map((i, n) => ({ id: i.id, position: pos[n], old: i.position }))
    .filter((x) => x.position !== x.old)
    .map(({ id, position }) => ({ id, position }));
}
