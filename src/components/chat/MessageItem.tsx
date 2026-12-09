'use client';

import { useState } from 'react';
import { deleteMessage } from '@/app/chat/actions';
import { withDownloadName, type ChatItem } from '@/lib/chat/view';

const DELETE_ERROR = '削除できませんでした';

/** ファイルの種類の色札（白い文字で 4.5:1 以上になる色だけ使う） */
function fileTag(name: string): { label: string; bg: string } {
  const ext = (name.split('.').pop() ?? '').toLowerCase();
  if (ext === 'pdf') return { label: 'PDF', bg: '#C4170C' };
  if (ext === 'doc' || ext === 'docx') return { label: 'DOC', bg: '#0066CC' };
  if (ext === 'xls' || ext === 'xlsx' || ext === 'csv') return { label: 'XLS', bg: '#1E7E34' };
  return { label: ext ? ext.slice(0, 4).toUpperCase() : 'FILE', bg: '#6E6E73' };
}

export function MessageItem({
  item,
  animate,
  url,
  onDeleted,
  onImageLoad,
}: {
  item: ChatItem;
  animate: boolean;
  url: string | undefined;
  onDeleted: (id: string) => void;
  onImageLoad: () => void;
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
          <span className="font-normal">{item.time}</span>
        </div>
      )}
      {(item.body || a?.kind === 'deleted') && (
        <div className={`max-w-[270px] rounded-bubble px-3.5 py-[9px] text-base leading-[1.4] ${bubble}`}>
          {item.body && <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{item.body}</p>}
          {a?.kind === 'deleted' && (
            <p className="text-sm opacity-80">保存期間が過ぎたため削除されました</p>
          )}
        </div>
      )}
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
      {item.mine && (
        <div className="flex items-center gap-1 px-2 text-xs text-secondary">
          <span>{item.time}</span>
          <button
            type="button"
            onClick={remove}
            disabled={busy}
            className="min-h-11 px-2 text-xs text-secondary underline disabled:opacity-50"
          >
            削除
          </button>
        </div>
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
