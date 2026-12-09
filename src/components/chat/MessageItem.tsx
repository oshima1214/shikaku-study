'use client';

import { useState } from 'react';
import { deleteMessage } from '@/app/chat/actions';
import { withDownloadName, type ChatItem } from '@/lib/chat/view';

const DELETE_ERROR = '削除できませんでした';

/** ファイルの種類の色札（白い文字で 4.5:1 以上になる色だけ使う） */
function fileTag(name: string): { label: string; bg: string } {
  const ext = (name.split('.').pop() ?? '').toLowerCase();
  if (ext === 'pdf') return { label: 'PDF', bg: 'var(--color-alert-text)' };
  if (ext === 'doc' || ext === 'docx') return { label: 'DOC', bg: 'var(--color-accent)' };
  if (ext === 'xls' || ext === 'xlsx' || ext === 'csv') return { label: 'XLS', bg: 'var(--color-ok-text)' };
  return { label: ext ? ext.slice(0, 4).toUpperCase() : 'FILE', bg: 'var(--color-secondary)' };
}

export function MessageItem({
  item,
  animate,
  url,
  onDeleted,
  onImageLoad,
  actionsOpen,
  onToggleActions,
}: {
  item: ChatItem;
  animate: boolean;
  url: string | undefined;
  onDeleted: (id: string) => void;
  onImageLoad: () => void;
  /** 自分の書き込みで「削除」を出しているか（開けるのは1つだけ） */
  actionsOpen: boolean;
  onToggleActions: (id: string) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const a = item.attachment;

  async function remove() {
    if (!confirm('このメッセージを削除します。よろしいですか？')) return;
    setBusy(true);
    setError(null);
    try {
      const r = await deleteMessage(item.id);
      if (r.ok) onDeleted(item.id);
      else setError(r.error);
    } catch {
      setError(DELETE_ERROR);
    } finally {
      setBusy(false);
    }
  }

  const bubble = item.mine ? 'bg-accent text-white' : 'bg-bubble-other text-black';
  const hasBubble = Boolean(item.body) || a?.kind === 'deleted';
  const bubbleClass = `block rounded-bubble px-3.5 py-[9px] text-base leading-[1.4] ${bubble}`;
  const bubbleBody = (
    <>
      {item.body && <span className="block whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{item.body}</span>}
      {a?.kind === 'deleted' && <span className="block text-sm opacity-80">保存期間が過ぎたため削除されました</span>}
    </>
  );
  const tag = a?.kind === 'file' ? fileTag(a.name) : null;

  return (
    <li
      className={`flex flex-col gap-[3px] ${item.mine ? 'items-end' : 'items-start'} ${
        item.gapBefore ? 'mt-2.5' : ''
      } ${animate ? 'anim-msg origin-bottom' : ''}`}
    >
      {item.showName && (
        <div className="flex items-center gap-1.5 px-3 text-xs font-semibold text-secondary">
          <span className="max-w-[200px] truncate">{item.senderLabel}</span>
          {item.isTeacher && (
            <span className="rounded-md bg-teacher-soft px-1.5 py-0.5 text-[10px] font-bold text-teacher-text">
              先生
            </span>
          )}
        </div>
      )}
      {hasBubble &&
        (item.mine ? (
          // 自分の吹き出しは押すと「削除」が出る
          <button
            type="button"
            onClick={() => onToggleActions(item.id)}
            aria-expanded={actionsOpen}
            className={`max-w-[270px] text-left ${bubbleClass}`}
          >
            <span className="sr-only">メッセージの操作：</span>
            {bubbleBody}
          </button>
        ) : (
          <div className={`max-w-[270px] ${bubbleClass}`}>{bubbleBody}</div>
        ))}
      {a?.kind === 'image' &&
        (url ? (
          <a href={url} target="_blank" rel="noopener noreferrer" className="block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt={a.name}
              className="max-h-60 max-w-[240px] rounded-[18px] object-cover"
              onLoad={onImageLoad}
            />
          </a>
        ) : (
          <div className="flex h-[150px] w-[210px] items-center justify-center rounded-[18px] bg-bubble-other text-sm text-secondary">
            画像を読み込み中…
          </div>
        ))}
      {a?.kind === 'file' &&
        tag &&
        (url ? (
          <a
            href={withDownloadName(url, a.name)}
            download={a.name}
            className="flex w-60 max-w-full items-center gap-3 rounded-[18px] bg-ground px-3.5 py-3 text-black no-underline"
          >
            <FileBody name={a.name} sizeLabel={a.sizeLabel} tag={tag} hint="タップして開く" />
          </a>
        ) : (
          <div className="flex w-60 max-w-full items-center gap-3 rounded-[18px] bg-ground px-3.5 py-3">
            <FileBody name={a.name} sizeLabel={a.sizeLabel} tag={tag} hint="準備中…" />
          </div>
        ))}
      {item.mine && !hasBubble ? (
        // 画像・ファイルだけの書き込みは、時刻を押すと「削除」が出る
        <button
          type="button"
          onClick={() => onToggleActions(item.id)}
          aria-expanded={actionsOpen}
          className="min-h-11 px-2 text-[11px] text-secondary"
        >
          <span className="sr-only">メッセージの操作：</span>
          {item.time}
        </button>
      ) : (
        <span className="px-2 text-[11px] text-secondary">{item.time}</span>
      )}
      {item.mine && actionsOpen && (
        <button
          type="button"
          onClick={remove}
          disabled={busy}
          className="press min-h-11 rounded-full bg-alert-soft px-4 text-[13px] font-semibold text-alert-text disabled:opacity-50"
        >
          削除
        </button>
      )}
      {error && (
        <p role="alert" className="px-2 text-xs text-alert-text">
          {error}
        </p>
      )}
    </li>
  );
}

function FileBody({
  name,
  sizeLabel,
  tag,
  hint,
}: {
  name: string;
  sizeLabel: string;
  tag: { label: string; bg: string };
  hint: string;
}) {
  return (
    <>
      <div
        aria-hidden="true"
        style={{ backgroundColor: tag.bg }}
        className="flex h-12 w-10 shrink-0 items-end justify-center rounded-md pb-[7px] text-[11px] font-extrabold text-white"
      >
        {tag.label}
      </div>
      <div className="min-w-0">
        <div className="truncate text-[15px] font-semibold">{name}</div>
        <div className="mt-0.5 text-xs text-secondary">
          {sizeLabel} ・ {hint}
        </div>
      </div>
    </>
  );
}
