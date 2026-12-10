'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { SYSTEM_PROMPT } from '@/lib/ai/prompt';
import { trimHistory } from '@/lib/ai/history';
import { AiError } from '@/lib/ai/provider';
import { getAiProvider } from '@/lib/ai/index.server';
import type { AiMessageRow } from '@/lib/ai/types';
import { dailyLimit, titleFrom, validateQuestion } from '@/lib/ai/validation';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';

export type AiSendResult =
  | { ok: true; conversationId: string; userMessage: AiMessageRow; reply: AiMessageRow; remaining: number }
  | { ok: false; error: string; conversationId?: string; userMessage?: AiMessageRow; remaining?: number };

const SEND_ERROR = '送れませんでした。もう一度お試しください';
const DELETE_ERROR = '削除できませんでした';
const BUSY_ERROR = 'いまは AI が混み合っています。少し時間をおいてからもう一度試してね';
const AI_FAILED_ERROR = 'AI から返事をもらえませんでした。もう一度試してね';
const LIMIT_ERROR = '今日はここまで。また明日';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MSG_COLUMNS = 'id, conversation_id, role, content, created_at';

async function requireUser() {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect('/login');
  return { supabase, user: auth.user };
}

async function refund(userId: string) {
  try {
    const { error } = await createAdminSupabase().rpc('refund_ai_quota', { p_student: userId });
    if (error) console.error('AI の回数を戻せませんでした', error);
  } catch (e) {
    console.error('AI の回数を戻せませんでした', e);
  }
}

async function remainingFor(supabase: Awaited<ReturnType<typeof createServerSupabase>>): Promise<number | undefined> {
  const { data, error } = await supabase.rpc('ai_quota_remaining', { p_limit: dailyLimit(process.env.AI_DAILY_LIMIT) });
  return error || typeof data !== 'number' ? undefined : data;
}

export async function sendAiQuestion(input: {
  conversationId: string | null;
  question: string;
}): Promise<AiSendResult> {
  const { supabase, user } = await requireUser();
  const profile = await getCurrentProfile();
  if (profile?.role !== 'student') return { ok: false, error: SEND_ERROR };

  const rawId: unknown = input?.conversationId;
  if (rawId !== null && (typeof rawId !== 'string' || !UUID_RE.test(rawId))) {
    return { ok: false, error: SEND_ERROR };
  }
  const q = validateQuestion(input.question as unknown);
  if (!q.ok) return q;

  // 回数を使う（上限はサーバーの設定だけを使う）
  const { data: remaining, error: quotaError } = await supabase.rpc('consume_ai_quota', {
    p_limit: dailyLimit(process.env.AI_DAILY_LIMIT),
  });
  if (quotaError) {
    if (quotaError.message.includes(LIMIT_ERROR)) return { ok: false, error: LIMIT_ERROR, remaining: 0 };
    return { ok: false, error: SEND_ERROR };
  }
  const left = typeof remaining === 'number' ? remaining : undefined;

  // ここから先の失敗は、回数を戻して返す
  const fail = async (
    error: string,
    extra: { conversationId?: string; userMessage?: AiMessageRow } = {},
  ): Promise<AiSendResult> => {
    await refund(user.id);
    return { ok: false, error, ...extra, remaining: left === undefined ? undefined : left + 1 };
  };

  try {
    let conversationId: string;
    if (rawId === null) {
      const { data, error } = await supabase
        .from('ai_conversations')
        .insert({ title: titleFrom(q.value) })
        .select('id')
        .single();
      if (error || !data) return await fail(SEND_ERROR);
      conversationId = data.id;
    } else {
      const { data, error } = await supabase
        .from('ai_conversations')
        .select('id')
        .eq('id', rawId)
        .maybeSingle();
      if (error || !data) return await fail(SEND_ERROR);
      conversationId = data.id;
    }

    const { data: userRow, error: userErr } = await supabase
      .from('ai_messages')
      .insert({ conversation_id: conversationId, role: 'user', content: q.value })
      .select(MSG_COLUMNS)
      .single();
    if (userErr || !userRow) return await fail(SEND_ERROR, { conversationId });
    const userMessage = userRow as AiMessageRow;
    const kept = { conversationId, userMessage };

    const { data: rows, error: histErr } = await supabase
      .from('ai_messages')
      .select('role, content')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true });
    if (histErr || !rows) return await fail(SEND_ERROR, kept);
    const history = trimHistory(rows.map((r) => ({ role: r.role, text: r.content })));

    let text: string;
    try {
      text = await getAiProvider().generate(history, SYSTEM_PROMPT);
    } catch (e) {
      // 原因を Vercel のログで見られるようにする（鍵や質問の中身は出さない）
      console.error('AI の呼び出しに失敗しました:', e instanceof Error ? e.message : 'unknown');
      return await fail(e instanceof AiError && e.kind === 'busy' ? BUSY_ERROR : AI_FAILED_ERROR, kept);
    }

    // AI の返事はサーバーだけが書ける
    const admin = createAdminSupabase();
    const { data: replyRow, error: replyErr } = await admin
      .from('ai_messages')
      .insert({ conversation_id: conversationId, role: 'model', content: text })
      .select(MSG_COLUMNS)
      .single();
    if (replyErr || !replyRow) return await fail(SEND_ERROR, kept);

    const { error: touchErr } = await admin
      .from('ai_conversations')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', conversationId);
    if (touchErr) console.error('会話の更新日時を更新できませんでした', touchErr);

    revalidatePath('/chat/ai');
    return { ok: true, conversationId, userMessage, reply: replyRow as AiMessageRow, remaining: left ?? 0 };
  } catch (e) {
    console.error('AI 相談の送信に失敗しました', e);
    return await fail(SEND_ERROR);
  }
}

export async function deleteAiConversation(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase } = await requireUser();
  if (typeof id !== 'string' || !UUID_RE.test(id)) return { ok: false, error: DELETE_ERROR };
  const { data, error } = await supabase.from('ai_conversations').delete().eq('id', id).select('id');
  if (error || !data || data.length === 0) return { ok: false, error: DELETE_ERROR };
  revalidatePath('/chat/ai');
  return { ok: true };
}

export async function getAiRemaining(): Promise<number> {
  const { supabase } = await requireUser();
  return (await remainingFor(supabase)) ?? 0;
}
