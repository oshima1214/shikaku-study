import 'server-only';
import type { createServerSupabase } from '@/lib/supabase/server';
import type { ScheduleTask } from './view';

type Supabase = Awaited<ReturnType<typeof createServerSupabase>>;

/**
 * 予定の画面に出すもの。終了していない資格のうち、選んだもの（なければ試験日の近い順の最初）の
 * スケジュール・やること・単元があるかを読む。studentId が null なら本人（RLS で本人の分だけ読める）。
 */
export async function loadScheduleData(
  supabase: Supabase,
  opts: { studentId: string | null; certId: string | null; today: string },
) {
  let q = supabase.from('certifications').select('id, name, exam_date, ended_at, created_at').is('ended_at', null);
  if (opts.studentId) q = q.eq('student_id', opts.studentId);
  const { data: rows } = await q.order('created_at');
  const certs = (rows ?? [])
    .slice()
    .sort((a, b) => {
      // 試験日の近い順（過ぎたもの・ないものは後ろ）
      const key = (d: string | null) => (d === null || d < opts.today ? '9999-99-99' : d);
      return key(a.exam_date) < key(b.exam_date) ? -1 : key(a.exam_date) > key(b.exam_date) ? 1 : 0;
    })
    .map((c) => ({ id: c.id, name: c.name, examDate: c.exam_date }));
  const selectedId = certs.find((c) => c.id === opts.certId)?.id ?? certs[0]?.id ?? null;
  if (!selectedId) {
    return { certs, selectedId, scheduleExamDate: null, hasUnits: false, tasks: [] as ScheduleTask[] };
  }
  const [{ data: schedule }, { data: tasks }, { count }] = await Promise.all([
    supabase.from('study_schedules').select('exam_date').eq('certification_id', selectedId).maybeSingle(),
    supabase
      .from('schedule_tasks')
      .select('id, certification_id, unit_id, due_on, kind, title, position, done_at')
      .eq('certification_id', selectedId)
      .order('due_on'),
    supabase.from('cert_units').select('id', { count: 'exact', head: true }).eq('certification_id', selectedId),
  ]);
  return {
    certs,
    selectedId,
    scheduleExamDate: schedule?.exam_date ?? null,
    hasUnits: (count ?? 0) > 0,
    tasks: (tasks ?? []) as ScheduleTask[],
  };
}
