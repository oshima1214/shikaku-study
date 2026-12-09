import { redirect } from 'next/navigation';
import { AiChat } from '@/components/chat/AiChat';
import { ChatTabs } from '@/components/chat/ChatTabs';
import type { AiMessageRow } from '@/lib/ai/types';
import { dailyLimit } from '@/lib/ai/validation';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';

const MSG_LIMIT = 200;
const CONV_LIMIT = 100;

export default async function AiChatPage({ searchParams }: { searchParams: Promise<{ c?: string | string[] }> }) {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login');
  if (profile.role !== 'student') redirect('/chat');
  const supabase = await createServerSupabase();
  const params = await searchParams;
  const c = typeof params.c === 'string' ? params.c : undefined;

  const [{ data: convs }, { data: remaining }] = await Promise.all([
    supabase.from('ai_conversations').select('id, title, updated_at').order('updated_at', { ascending: false }).limit(CONV_LIMIT),
    supabase.rpc('ai_quota_remaining', { p_limit: dailyLimit(process.env.AI_DAILY_LIMIT) }),
  ]);

  let conversationId: string | null = null;
  let messages: Pick<AiMessageRow, 'id' | 'role' | 'content' | 'created_at'>[] = [];
  if (c) {
    // 本人の会話だけが見える（RLS）。見つからなければ新しい会話の状態
    const { data: msgs, error } = await supabase
      .from('ai_messages')
      .select('id, conversation_id, role, content, created_at')
      .eq('conversation_id', c)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(MSG_LIMIT);
    if (!error && msgs && msgs.length > 0) {
      conversationId = c;
      messages = [...msgs].reverse();
    } else if (!error) {
      const { data: conv } = await supabase.from('ai_conversations').select('id').eq('id', c).maybeSingle();
      if (conv) conversationId = c;
    }
  }

  return (
    <AiChat
      tabs={<ChatTabs active="ai" />}
      conversationId={conversationId}
      initialMessages={messages}
      conversations={convs ?? []}
      initialRemaining={typeof remaining === 'number' ? remaining : null}
      hasMoreConversations={(convs ?? []).length >= CONV_LIMIT}
    />
  );
}
