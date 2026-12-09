'use client';

import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { markRead } from '@/app/chat/actions';
import { loadRecentMessages } from '@/lib/chat/load';
import { toChatItems, type ChatMessageRow } from '@/lib/chat/view';
import { todayJST } from '@/lib/date';
import { getBrowserSupabase } from '@/lib/supabase/browser';
import { Icon } from '@/components/ui/Icon';
import { Composer } from './Composer';
import { MessageItem } from './MessageItem';

const NEAR_BOTTOM_PX = 120;

export function ChatRoom({
  classId,
  className,
  meId,
  closed,
  teacherCount,
  studentCount,
  initialRows,
  tabs,
}: {
  classId: string;
  className: string;
  meId: string;
  closed: boolean;
  teacherCount: number;
  studentCount: number;
  initialRows: ChatMessageRow[];
  /** 生徒だけに出す「クラス / AI に相談」の切り替え */
  tabs?: React.ReactNode;
}) {
  const [rows, setRows] = useState<ChatMessageRow[]>(initialRows);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const requested = useRef(new Set<string>());
  const [urlRefresh, setUrlRefresh] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  // 最初からあった分は動かさず、あとから来た分だけ出現の動きを付ける
  const [initialIds] = useState(() => new Set(initialRows.map((r) => r.id)));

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
  // 自分の書き込みの「削除」は、押した1つだけに出す
  const [openActions, setOpenActions] = useState<string | null>(null);
  const toggleActions = useCallback((id: string) => {
    setOpenActions((cur) => (cur === id ? null : id));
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
    // 上のヘッダー 68px（py-3 + 44px のボタン）とタブバー 84px を引いた高さ。
    // 外側のレイアウトの下余白（pb-[120px]）は、負の余白で打ち消して二重スクロールを防ぐ
    <div className="-mb-[120px] flex h-[calc(100dvh-152px)] min-h-64 flex-col">
      {tabs}
      <header className="flex items-center gap-2.5 border-b-[0.5px] border-black/10 bg-white/80 px-4 py-2.5 backdrop-blur-xl backdrop-saturate-150">
        <div
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FF9F0A] to-[#FF375F] text-white"
        >
          <Icon name="people" size={20} />
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-[17px] leading-snug font-bold">{className}</h1>
          <p className="text-xs text-secondary">
            先生 {teacherCount}人・生徒 {studentCount}人
          </p>
        </div>
      </header>
      <div ref={scroller} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden bg-white px-3.5">
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-secondary">まだメッセージはありません</p>
        ) : (
          <ul className="flex flex-col gap-1.5 py-3">
            {items.map((item) => (
              <Fragment key={item.id}>
                {item.dayLabel && (
                  <li className="my-1 self-center text-xs font-semibold text-secondary">{item.dayLabel}</li>
                )}
                <MessageItem
                  item={item}
                  animate={!initialIds.has(item.id)}
                  url={item.attachment ? urls[item.attachment.path] : undefined}
                  onDeleted={onDeleted}
                  onImageLoad={onImageLoad}
                  actionsOpen={openActions === item.id}
                  onToggleActions={toggleActions}
                />
              </Fragment>
            ))}
          </ul>
        )}
      </div>
      {closed ? (
        <p className="border-t-[0.5px] border-separator bg-white px-4 py-3 text-center text-sm text-secondary">
          このクラスは終了しています
        </p>
      ) : (
        <Composer classId={classId} onSent={onSent} />
      )}
    </div>
  );
}
