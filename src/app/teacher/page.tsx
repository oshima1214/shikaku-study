import Link from 'next/link';
import { createServerSupabase } from '@/lib/supabase/server';
import { CreateClassForm, JoinAsTeacherForm } from './forms';

export default async function TeacherHomePage() {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  const { data: links } = await supabase
    .from('class_teachers')
    .select('class_id')
    .eq('teacher_id', auth.user?.id ?? '');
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
        href={`/teacher/classes/${c.id}`}
        className="block rounded border border-gray-200 px-4 py-3 font-semibold"
      >
        <span className="break-words">{c.name}</span>
        {ended && <span className="ml-2 text-xs font-normal text-gray-500">（終了）</span>}
      </Link>
    </li>
  );

  return (
    <main className="flex flex-col gap-4 px-4">
      <h1 className="text-xl font-bold">クラス</h1>
      {open.length === 0 ? (
        <p className="text-gray-600">クラスはまだありません。作るか、先生用コードで入ってください</p>
      ) : (
        <ul className="flex flex-col gap-2">{open.map((c) => item(c, false))}</ul>
      )}
      <CreateClassForm />
      <JoinAsTeacherForm />
      {closed.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-gray-600">終了</h2>
          <ul className="flex flex-col gap-2">{closed.map((c) => item(c, true))}</ul>
        </section>
      )}
    </main>
  );
}
