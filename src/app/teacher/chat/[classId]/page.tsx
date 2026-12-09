import { notFound, redirect } from 'next/navigation';
import { ChatRoom } from '@/components/chat/ChatRoom';
import { loadMemberCounts, loadRecentMessages } from '@/lib/chat/load';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';

export default async function TeacherChatPage({ params }: { params: Promise<{ classId: string }> }) {
  const { classId } = await params;
  const me = await getCurrentProfile();
  if (!me) redirect('/login');
  const supabase = await createServerSupabase();

  const { data: link } = await supabase
    .from('class_teachers')
    .select('class_id')
    .eq('class_id', classId)
    .eq('teacher_id', me.id)
    .maybeSingle();
  if (!link) notFound();
  const { data: cls } = await supabase
    .from('classes')
    .select('id, name, closed_at, created_by, created_at')
    .eq('id', classId)
    .maybeSingle();
  if (!cls) notFound();

  const [rows, counts] = await Promise.all([
    loadRecentMessages(supabase, cls.id),
    loadMemberCounts(supabase, cls.id),
  ]);
  return (
    <div className="mx-auto max-w-xl">
      <ChatRoom
        classId={cls.id}
        className={cls.name}
        meId={me.id}
        closed={cls.closed_at !== null}
        teacherCount={counts.teachers}
        studentCount={counts.students}
        initialRows={rows}
      />
    </div>
  );
}
