import { redirect } from 'next/navigation';
import { ProgressView } from '@/components/ProgressView';
import { InstallBanner } from '@/components/pwa/InstallBanner';
import { LargeTitle } from '@/components/ui/LargeTitle';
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
  const { data: items } = await supabase
    .from('plan_items')
    .select('id, student_id, certification_id, due_on, title, done_at, position, created_at');
  const model = buildProgressView(certs ?? [], logs ?? [], items ?? [], todayJST());
  return (
    <main className="flex flex-col gap-2">
      <LargeTitle title="進捗" />
      <InstallBanner />
      <ProgressView model={model} readOnly={false} goalMinutes={profile.weekly_goal_minutes} />
    </main>
  );
}
