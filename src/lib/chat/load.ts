import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/types';
import type { ChatMessageRow } from './view';

export const CHAT_PAGE_SIZE = 200;

export const CHAT_COLUMNS =
  'id, class_id, sender_id, sender_name, sender_is_teacher, body, attachment_path, attachment_name, attachment_size, attachment_type, attachment_deleted_at, created_at';

/** 最新 200 件を新しい順に取り、古い順に並べ直す。 */
export async function loadRecentMessages(
  supabase: SupabaseClient<Database>,
  classId: string,
): Promise<ChatMessageRow[]> {
  const { data } = await supabase
    .from('chat_messages')
    .select(CHAT_COLUMNS)
    .eq('class_id', classId)
    .order('created_at', { ascending: false })
    .limit(CHAT_PAGE_SIZE);
  return (data ?? []).reverse();
}

/** クラスの先生と生徒の人数（ヘッダー用）。 */
export async function loadMemberCounts(
  supabase: SupabaseClient<Database>,
  classId: string,
): Promise<{ teachers: number; students: number }> {
  const [t, s] = await Promise.all([
    supabase.from('class_teachers').select('teacher_id', { count: 'exact', head: true }).eq('class_id', classId),
    supabase.from('class_members').select('student_id', { count: 'exact', head: true }).eq('class_id', classId),
  ]);
  return { teachers: t.count ?? 0, students: s.count ?? 0 };
}
