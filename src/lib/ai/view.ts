import type { AiMessageRow } from '@/lib/ai/types';
import type { AiSendResult } from '@/app/chat/ai-actions';

/** 画面に出す 1 件。送信中の自分の質問は id が仮のもの */
export type AiViewMessage = Pick<AiMessageRow, 'id' | 'role' | 'content' | 'created_at'>;

export const LOCAL_ID_PREFIX = 'local-';

export function makeLocalMessage(content: string, id: string, now: Date = new Date()): AiViewMessage {
  return { id: LOCAL_ID_PREFIX + id, role: 'user', content, created_at: now.toISOString() };
}

/**
 * 送信の結果を、画面の発言の並びに反映する。
 * - 成功: 仮の質問を本物に差し替え、返事を足す
 * - 失敗: 質問は残す（本物が返ってきていれば差し替える）。返事は足さない
 */
export function applySendResult(
  messages: AiViewMessage[],
  localId: string,
  result: Pick<AiSendResult, 'ok'> & { userMessage?: AiViewMessage; reply?: AiViewMessage },
): AiViewMessage[] {
  const next = messages.map((m) => (m.id === localId && result.userMessage ? result.userMessage : m));
  if (result.ok && result.reply && !next.some((m) => m.id === result.reply!.id)) next.push(result.reply);
  return next;
}
