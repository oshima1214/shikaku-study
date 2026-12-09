'use client';

import { useRef, useState } from 'react';
import { sendMessage } from '@/app/chat/actions';
import { shouldShrink, shrinkImage } from '@/lib/chat/image';
import { buildAttachmentPath, checkFile } from '@/lib/chat/validation';
import type { ChatMessageRow } from '@/lib/chat/view';
import { getBrowserSupabase } from '@/lib/supabase/browser';

const SEND_ERROR = '送れませんでした。もう一度お試しください';

export function Composer({
  classId,
  onSent,
}: {
  classId: string;
  onSent: (row: ChatMessageRow | undefined) => void;
}) {
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function send(original: File | null) {
    setBusy(true);
    setError(null);
    let uploadedPath: string | null = null;
    const supabase = getBrowserSupabase();
    try {
      let attachment: { path: string; name: string; size: number; type: string } | undefined;
      if (original) {
        // 拒否する拡張子は元のファイルで確かめ、大きさは縮めたあとで確かめる
        const named = checkFile({ name: original.name, size: 0, type: original.type });
        if (!named.ok) {
          setError(named.error);
          return;
        }
        const file = shouldShrink(original.type) ? await shrinkImage(original) : original;
        const checked = checkFile(file);
        if (!checked.ok) {
          setError(checked.error);
          return;
        }
        const path = buildAttachmentPath(classId, file.name, crypto.randomUUID());
        const { error: upError } = await supabase.storage
          .from('chat-files')
          .upload(path, file, { contentType: file.type || 'application/octet-stream' });
        if (upError) {
          setError(SEND_ERROR);
          return;
        }
        uploadedPath = path;
        attachment = { path, name: file.name, size: file.size, type: file.type };
      }
      const result = await sendMessage({ classId, body, attachment });
      if (!result.ok) {
        if (uploadedPath) await supabase.storage.from('chat-files').remove([uploadedPath]);
        setError(result.error);
        return;
      }
      setBody('');
      onSent(result.row);
    } catch {
      if (uploadedPath) await supabase.storage.from('chat-files').remove([uploadedPath]);
      setError(SEND_ERROR);
    } finally {
      setBusy(false);
    }
  }

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    e.target.value = '';
    if (file) await send(file);
  }

  return (
    <form
      className="flex flex-col gap-2 border-t border-gray-200 bg-white px-3 py-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) void send(null);
      }}
    >
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <div className="flex items-end gap-2">
        <input ref={fileInput} type="file" className="hidden" onChange={onPick} disabled={busy} />
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          disabled={busy}
          className="min-h-11 shrink-0 rounded border border-gray-300 px-3 text-sm disabled:opacity-50"
        >
          ファイル
        </button>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={2}
          aria-label="メッセージ"
          className="min-w-0 flex-1 rounded border border-gray-300 px-3 py-2"
        />
        <button
          type="submit"
          disabled={busy}
          className="min-h-11 shrink-0 rounded bg-blue-600 px-4 font-semibold text-white disabled:opacity-50"
        >
          {busy ? '送信中…' : '送信'}
        </button>
      </div>
    </form>
  );
}
