import { redirect } from 'next/navigation';
import { ProgressView } from '@/components/ProgressView';
import { InstallBanner } from '@/components/pwa/InstallBanner';
import { LargeTitle } from '@/components/ui/LargeTitle';
import { todayJST, weekStartJST } from '@/lib/date';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { buildProgressView } from '@/lib/views/student';

export default async function ProgressPage() {
  const supabase = await createServerSupabase();
  // 互いに関係のない問い合わせなので、同時に投げて待ち時間を1回分にする
  const today = todayJST();
  const [profile, { data: certs }, { data: logs }, { data: units }] = await Promise.all([
    getCurrentProfile(),
    supabase
      .from('certifications')
      .select('id, student_id, name, exam_date, ended_at, created_at')
      .order('created_at'),
    supabase
      .from('study_logs')
      .select('id, student_id, certification_id, studied_on, minutes, memo, score, max_score, created_at')
      // PostgREST の行数上限（1000件）に当たっても、新しい記録が残るように新しい順にする
      .order('studied_on', { ascending: false }),
    supabase
      .from('cert_units')
      .select('id, student_id, certification_id, section, title, status, position, created_at, updated_at')
      .order('position'),
  ]);
  if (!profile) redirect('/login');
  // 今週の予定（輪）は今週（月曜〜今日）のやることを、行数の上限に当たらないようデータベースで数える
  const { data: counts } = await supabase.rpc('schedule_counts', { p_student: profile.id, p_until: today, p_from: weekStartJST(today) });
  const c = counts?.[0];
  const model = {
    ...buildProgressView(certs ?? [], logs ?? [], [], units ?? [], today),
    planDone: Number(c?.done ?? 0),
    planTotal: Number(c?.total ?? 0),
  };
  return (
    <main className="flex flex-col gap-2">
      <LargeTitle title="進捗" />
      <InstallBanner />
      <ProgressView
        model={model}
        readOnly={false}
        goalMinutes={profile.weekly_goal_minutes}
        unitsHrefBase="/progress/units"
      />
    </main>
  );
}
