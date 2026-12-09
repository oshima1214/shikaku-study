import { LargeTitle } from '@/components/ui/LargeTitle';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';

export default async function TeacherChatListPage() {
  const supabase = await createServerSupabase();
  const me = await getCurrentProfile();
  const { data: links } = await supabase
    .from('class_teachers')
    .select('class_id')
    .eq('teacher_id', me?.id ?? '');
  const ids = (links ?? []).map((l) => l.class_id);
  const { data: classes } =
    ids.length === 0
      ? { data: [] }
      : await supabase
          .from('classes')
          .select('id, name, closed_at, created_by, created_at')
          .in('id', ids)
          .order('created_at');
  const all = classes ?? [];
  const open = all.filter((c) => c.closed_at === null);
  const closed = all.filter((c) => c.closed_at !== null);

  // クラスごとの未読の数は取れる仕組みがない（全体の数だけ）ので出さない
  const row = (c: { id: string; name: string }) => (
    <ListRow key={c.id} href={`/teacher/chat/${c.id}`} chevron>
      <span className="block truncate font-semibold">{c.name}</span>
    </ListRow>
  );

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-5">
      <LargeTitle title="チャット" />
      {all.length === 0 && <p className="px-5 text-sm text-secondary">担当のクラスがありません</p>}
      {open.length > 0 && <ListGroup>{open.map(row)}</ListGroup>}
      {closed.length > 0 && <ListGroup title="終了したクラス">{closed.map(row)}</ListGroup>}
    </main>
  );
}
