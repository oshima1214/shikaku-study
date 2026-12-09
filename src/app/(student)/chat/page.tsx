import { redirect } from 'next/navigation';
import { ChatRoom } from '@/components/chat/ChatRoom';
import { ChatTabs } from '@/components/chat/ChatTabs';
import { LargeTitle } from '@/components/ui/LargeTitle';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { loadMemberCounts, loadRecentMessages } from '@/lib/chat/load';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';

export default async function ChatPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login');
  const isStudent = profile.role === 'student';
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
      <main className="flex flex-col gap-3">
        {isStudent && <ChatTabs active="class" />}
        <LargeTitle title="チャット" />
        <ListGroup footer="クラスに入るとチャットが使えます">
          <ListRow href="/settings" chevron>
            設定でクラスに入る
          </ListRow>
        </ListGroup>
      </main>
    );
  }

  const [rows, counts] = await Promise.all([
    loadRecentMessages(supabase, cls.id),
    loadMemberCounts(supabase, cls.id),
  ]);
  return (
    <ChatRoom
      classId={cls.id}
      className={cls.name}
      meId={profile.id}
      closed={cls.closed_at !== null}
      teacherCount={counts.teachers}
      studentCount={counts.students}
      initialRows={rows}
      tabs={isStudent ? <ChatTabs active="class" /> : undefined}
    />
  );
}
