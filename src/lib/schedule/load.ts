import 'server-only';
import type { createServerSupabase } from '@/lib/supabase/server';
import type { ScheduleTask } from './view';

type Supabase = Awaited<ReturnType<typeof createServerSupabase>>;

/** カレンダーに読むのは、今日から何日前までのやることか（一度に読める行数の上限に当たらないように） */
const PAST_DAYS = 120;

function daysAgo(today: string, days: number): string {
  const [y, m, d] = today.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - days)).toISOString().slice(0, 10);
}

/**
 * 予定の画面に出すもの。終了していない資格のうち、選んだもの（なければ試験日の近い順の最初）の
 * スケジュール・やること（カレンダー用に120日前から）・全体の数・単元があるかを読む。
 */
export async function loadScheduleData(
  supabase: Supabase,
  opts: { studentId: string; certId: string | null; today: string },
) {
  const { data: rows } = await supabase
    .from('certifications')
    .select('id, name, exam_date, ended_at, created_at')
    .is('ended_at', null)
    .eq('student_id', opts.studentId)
    .order('created_at');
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
    return { certs, selectedId, scheduleExamDate: null, hasUnits: false, tasks: [] as ScheduleTask[], totals: { done: 0, total: 0 } };
  }
  const [{ data: schedule }, { data: tasks }, { count }, { data: counts }] = await Promise.all([
    supabase.from('study_schedules').select('exam_date').eq('certification_id', selectedId).maybeSingle(),
    supabase
      .from('schedule_tasks')
      .select('id, certification_id, unit_id, due_on, kind, title, position, done_at')
      .eq('certification_id', selectedId)
      .gte('due_on', daysAgo(opts.today, PAST_DAYS))
      .order('due_on'),
    supabase.from('cert_units').select('id', { count: 'exact', head: true }).eq('certification_id', selectedId),
    // ゲージの数は、スケジュール全体をデータベースで数える
    supabase.rpc('schedule_counts', { p_student: opts.studentId, p_cert: selectedId }),
  ]);
  return {
    certs,
    selectedId,
    scheduleExamDate: schedule?.exam_date ?? null,
    hasUnits: (count ?? 0) > 0,
    tasks: (tasks ?? []) as ScheduleTask[],
    totals: { done: Number(counts?.[0]?.done ?? 0), total: Number(counts?.[0]?.total ?? 0) },
  };
}
