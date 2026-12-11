import { redirect } from 'next/navigation';
import { AiScheduleView } from '@/components/schedule/AiScheduleView';
import { LargeTitle } from '@/components/ui/LargeTitle';
import { dailyLimit } from '@/lib/ai/validation';
import { todayJST } from '@/lib/date';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { loadScheduleData } from '@/lib/schedule/load';

export default async function SchedulePage({ searchParams }: { searchParams: Promise<{ cert?: string }> }) {
  const { cert } = await searchParams;
  const supabase = await createServerSupabase();
  const today = todayJST();
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login');
  const [data, { data: remaining }] = await Promise.all([
    loadScheduleData(supabase, { studentId: profile.id, certId: cert ?? null, today }),
    supabase.rpc('ai_quota_remaining', { p_limit: dailyLimit(process.env.AI_DAILY_LIMIT) }),
  ]);
  return (
    <main className="flex flex-col gap-2">
      <LargeTitle title="予定" />
      <AiScheduleView
        {...data}
        hrefBase="/schedule"
        unitsHref={data.selectedId ? `/progress/units/${data.selectedId}` : null}
        today={today}
        remaining={typeof remaining === 'number' ? remaining : null}
        readOnly={false}
      />
    </main>
  );
}
