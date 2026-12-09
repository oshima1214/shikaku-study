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

export type ScheduleViewModel = {
  empty: boolean;
  certs: {
    id: string;
    name: string;
    examDate: string | null;
    daysUntilExam: number | null;
    items: { id: string; due_on: string; title: string; done: boolean; overdue: boolean }[];
    overdueCount: number;
  }[];
};

export function buildScheduleView(
  certs: Certification[],
  items: PlanItem[],
  today: string,
): ScheduleViewModel {
  const active = certs.filter((c) => c.ended_at === null);
  const sorted = active.slice().sort((a, b) => {
    if (a.exam_date === b.exam_date) return 0;
    if (a.exam_date === null) return 1;
    if (b.exam_date === null) return -1;
    return a.exam_date < b.exam_date ? -1 : 1;
  });
  return {
    empty: active.length === 0,
    certs: sorted.map((c) => {
      const own = items
        .filter((i) => i.certification_id === c.id)
        .sort((a, b) =>
          a.position !== b.position
            ? a.position - b.position
            : a.due_on === b.due_on ? 0 : a.due_on < b.due_on ? -1 : 1,
        )
        .map((i) => ({
          id: i.id,
          due_on: i.due_on,
          title: i.title,
          done: i.done_at !== null,
          overdue: isOverdue(i, today),
        }));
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
