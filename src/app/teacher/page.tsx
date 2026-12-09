import { LargeTitle } from '@/components/ui/LargeTitle';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { TeacherActions } from './forms';

export default async function TeacherHomePage() {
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

  // 生徒の人数（RPC は自分のクラスの分だけ返す）
  const counts = new Map<string, number>();
  await Promise.all(
    all.map(async (c) => {
      const { data } = await supabase.rpc('get_class_students', { p_class: c.id });
      counts.set(c.id, (data ?? []).length);
    }),
  );

  const row = (c: { id: string; name: string }) => (
    <ListRow key={c.id} href={`/teacher/classes/${c.id}`} chevron>
      <span className="flex items-center justify-between gap-3">
        <span className="truncate font-semibold">{c.name}</span>
        <span className="shrink-0 text-[13px] text-secondary">{counts.get(c.id) ?? 0}人</span>
      </span>
    </ListRow>
  );

  return (
    <main className="flex flex-col gap-5">
      <LargeTitle title="クラス" />
      {open.length === 0 ? (
        <p className="px-5 text-secondary">クラスはまだありません。作るか、先生用コードで入ってください</p>
      ) : (
        <ListGroup>{open.map(row)}</ListGroup>
      )}
      <TeacherActions />
      {closed.length > 0 && <ListGroup title="終了したクラス">{closed.map(row)}</ListGroup>}
    </main>
  );
}
