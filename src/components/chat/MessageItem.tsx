'use client';

import { useState } from 'react';
import { deleteMessage } from '@/app/chat/actions';
import { withDownloadName, type ChatItem } from '@/lib/chat/view';

export function MessageItem({
  item,
  url,
  onDeleted,
  onImageLoad,
}: {
  item: ChatItem;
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
    const r = await deleteMessage(item.id);
    if (r.ok) onDeleted(item.id);
    else setError(r.error);
    setBusy(false);
  }

  return (
    <li className={`flex flex-col ${item.mine ? 'items-end' : 'items-start'}`}>
      <div className="flex items-center gap-1 text-xs text-gray-500">
        {!item.mine && <span className="font-semibold">{item.senderLabel}</span>}
        {item.isTeacher && (
          <span className="rounded bg-blue-100 px-1 text-blue-700">先生</span>
        )}
        <span>{item.time}</span>
      </div>
      <div
        className={`mt-0.5 flex max-w-[85%] flex-col gap-2 rounded-lg px-3 py-2 ${
          item.mine ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-900'
        }`}
      >
        {item.body && <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{item.body}</p>}
        {a?.kind === 'deleted' && (
          <p className="text-sm opacity-80">保存期間が過ぎたため削除されました</p>
        )}
        {a?.kind === 'image' &&
          (url ? (
            <a href={url} target="_blank" rel="noopener noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={a.name} className="max-h-48 max-w-full rounded" onLoad={onImageLoad} />
            </a>
          ) : (
            <p className="text-sm opacity-80">画像を読み込み中…</p>
          ))}
        {a?.kind === 'file' &&
          (url ? (
            <a
              href={withDownloadName(url, a.name)}
              download={a.name}
              className="break-words text-sm underline [overflow-wrap:anywhere]"
            >
              {a.name}（{a.sizeLabel}）
            </a>
          ) : (
            <p className="text-sm opacity-80">
              {a.name}（{a.sizeLabel}）
            </p>
          ))}
      </div>
      {item.mine && (
        <button
          type="button"
          onClick={remove}
          disabled={busy}
          className="min-h-11 px-2 text-xs text-gray-500 underline disabled:opacity-50"
        >
          削除
        </button>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
    </li>
  );
}
