import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ProgressView } from '@/components/ProgressView';
import { ScheduleView } from '@/components/ScheduleView';
import { todayJST } from '@/lib/date';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { buildProgressView, buildScheduleView } from '@/lib/views/student';
import type { ClassStudent } from '@/lib/views/teacher';

export default async function StudentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createServerSupabase();

  // 自分のクラスの生徒かどうか確かめる（RPC は自分のクラスの分しか返さない）
  const me = await getCurrentProfile();
  const { data: links } = await supabase
    .from('class_teachers')
    .select('class_id')
    .eq('teacher_id', me?.id ?? '');
  const lists = await Promise.all(
    (links ?? []).map((l) => supabase.rpc('get_class_students', { p_class: l.class_id })),
  );
  const student: ClassStudent | undefined = lists
    .flatMap((r) => r.data ?? [])
    .find((s) => s.id === id);
  if (!student) notFound();

  // 1 クエリあたり最大 1000 行（PostgREST の上限）。1 人分なので足りる想定。
  const [certsRes, logsRes, itemsRes, goalRes] = await Promise.all([
    supabase
      .from('certifications')
      .select('id, student_id, name, exam_date, ended_at, created_at')
      .eq('student_id', id)
      .order('created_at'),
    supabase
      .from('study_logs')
      .select('id, student_id, certification_id, studied_on, minutes, memo, score, max_score, created_at')
      .eq('student_id', id)
      .order('studied_on', { ascending: false }),
    supabase
      .from('plan_items')
      .select('id, student_id, certification_id, due_on, title, done_at, position, created_at')
      .eq('student_id', id)
      .order('due_on', { ascending: false }),
    supabase.from('profiles').select('weekly_goal_minutes').eq('id', id).maybeSingle(),
  ]);
  const today = todayJST();
  const certs = certsRes.data ?? [];

  return (
    <main className="flex flex-col gap-4">
      <div className="flex flex-col gap-1 px-4">
        <Link href="/teacher" className="text-sm text-blue-600 underline">← クラス一覧</Link>
        <h1 className="break-words text-xl font-bold">{student.display_name}</h1>
        <p className="break-all text-sm text-gray-500">{student.account_name}</p>
      </div>
      <h2 className="px-4 font-semibold">進捗</h2>
      <ProgressView
        model={buildProgressView(certs, logsRes.data ?? [], itemsRes.data ?? [], today)}
        readOnly
        goalMinutes={goalRes.data?.weekly_goal_minutes ?? 300}
      />
      <h2 className="px-4 font-semibold">予定</h2>
      <ScheduleView model={buildScheduleView(certs, itemsRes.data ?? [], today)} readOnly today={today} />
    </main>
  );
}
