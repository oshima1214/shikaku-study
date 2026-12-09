import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ChatRoom } from '@/components/chat/ChatRoom';
import { loadRecentMessages } from '@/lib/chat/load';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';

export default async function ChatPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login');
  const supabase = await createServerSupabase();

  const { data: membership } = await supabase
    .from('class_members')
    .select('class_id')
    .eq('student_id', profile.id)
    .maybeSingle();
  const { data: cls } = membership
    ? await supabase
        .from('classes')
        .select('id, name, closed_at, created_by, created_at')
        .eq('id', membership.class_id)
        .maybeSingle()
    : { data: null };

  if (!cls) {
    return (
      <main className="flex flex-col gap-3 px-4">
        <h1 className="text-xl font-bold">チャット</h1>
        <p className="text-sm text-gray-700">クラスに入るとチャットが使えます</p>
        <Link href="/settings" className="text-sm text-blue-600 underline">
          設定でクラスに入る
        </Link>
      </main>
    );
  }

  const rows = await loadRecentMessages(supabase, cls.id);
  return (
    <ChatRoom
      classId={cls.id}
      className={cls.name}
      meId={profile.id}
      closed={cls.closed_at !== null}
      initialRows={rows}
    />
  );
}
