import { redirect } from 'next/navigation';
import { ScheduleView } from '@/components/ScheduleView';
import { todayJST } from '@/lib/date';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { buildScheduleView } from '@/lib/views/student';

export default async function SchedulePage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login');
  const supabase = await createServerSupabase();
  const { data: certs } = await supabase
    .from('certifications')
    .select('id, student_id, name, exam_date, ended_at, created_at')
    .order('created_at');
  const { data: items } = await supabase
    .from('plan_items')
    .select('id, student_id, certification_id, due_on, title, done_at, position, created_at');
  const model = buildScheduleView(certs ?? [], items ?? [], todayJST());
  return (
    <main className="flex flex-col gap-4">
      <h1 className="px-4 text-xl font-bold">予定</h1>
      <ScheduleView model={model} readOnly={false} />
    </main>
  );
}
