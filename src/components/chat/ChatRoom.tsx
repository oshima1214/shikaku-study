'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { markRead } from '@/app/chat/actions';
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
  const scroller = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  const items = toChatItems(rows, meId, todayJST());

  // 開いたとき
  useEffect(() => {
    void markRead(classId);
  }, [classId]);

  // Realtime
  useEffect(() => {
    const supabase = getBrowserSupabase();
    const channel = supabase
      .channel('chat:' + classId)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: 'class_id=eq.' + classId },
        (payload) => {
          const row = payload.new as ChatMessageRow;
          setRows((prev) => (prev.some((r) => r.id === row.id) ? prev : [...prev, row]));
          void markRead(classId);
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
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [classId]);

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
      .createSignedUrls(paths, 3600)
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
  }, [rows]);

  const onScroll = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
  }, []);

  // 最初は一番下へ。新着は一番下付近にいるときだけ追いかける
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
              />
            ))}</ul>
        )}
      </div>
      {closed ? (
        <p className="border-t border-gray-200 px-4 py-3 text-center text-sm text-gray-600">
          このクラスは終了しています
        </p>
      ) : (
        <Composer classId={classId} />
      )}
    </div>
  );
}
