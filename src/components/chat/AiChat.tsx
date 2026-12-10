'use client';

import { ChatShell } from './ChatShell';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { deleteAiConversation, sendAiQuestion } from '@/app/chat/ai-actions';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Sheet } from '@/components/ui/Sheet';
import { useToast } from '@/components/ui/Toast';
import { validateQuestion } from '@/lib/ai/validation';
import { applySendResult, makeLocalMessage, type AiViewMessage } from '@/lib/ai/view';

const NETWORK_ERROR = 'AI から返事をもらえませんでした。もう一度試してね';
const LIMIT_TEXT = '今日はここまで。また明日';
const NOTICE = '名前や個人のことは書かないでね（AI の会社が内容を読むことがあります）';
const NEAR_BOTTOM_PX = 120;

type ConversationItem = { id: string; title: string; updated_at: string };

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric' }).format(
    new Date(iso),
  );
}

export function AiChat({
  tabs,
  conversationId,
  initialMessages,
  conversations,
  initialRemaining,
  hasMoreConversations,
}: {
  tabs: ReactNode;
  conversationId: string | null;
  initialMessages: AiViewMessage[];
  conversations: ConversationItem[];
  initialRemaining: number | null;
  hasMoreConversations: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [messages, setMessages] = useState<AiViewMessage[]>(initialMessages);
  const [currentId, setCurrentId] = useState<string | null>(conversationId);
  const [remaining, setRemaining] = useState<number | null>(initialRemaining);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [initialIds] = useState(() => new Set(initialMessages.map((m) => m.id)));
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const currentRef = useRef(currentId);
  useEffect(() => {
    currentRef.current = currentId;
  }, [currentId]);

  // 会話を切り替えたとき（URL が変わり、手元の会話と違うとき）だけ作り直す。
  // 送信後に URL を ?c=<id> にしたときは、手元の状態をそのまま使う
  const [seenProp, setSeenProp] = useState(conversationId);
  if (seenProp !== conversationId) {
    setSeenProp(conversationId);
    if (conversationId !== currentId) {
      setCurrentId(conversationId);
      setMessages(initialMessages);
      setError(null);
      setDraft('');
    }
  }

  const atLimit = remaining !== null && remaining <= 0;
  const lastId = messages[messages.length - 1]?.id;

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [lastId, waiting]);

  // 切り替え直後は一番下へ
  useEffect(() => {
    stick.current = true;
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [conversationId]);

  const onScroll = useCallback(() => {
    const el = scroller.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
  }, []);

  async function send() {
    if (waiting || atLimit) return;
    const q = validateQuestion(draft);
    if (!q.ok) {
      setError(q.error);
      return;
    }
    const sentFrom = currentId;
    const local = makeLocalMessage(q.value, crypto.randomUUID());
    stick.current = true;
    setError(null);
    setDraft('');
    setMessages((prev) => [...prev, local]);
    setWaiting(true);
    try {
      const result = await sendAiQuestion({ conversationId: sentFrom, question: q.value });
      if (typeof result.remaining === 'number') setRemaining(result.remaining);
      // 送っている間に別の会話へ移っていたら、この結果は画面に出さない
      if (currentRef.current !== sentFrom) return;
      setMessages((prev) => applySendResult(prev, local.id, result));
      if (result.conversationId) {
        const created = result.conversationId !== sentFrom;
        setCurrentId(result.conversationId);
        if (created) router.replace(`/chat/ai?c=${result.conversationId}`, { scroll: false });
      }
      if (!result.ok) setError(result.error);
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setWaiting(false);
    }
  }

  async function remove(c: ConversationItem) {
    if (deleting || !confirm('この会話を削除します。よろしいですか？')) return;
    setDeleting(c.id);
    try {
      const r = await deleteAiConversation(c.id);
      if (!r.ok) {
        toast.show(r.error, { kind: 'error' });
        return;
      }
      if (c.id === currentId) {
        setListOpen(false);
        router.replace('/chat/ai', { scroll: false });
      } else {
        router.refresh();
      }
    } catch {
      toast.show('削除できませんでした', { kind: 'error' });
    } finally {
      setDeleting(null);
    }
  }

  function go(href: string) {
    if (waiting) return;
    setListOpen(false);
    router.push(href, { scroll: false });
  }

  const hasText = draft.trim().length > 0;
  const canSend = hasText && !waiting && !atLimit;

  return (
    <ChatShell>
      {tabs}
      <header className="flex items-center gap-2.5 border-b-[0.5px] border-black/10 bg-white/80 px-4 py-2.5 backdrop-blur-xl backdrop-saturate-150">
        <div
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0A84FF] to-[#5E5CE6] text-white"
        >
          <Icon name="book" size={20} />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[17px] leading-snug font-bold">AI 学習アシスタント</h1>
          {remaining !== null && <p className="text-xs text-secondary">今日はあと {Math.max(0, remaining)}回</p>}
        </div>
        <button
          type="button"
          onClick={() => setListOpen(true)}
          disabled={waiting}
          className="press min-h-11 shrink-0 rounded-full bg-ground px-4 text-[13px] font-semibold text-accent disabled:opacity-50"
        >
          会話
        </button>
      </header>
      <div ref={scroller} onScroll={onScroll} data-chat-scroll className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain bg-white px-3.5">
        <ul className="flex flex-col gap-1.5 py-3">
          {messages.length === 0 && (
            <li className="flex flex-col items-start">
              <div className="max-w-[270px] rounded-bubble bg-bubble-other px-3.5 py-[9px] text-base leading-[1.4] text-black">
                資格の勉強で分からないことを聞いてください。
              </div>
            </li>
          )}
          {messages.map((m) => {
            const mine = m.role === 'user';
            return (
              <li
                key={m.id}
                className={`flex flex-col ${mine ? 'items-end' : 'items-start'} ${
                  initialIds.has(m.id) ? '' : 'anim-msg origin-bottom'
                }`}
              >
                <div
                  className={`max-w-[270px] rounded-bubble px-3.5 py-[9px] text-base leading-[1.4] whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${
                    mine ? 'bg-[#0066CC] text-white' : 'bg-bubble-other text-black'
                  }`}
                >
                  {m.content}
                </div>
              </li>
            );
          })}
          {waiting && (
            <li className="flex flex-col items-start">
              <div
                role="status"
                aria-label="AI が考えています"
                className="anim-msg flex origin-bottom gap-[5px] rounded-bubble bg-bubble-other px-4 py-[13px]"
              >
                <span className="sr-only">AI が考えています</span>
                <span className="typing-dot" />
                <span className="typing-dot" style={{ animationDelay: '.15s' }} />
                <span className="typing-dot" style={{ animationDelay: '.3s' }} />
              </div>
            </li>
          )}
        </ul>
      </div>
      <form
        className="flex flex-col gap-1 border-t-[0.5px] border-separator bg-white/90 px-3 py-2 backdrop-blur-xl"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        {error && (
          <p role="alert" className="px-1 text-sm text-alert-text">
            {error}
          </p>
        )}
        {atLimit && <p className="px-1 text-sm text-secondary">{LIMIT_TEXT}</p>}
        <p className="px-1 text-xs leading-relaxed text-secondary">{NOTICE}</p>
        <div className="flex items-end gap-2">
          <div className="flex min-w-0 flex-1 items-end rounded-[19px] border border-[#D1D1D6] bg-white pr-1 pl-3.5">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={1}
              aria-label="AI への質問"
              placeholder="AI に質問"
              className="max-h-28 min-h-11 min-w-0 flex-1 resize-none bg-transparent py-[10px] text-base leading-6 text-black outline-none"
            />
            <button
              type="submit"
              disabled={!canSend}
              aria-label={waiting ? '送信中' : '送信'}
              className={`my-[7px] flex size-[30px] shrink-0 items-center justify-center rounded-full text-white transition-[transform,background-color] duration-300 ease-[cubic-bezier(.3,1.6,.5,1)] ${
                canSend ? 'scale-100 bg-accent' : 'scale-[.85] bg-disabled'
              }`}
            >
              <Icon name="arrowUp" size={16} strokeWidth={3} />
            </button>
          </div>
        </div>
      </form>
      <Sheet
        open={listOpen}
        onClose={() => setListOpen(false)}
        title="会話"
        trailing={
          <button type="button" onClick={() => setListOpen(false)} className="min-h-11 px-2 text-[15px] font-semibold text-accent">
            閉じる
          </button>
        }
      >
        <div className="flex flex-col gap-3">
          <Button type="button" variant="plain" disabled={waiting} onClick={() => go('/chat/ai')}>
            ＋ 新しい会話
          </Button>
          {conversations.length === 0 ? (
            <p className="py-4 text-center text-sm text-secondary">まだ会話はありません</p>
          ) : (
            <ul className="overflow-hidden rounded-card bg-white">
              {conversations.map((c) => (
                <li key={c.id} className="flex items-center border-b-[0.5px] border-separator last:border-b-0">
                  <button
                    type="button"
                    onClick={() => go(`/chat/ai?c=${c.id}`)}
                    disabled={waiting}
                    aria-current={c.id === currentId ? 'true' : undefined}
                    className="min-h-11 min-w-0 flex-1 px-4 py-2 text-left"
                  >
                    <span className="block truncate text-[15px] font-semibold">{c.title}</span>
                    <span className="block text-xs text-secondary">{formatDate(c.updated_at)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(c)}
                    disabled={deleting !== null}
                    aria-label={`「${c.title}」を削除`}
                    className="press flex size-11 shrink-0 items-center justify-center text-alert-text disabled:opacity-50"
                  >
                    <Icon name="trash" size={20} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {hasMoreConversations && <p className="py-2 text-center text-xs text-secondary">古い会話は表示していません</p>}
        </div>
      </Sheet>
      {toast.node}
    </ChatShell>
  );
}
