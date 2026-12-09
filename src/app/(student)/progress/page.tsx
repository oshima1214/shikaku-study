import { redirect } from 'next/navigation';
import { ProgressView } from '@/components/ProgressView';
import { todayJST } from '@/lib/date';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { buildProgressView } from '@/lib/views/student';

export default async function ProgressPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login');
  const supabase = await createServerSupabase();
  const { data: certs } = await supabase
    .from('certifications')
    .select('id, student_id, name, exam_date, ended_at, created_at')
    .order('created_at');
  const { data: logs } = await supabase
    .from('study_logs')
    .select('id, student_id, certification_id, studied_on, minutes, memo, score, max_score, created_at')
    // PostgREST の行数上限（1000件）に当たっても、新しい記録が残るように新しい順にする
    .order('studied_on', { ascending: false });
  const model = buildProgressView(certs ?? [], logs ?? [], todayJST());
  return (
    <main className="flex flex-col gap-4">
      <h1 className="px-4 text-xl font-bold">進捗</h1>
      <ProgressView model={model} readOnly={false} />
    </main>
  );
}
