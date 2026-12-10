import { redirect } from 'next/navigation';
import { LargeTitle } from '@/components/ui/LargeTitle';
import { ScheduleView } from '@/components/ScheduleView';
import { todayJST } from '@/lib/date';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { buildScheduleView } from '@/lib/views/student';

export default async function SchedulePage() {
  const supabase = await createServerSupabase();
  // 互いに関係のない問い合わせなので、同時に投げて待ち時間を1回分にする
  const [profile, { data: certs }, { data: items }] = await Promise.all([
    getCurrentProfile(),
    supabase
      .from('certifications')
      .select('id, student_id, name, exam_date, ended_at, created_at')
      .order('created_at'),
    supabase
      .from('plan_items')
      .select('id, student_id, certification_id, due_on, title, done_at, position, created_at'),
  ]);
  if (!profile) redirect('/login');
  const today = todayJST();
  const model = buildScheduleView(certs ?? [], items ?? [], today);
  const upcoming = model.certs
    .map((c) => c.daysUntilExam)
    .filter((d): d is number => d !== null && d >= 0);
  const nearest = upcoming.length > 0 ? Math.min(...upcoming) : null;
  return (
    <main className="flex flex-col gap-4">
      <LargeTitle title="予定" eyebrow={nearest === null ? undefined : nearest === 0 ? '試験は今日' : `試験まで ${nearest}日`} />
      <ScheduleView model={model} readOnly={false} today={today} />
    </main>
  );
}
