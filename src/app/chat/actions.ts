'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { CHAT_COLUMNS } from '@/lib/chat/load';
import type { ChatMessageRow } from '@/lib/chat/view';
import { runStorageCleanup } from '@/lib/chat/cleanup.server';
import { checkAttachmentInput, validateChatBody } from '@/lib/chat/validation';
import { createServerSupabase } from '@/lib/supabase/server';

export type ChatActionResult = { ok: true } | { ok: false; error: string };
export type SendResult = { ok: true; row?: ChatMessageRow } | { ok: false; error: string };

const SEND_ERROR = '送れませんでした。もう一度お試しください';
const DELETE_ERROR = '削除できませんでした';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function requireUser() {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect('/login');
  return { supabase, user: auth.user };
}

export async function sendMessage(input: {
  classId: string;
  body: string;
  attachment?: { path: string; name: string; size: number; type: string };
}): Promise<SendResult> {
  const { supabase } = await requireUser();
  const classId: unknown = input?.classId;
  if (typeof classId !== 'string' || !UUID_RE.test(classId)) return { ok: false, error: SEND_ERROR };
  const rawBody: unknown = input.body;
  if (typeof rawBody !== 'string') return { ok: false, error: SEND_ERROR };

  const rawAttachment: unknown = input.attachment;
  const hasAttachment = rawAttachment !== undefined && rawAttachment !== null;
  const b = validateChatBody(rawBody, hasAttachment);
  if (!b.ok) return b;

  let attachment: { path: string; name: string; size: number; type: string } | null = null;
  if (hasAttachment) {
    const a = checkAttachmentInput(classId, rawAttachment);
    if (!a.ok) return a;
    attachment = a.value;
  }

  const { data: inserted, error } = await supabase
    .from('chat_messages')
    .insert({
      class_id: classId,
      body: b.value,
      attachment_path: attachment?.path ?? null,
      attachment_name: attachment?.name ?? null,
      attachment_size: attachment?.size ?? null,
      attachment_type: attachment?.type ?? null,
    })
    .select(CHAT_COLUMNS)
    .single();
  if (error) return { ok: false, error: SEND_ERROR };

  if (attachment) {
    try {
      await runStorageCleanup();
    } catch (e) {
      console.error('チャット添付の容量掃除に失敗しました', e);
    }
  }
  return { ok: true, row: inserted as ChatMessageRow };
}

export async function deleteMessage(messageId: string): Promise<ChatActionResult> {
  const { supabase } = await requireUser();
  if (typeof messageId !== 'string' || !UUID_RE.test(messageId)) {
    return { ok: false, error: DELETE_ERROR };
  }
  const { data, error } = await supabase
    .from('chat_messages')
    .delete()
    .eq('id', messageId)
    .select('attachment_path');
  if (error || !data || data.length === 0) return { ok: false, error: DELETE_ERROR };

  const path = data[0].attachment_path;
  if (path) {
    const { error: rmError } = await supabase.storage.from('chat-files').remove([path]);
    if (rmError) console.error('チャット添付の削除に失敗しました', rmError.message);
  }
  return { ok: true };
}

export async function markRead(classId: string): Promise<void> {
  const { supabase } = await requireUser();
  if (typeof classId !== 'string' || !UUID_RE.test(classId)) return;
  const { error } = await supabase.rpc('mark_chat_read', { p_class: classId });
  // 共有レイアウトの未読バッジを取り直させる
  if (!error) revalidatePath('/', 'layout');
}
