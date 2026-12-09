import { redirect } from 'next/navigation';
import { todayJST } from '@/lib/date';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { DeleteLogForm, StudyLogForm, type LogFormInitial } from './forms';

export default async function NewLogPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login');
  const { id } = await searchParams;
  const supabase = await createServerSupabase();

  let initial: LogFormInitial = {
    id: '',
    certification_id: '',
    studied_on: todayJST(),
    minutes: null,
    memo: '',
    score: null,
    max_score: null,
  };
  if (id) {
    const { data: log } = await supabase
      .from('study_logs')
      .select('id, certification_id, studied_on, minutes, memo, score, max_score')
      .eq('id', id)
      .maybeSingle();
    if (!log) redirect('/progress');
    initial = { ...log, memo: log.memo ?? '' };
  }

  const { data: certs } = await supabase
    .from('certifications')
    .select('id, name, ended_at')
    .order('created_at');
  // 終了していない資格だけ。編集中の記録の資格が終了済みなら、それも選べるようにする
  const options = (certs ?? [])
    .filter((c) => c.ended_at === null || c.id === initial.certification_id)
    .map((c) => ({ id: c.id, name: c.name }));

  return (
    <main className="flex flex-col gap-4 px-4 pb-8">
      <h1 className="text-xl font-bold">{id ? '記録を直す' : '勉強を記録する'}</h1>
      {options.length === 0 ? (
        <p>先に設定で資格を登録してください。</p>
      ) : (
        <StudyLogForm certs={options} initial={initial} />
      )}
      {id && <DeleteLogForm id={id} />}
    </main>
  );
}
