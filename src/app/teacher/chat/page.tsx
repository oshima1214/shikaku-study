import Link from 'next/link';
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

  const item = (c: { id: string; name: string }, ended: boolean) => (
    <li key={c.id}>
      <Link
        href={`/teacher/chat/${c.id}`}
        className="block rounded border border-gray-200 px-4 py-3 font-semibold"
      >
        {c.name}
        {ended && <span className="ml-2 text-sm font-normal text-gray-500">終了</span>}
      </Link>
    </li>
  );

  return (
    <main className="flex flex-col gap-4 px-4">
      <h1 className="text-xl font-bold">チャット</h1>
      {all.length === 0 && <p className="text-sm text-gray-600">担当のクラスがありません</p>}
      <ul className="flex flex-col gap-2">
        {open.map((c) => item(c, false))}
        {closed.map((c) => item(c, true))}
      </ul>
    </main>
  );
}
