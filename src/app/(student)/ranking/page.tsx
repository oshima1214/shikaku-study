import { redirect } from 'next/navigation';
import { RankingView } from '@/components/ranking/RankingView';
import { Card } from '@/components/ui/Card';
import { LargeTitle } from '@/components/ui/LargeTitle';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { parseRanking } from '@/lib/views/ranking';

export default async function RankingPage() {
  const supabase = await createServerSupabase();
  const [profile, { data, error }] = await Promise.all([getCurrentProfile(), supabase.rpc('class_week_ranking')]);
  if (!profile) redirect('/login');
  const ranking = error ? null : parseRanking(data);
  return (
    <main className="flex flex-col gap-2">
      <LargeTitle title="みんなの記録" />
      {ranking ? (
        <RankingView ranking={ranking} shared={profile.share_study_time} />
      ) : (
        <div className="px-4">
          <Card>
            <p className="text-secondary">読み込めませんでした。しばらくしてから開き直してください</p>
          </Card>
        </div>
      )}
    </main>
  );
}
