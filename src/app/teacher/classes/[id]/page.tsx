import Link from 'next/link';
import { notFound } from 'next/navigation';
import { todayJST } from '@/lib/date';
import { formatMinutes } from '@/lib/progress';
import { createServerSupabase } from '@/lib/supabase/server';
import { buildStudentRows, needsAttention, type StudentRow } from '@/lib/views/teacher';
import { Avatar } from '@/components/teacher/Avatar';
import { Icon } from '@/components/ui/Icon';
import { LargeTitle } from '@/components/ui/LargeTitle';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { CloseClassButton, CodeCards, RemoveStudentButton } from './forms';

function lastLoggedText(r: StudentRow): string {
  if (r.daysSinceLast === null) return '記録なし';
  if (r.daysSinceLast === 0) return '今日';
  return `${r.daysSinceLast}日前`;
}

function LastLogged({ r }: { r: StudentRow }) {
  if (r.stale) {
    return (
      <span className="inline-flex items-center gap-1 font-semibold text-alert-text">
        <span className="size-2 rounded-full bg-alert" role="img" aria-label="7日以上記録なし" />
        {lastLoggedText(r)}
      </span>
    );
  }
  return <>{lastLoggedText(r)}</>;
}

export default async function ClassPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createServerSupabase();

  const { data: cls } = await supabase
    .from('classes')
    .select('id, name, closed_at, created_by, created_at')
    .eq('id', id)
    .maybeSingle();
  if (!cls) notFound();
  const closed = cls.closed_at !== null;

  const [codesRes, studentsRes] = await Promise.all([
    supabase.rpc('get_class_codes', { p_class: id }),
    supabase.rpc('get_class_students', { p_class: id }),
  ]);
  if (studentsRes.error && !codesRes.data) notFound();
  const codes = codesRes.data?.[0];
  const students = studentsRes.data ?? [];
  const studentIds = students.map((s) => s.id);

  const today = todayJST();
  // PostgREST は 1 回のクエリで最大 1000 行（range では超えられない）。
  // 記録は生徒ごとに取る。
  const [certsRes, itemsRes, logResults] =
    studentIds.length === 0
      ? [{ data: [] }, { data: [] }, []]
      : await Promise.all([
          supabase
            .from('certifications')
            .select('id, student_id, name, exam_date, ended_at, created_at')
            .in('student_id', studentIds),
          // 遅れ（昨日までのチェックしていないやること）は、行数の上限に当たらないようデータベースで数える
          supabase.rpc('class_overdue_counts', { p_class: id }),
          Promise.all(
            studentIds.map((sid) =>
              supabase
                .from('study_logs')
                .select('id, student_id, certification_id, studied_on, minutes, memo, score, max_score, created_at')
                .eq('student_id', sid)
                .order('studied_on', { ascending: false }),
            ),
          ),
        ]);
  const logs = logResults.flatMap((r) => r.data ?? []);

  const overdueByStudent = Object.fromEntries(
    ((itemsRes.data ?? []) as { student_id: string; overdue: number }[]).map((r) => [r.student_id, Number(r.overdue)]),
  );
  const rows = buildStudentRows(students, certsRes.data ?? [], logs, overdueByStudent, today);
  const attention = needsAttention(rows);

  return (
    <main className="flex flex-col gap-5">
      <Link href="/teacher" className="inline-flex min-h-11 items-center gap-1 px-5 text-base font-semibold">
        <Icon name="chevronRight" size={16} strokeWidth={2.5} className="rotate-180" />
        クラス
      </Link>
      <LargeTitle title={cls.name + (closed ? '（終了）' : '')} />

      {codes && <CodeCards studentCode={codes.student_code} teacherCode={codes.teacher_code} />}

      {rows.length === 0 ? (
        <p className="px-5 text-secondary">まだ生徒がいません。生徒コードを伝えてください</p>
      ) : (
        <>
        {!closed && attention.length > 0 && (
          <ListGroup title={`声をかけたい生徒（${attention.length}人）`} footer="7日以上記録がない、または予定の遅れがある生徒です。">
            {attention.map(({ row: r, reasons }) => (
              <ListRow key={r.id} href={`/teacher/students/${r.id}`} chevron>
                <span className="flex items-center gap-3">
                  <Avatar name={r.displayName} />
                  <span className="min-w-0 flex-1 truncate font-semibold">{r.displayName}</span>
                  <span className="flex shrink-0 flex-wrap justify-end gap-1">
                    {reasons.map((reason) => (
                      <span key={reason} className="rounded-full bg-alert-soft px-2 py-0.5 text-xs font-semibold text-alert-text">
                        {reason}
                      </span>
                    ))}
                  </span>
                </span>
              </ListRow>
            ))}
          </ListGroup>
        )}
        <ListGroup title={`生徒（${rows.length}人）`}>
          {rows.map((r) => (
            <ListRow key={r.id} className="flex-col items-stretch gap-1 py-2">
              <Link href={`/teacher/students/${r.id}`} className="flex min-h-11 items-center gap-3 text-ink">
                <Avatar name={r.displayName} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-semibold">{r.displayName}</span>
                  <span className="truncate text-xs text-secondary">{r.accountName}</span>
                  <span className="truncate text-xs text-secondary">{r.certNames.join('、') || '資格なし'}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-0.5 text-[13px]">
                  <span className="font-semibold whitespace-nowrap">
                    今週 {formatMinutes(r.weekMinutes)}・<span className="sr-only">最新の点数 </span>
                    {r.latestScore === null ? '－' : `${r.latestScore}%`}
                  </span>
                  <span className="text-secondary"><LastLogged r={r} /></span>
                  {r.overdueCount > 0 && (
                    <span className="rounded-full bg-alert-soft px-2 py-0.5 text-xs font-semibold text-alert-text">
                      遅れ {r.overdueCount}
                    </span>
                  )}
                </span>
              </Link>
              {!closed && (
                <div className="-mt-1 flex justify-end">
                  <RemoveStudentButton classId={id} studentId={r.id} name={r.displayName} />
                </div>
              )}
            </ListRow>
          ))}
        </ListGroup>
        </>
      )}

      {!closed && <CloseClassButton classId={id} />}
    </main>
  );
}
