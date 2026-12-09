'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { markRead } from '@/app/chat/actions';
import { loadRecentMessages } from '@/lib/chat/load';
import { toChatItems, type ChatMessageRow } from '@/lib/chat/view';
import { todayJST } from '@/lib/date';
import { getBrowserSupabase } from '@/lib/supabase/browser';
import { Composer } from './Composer';
import { MessageItem } from './MessageItem';

const NEAR_BOTTOM_PX = 120;

export function ChatRoom({
  classId,
  className,
  meId,
  closed,
  initialRows,
}: {
  classId: string;
  className: string;
  meId: string;
  closed: boolean;
  initialRows: ChatMessageRow[];
}) {
  const [rows, setRows] = useState<ChatMessageRow[]>(initialRows);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const requested = useRef(new Set<string>());
  const [urlRefresh, setUrlRefresh] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  const items = toChatItems(rows, meId, todayJST());

  // 既読にする。1 秒に 1 回まで（間に来た分は最後にまとめて 1 回）
  const lastMark = useRef(0);
  const markTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestMarkRead = useCallback(() => {
    const wait = lastMark.current + 1000 - Date.now();
    if (wait <= 0) {
      lastMark.current = Date.now();
      void markRead(classId);
    } else if (!markTimer.current) {
      markTimer.current = setTimeout(() => {
        markTimer.current = null;
        lastMark.current = Date.now();
        void markRead(classId);
      }, wait);
    }
  }, [classId]);

  useEffect(() => {
    requestMarkRead();
    return () => {
      if (markTimer.current) clearTimeout(markTimer.current);
      markTimer.current = null;
    };
  }, [requestMarkRead]);

  // Realtime。同じ topic は使い回されて、閉じかけのチャンネルを掴むので、毎回別の名前にする
  useEffect(() => {
    const supabase = getBrowserSupabase();
    let subscribedOnce = false;
    const channel = supabase
      .channel(`chat:${classId}:${crypto.randomUUID()}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: 'class_id=eq.' + classId },
        (payload) => {
          const row = payload.new as ChatMessageRow;
          setRows((prev) => (prev.some((r) => r.id === row.id) ? prev : [...prev, row]));
          if (row.sender_id !== meId) requestMarkRead();
        },
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'chat_messages', filter: 'class_id=eq.' + classId },
        (payload) => {
          const row = payload.new as ChatMessageRow;
          setRows((prev) => prev.map((r) => (r.id === row.id ? row : r)));
        },
      )
      // DELETE は filter に対応していない。old.id だけが届く
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'chat_messages' }, (payload) => {
        const id = (payload.old as { id?: string }).id;
        if (!id) return;
        setRows((prev) => (prev.some((r) => r.id === id) ? prev.filter((r) => r.id !== id) : prev));
      })
      .subscribe((status) => {
        if (status !== 'SUBSCRIBED') return;
        // 切れていた間に期限が来た URL を取り直す（最初の購読では要らない）
        if (subscribedOnce) {
          requested.current.clear();
          setUrlRefresh((n) => n + 1);
        }
        subscribedOnce = true;
        // 描画から購読までの間や、切れていた間に届かなかった分を取り直す
        void loadRecentMessages(supabase, classId).then((fetched) => {
          if (fetched.length === 0) return;
          const oldest = Math.min(...fetched.map((r) => Date.parse(r.created_at)));
          const ids = new Set(fetched.map((r) => r.id));
          setRows((prev) => {
            // 取得範囲より古い分は残し、範囲内で取れなかった分（削除済み）は捨てる
            const kept = prev.filter((r) => Date.parse(r.created_at) < oldest && !ids.has(r.id));
            return [...kept, ...fetched];
          });
          if (fetched.some((r) => r.sender_id !== meId)) requestMarkRead();
        });
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [classId, meId, requestMarkRead]);

  // 署名付き URL は 10 分で切れるので、9 分ごとに取り直す
  useEffect(() => {
    const timer = setInterval(() => {
      requested.current.clear();
      setUrlRefresh((n) => n + 1);
    }, 9 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  // 添付の URL をまとめて取る
  useEffect(() => {
    const paths = rows
      .filter((r) => r.attachment_path && !r.attachment_deleted_at)
      .map((r) => r.attachment_path as string)
      .filter((p) => !requested.current.has(p));
    if (paths.length === 0) return;
    paths.forEach((p) => requested.current.add(p));
    void getBrowserSupabase()
      .storage.from('chat-files')
      .createSignedUrls(paths, 600)
      .then(({ data }) => {
        const found: Record<string, string> = {};
        const failed: string[] = [];
        for (const d of data ?? []) {
          if (d.path && d.signedUrl) found[d.path] = d.signedUrl;
        }
        for (const p of paths) if (!found[p]) failed.push(p);
        failed.forEach((p) => requested.current.delete(p));
        if (Object.keys(found).length > 0) setUrls((prev) => ({ ...prev, ...found }));
      });
  }, [rows, urlRefresh]);

  const onScroll = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
  }, []);

  // 最初は一番下へ。新着は一番下付近にいるときだけ追いかける
  const scrollToBottom = useCallback(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);
  const onImageLoad = useCallback(() => {
    if (stickToBottom.current) scrollToBottom();
  }, [scrollToBottom]);
  const onSent = useCallback(
    (row: ChatMessageRow | undefined) => {
      stickToBottom.current = true;
      if (row) setRows((prev) => (prev.some((r) => r.id === row.id) ? prev : [...prev, row]));
      requestAnimationFrame(scrollToBottom);
    },
    [scrollToBottom],
  );
  const onDeleted = useCallback((id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const first = useRef(true);
  const lastId = items[items.length - 1]?.id;
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (first.current || stickToBottom.current) el.scrollTop = el.scrollHeight;
    first.current = false;
  }, [lastId]);

  return (
    <div className="flex h-[calc(100dvh-9rem)] min-h-64 flex-col">
      <h1 className="truncate px-4 pb-2 text-xl font-bold">{className}</h1>
      <div ref={scroller} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3">
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500">まだメッセージはありません</p>
        ) : (
          <ul className="flex flex-col gap-3 py-2">{items.map((item) => (
              <MessageItem
                key={item.id}
                item={item}
                url={item.attachment ? urls[item.attachment.path] : undefined}
                onDeleted={onDeleted}
                onImageLoad={onImageLoad}
              />
            ))}</ul>
        )}
      </div>
      {closed ? (
        <p className="border-t border-gray-200 px-4 py-3 text-center text-sm text-gray-600">
          このクラスは終了しています
        </p>
      ) : (
        <Composer classId={classId} onSent={onSent} />
      )}
    </div>
  );
}
