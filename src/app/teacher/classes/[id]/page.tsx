import Link from 'next/link';
import { notFound } from 'next/navigation';
import { todayJST } from '@/lib/date';
import { formatMinutes } from '@/lib/progress';
import { createServerSupabase } from '@/lib/supabase/server';
import { buildStudentRows, type StudentRow } from '@/lib/views/teacher';
import { CloseClassButton, RemoveStudentButton } from './forms';

function lastLoggedText(r: StudentRow): string {
  if (r.daysSinceLast === null) return '記録なし';
  if (r.daysSinceLast === 0) return '今日';
  return `${r.daysSinceLast}日前`;
}

function LastLogged({ r }: { r: StudentRow }) {
  return (
    <span className={r.stale ? 'font-semibold text-red-600' : undefined}>
      {r.stale && <span aria-label="7日以上記録なし">⚠ </span>}
      {lastLoggedText(r)}
    </span>
  );
}

const scoreText = (r: StudentRow) => (r.latestScore === null ? '－' : `${r.latestScore}%`);
const overdueText = (r: StudentRow) => (r.overdueCount > 0 ? `${r.overdueCount}件` : 'なし');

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
  // 記録は生徒ごとに取り、予定は一覧に必要な「期限切れで未完了」だけを取る。
  const [certsRes, itemsRes, logResults] =
    studentIds.length === 0
      ? [{ data: [] }, { data: [] }, []]
      : await Promise.all([
          supabase
            .from('certifications')
            .select('id, student_id, name, exam_date, ended_at, created_at')
            .in('student_id', studentIds),
          supabase
            .from('plan_items')
            .select('id, student_id, certification_id, due_on, title, done_at, position, created_at')
            .in('student_id', studentIds)
            .is('done_at', null)
            .lt('due_on', today),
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

  const rows = buildStudentRows(
    students,
    certsRes.data ?? [],
    logs,
    itemsRes.data ?? [],
    today,
  );

  return (
    <main className="flex flex-col gap-4 px-4">
      <Link href="/teacher" className="text-sm text-blue-600 underline">← クラス一覧</Link>
      <h1 className="break-words text-xl font-bold">
        {cls.name}
        {closed && <span className="ml-2 text-sm font-normal text-gray-500">（終了）</span>}
      </h1>

      {codes && (
        <section className="grid gap-2 rounded border border-gray-200 p-3 text-sm sm:grid-cols-2">
          <p>
            生徒コード: <code className="select-all font-mono text-base font-bold">{codes.student_code}</code>
          </p>
          <p>
            先生用コード: <code className="select-all font-mono text-base font-bold">{codes.teacher_code}</code>
          </p>
        </section>
      )}

      <h2 className="font-semibold">生徒（{rows.length}人）</h2>
      {rows.length === 0 ? (
        <p className="text-gray-600">まだ生徒がいません。生徒コードを伝えてください</p>
      ) : (
        <>
          <table className="hidden w-full text-left text-sm sm:table">
            <thead>
              <tr className="border-b border-gray-300 text-gray-600">
                <th className="py-2 pr-2 font-semibold">名前</th>
                <th className="py-2 pr-2 font-semibold">資格</th>
                <th className="py-2 pr-2 font-semibold">今週</th>
                <th className="py-2 pr-2 font-semibold">最新点数</th>
                <th className="py-2 pr-2 font-semibold">最後の記録</th>
                <th className="py-2 pr-2 font-semibold">遅れ</th>
                {!closed && <th className="py-2" />}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-gray-200 align-top">
                  <td className="py-2 pr-2">
                    <Link href={`/teacher/students/${r.id}`} className="font-semibold text-blue-600 underline">
                      {r.displayName}
                    </Link>
                    <div className="text-xs text-gray-500">{r.accountName}</div>
                  </td>
                  <td className="py-2 pr-2 break-words">{r.certNames.join('、') || '－'}</td>
                  <td className="py-2 pr-2">{formatMinutes(r.weekMinutes)}</td>
                  <td className="py-2 pr-2">{scoreText(r)}</td>
                  <td className="py-2 pr-2"><LastLogged r={r} /></td>
                  <td className="py-2 pr-2">{overdueText(r)}</td>
                  {!closed && (
                    <td className="py-2">
                      <RemoveStudentButton classId={id} studentId={r.id} name={r.displayName} />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="flex flex-col gap-3 sm:hidden">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-col gap-1 rounded border border-gray-200 p-3 text-sm">
                <Link href={`/teacher/students/${r.id}`} className="break-words font-semibold text-blue-600 underline">
                  {r.displayName}
                </Link>
                <span className="break-all text-xs text-gray-500">{r.accountName}</span>
                <p className="break-words">資格: {r.certNames.join('、') || '－'}</p>
                <p>今週: {formatMinutes(r.weekMinutes)}</p>
                <p>最新点数: {scoreText(r)}</p>
                <p>最後の記録: <LastLogged r={r} /></p>
                <p>遅れ: {overdueText(r)}</p>
                {!closed && (
                  <div className="pt-1">
                    <RemoveStudentButton classId={id} studentId={r.id} name={r.displayName} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {!closed && (
        <div className="pt-4">
          <CloseClassButton classId={id} />
        </div>
      )}
    </main>
  );
}
