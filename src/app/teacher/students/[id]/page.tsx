import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Avatar } from '@/components/teacher/Avatar';
import { Icon } from '@/components/ui/Icon';
import { ProgressView } from '@/components/ProgressView';
import { AiScheduleView } from '@/components/schedule/AiScheduleView';
import { todayJST, weekStartJST } from '@/lib/date';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { loadScheduleData } from '@/lib/schedule/load';
import { buildProgressView } from '@/lib/views/student';
import type { ClassStudent } from '@/lib/views/teacher';

export default async function StudentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ cert?: string }>;
}) {
  const { id } = await params;
  const { cert: certParam } = await searchParams;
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
  // 戻る先: この生徒がいるクラス
  const classId = (links ?? []).find((_, i) => (lists[i].data ?? []).some((s) => s.id === id))?.class_id;

  // 1 クエリあたり最大 1000 行（PostgREST の上限）。1 人分なので足りる想定。
  const today = todayJST();
  const [certsRes, logsRes, countsRes, unitsRes, goalRes, clsRes] = await Promise.all([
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
    // 今週の予定（輪）は今週（月曜〜今日）のやることを、データベースで数える
    supabase.rpc('schedule_counts', { p_student: id, p_until: today, p_from: weekStartJST(today) }),
    supabase
      .from('cert_units')
      .select('id, student_id, certification_id, section, title, status, position, created_at, updated_at')
      .eq('student_id', id)
      .order('position'),
    supabase.rpc('get_student_goal', { p_student: id }),
    classId
      ? supabase.from('classes').select('id, name').eq('id', classId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const cls = clsRes.data;
  const scheduleData = await loadScheduleData(supabase, { studentId: id, certId: certParam ?? null, today });
  const certs = certsRes.data ?? [];
  // 目標は本人と担当の先生だけが読める（get_student_goal）。読めなかったときは
  // 画面を止めずに、はじめの値 300分 を表示用にだけ使う（ほかの情報は出さない）
  const goalMinutes = goalRes.error || goalRes.data == null ? 300 : goalRes.data;

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <Link
        href={cls ? `/teacher/classes/${cls.id}` : '/teacher'}
        className="inline-flex min-h-11 min-w-0 items-center gap-1 px-5 text-base font-semibold"
      >
        <Icon name="chevronRight" size={16} strokeWidth={2.5} className="shrink-0 rotate-180" />
        <span className="truncate">{cls?.name ?? 'クラス'}</span>
      </Link>
      <div className="flex items-center gap-4 px-5">
        <Avatar name={student.display_name} size={64} />
        <div className="min-w-0">
          <h1 className="truncate text-[28px] leading-tight font-extrabold">{student.display_name}</h1>
          <p className="truncate text-[13px] text-secondary">{student.account_name}</p>
        </div>
      </div>
      <section aria-labelledby="sec-progress" className="flex flex-col gap-2">
        <h2 id="sec-progress" className="px-5 text-[13px] font-semibold text-secondary">進捗</h2>
        <ProgressView
          model={{
            ...buildProgressView(certs, logsRes.data ?? [], [], unitsRes.data ?? [], today),
            planDone: Number(countsRes.data?.[0]?.done ?? 0),
            planTotal: Number(countsRes.data?.[0]?.total ?? 0),
          }}
          readOnly
          goalMinutes={goalMinutes}
          unitsHrefBase={`/teacher/students/${id}/units`}
        />
      </section>
      <section aria-labelledby="sec-schedule" className="flex flex-col gap-2">
        <h2 id="sec-schedule" className="px-5 text-[13px] font-semibold text-secondary">予定</h2>
        <AiScheduleView
          {...scheduleData}
          hrefBase={`/teacher/students/${id}`}
          unitsHref={null}
          today={today}
          remaining={null}
          readOnly
        />
      </section>
    </main>
  );
}
