import Link from 'next/link';
import { RankingView } from '@/components/ranking/RankingView';
import { Card } from '@/components/ui/Card';
import { LargeTitle } from '@/components/ui/LargeTitle';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { parseRanking } from '@/lib/views/ranking';

// 先生のみんなの記録。担当のクラスの、公開している生徒だけのランキング（生徒と同じ見た目）
export default async function TeacherRankingPage({ searchParams }: { searchParams: Promise<{ class?: string }> }) {
  const { class: classParam } = await searchParams;
  const supabase = await createServerSupabase();
  const me = await getCurrentProfile();
  const { data: links } = me ? await supabase.from('class_teachers').select('class_id').eq('teacher_id', me.id) : { data: [] };
  const ids = (links ?? []).map((l) => l.class_id);
  const { data: rows } =
    ids.length === 0
      ? { data: [] }
      : await supabase.from('classes').select('id, name, closed_at, created_at').in('id', ids).order('created_at');
  // 終了していないクラスを先に
  const classes = (rows ?? []).slice().sort((a, b) => Number(a.closed_at !== null) - Number(b.closed_at !== null));
  const selected = classes.find((c) => c.id === classParam) ?? classes[0] ?? null;
  const { data, error } = selected ? await supabase.rpc('class_week_ranking_for', { p_class: selected.id }) : { data: null, error: null };
  const ranking = selected && !error ? parseRanking(data) : null;

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-2">
      <LargeTitle title="みんなの記録" />
      {classes.length > 1 && (
        <nav aria-label="クラスを選ぶ" className="flex gap-2 overflow-x-auto px-4 pb-2">
          {classes.map((c) => (
            <Link
              key={c.id}
              href={`/teacher/ranking?class=${c.id}`}
              aria-current={c.id === selected?.id ? 'page' : undefined}
              className={`press flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold ${
                c.id === selected?.id ? 'bg-accent text-white' : 'bg-card text-ink'
              }`}
            >
              {c.name}
              {c.closed_at !== null && '（終了）'}
            </Link>
          ))}
        </nav>
      )}
      {!selected ? (
        <div className="px-4">
          <Card>
            <p className="text-secondary">クラスを作ると、生徒が公開した勉強時間のランキングが見られます</p>
          </Card>
        </div>
      ) : ranking ? (
        <>
          <p className="px-5 pb-1 text-xs text-secondary">
            {selected.name}の、勉強時間を公開している生徒だけが出ます。公開していない生徒は人数だけです。
          </p>
          <RankingView ranking={ranking} shared viewer="teacher" />
        </>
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
