'use client';

import { useRef, useState } from 'react';
import { sendMessage } from '@/app/chat/actions';
import { Icon } from '@/components/ui/Icon';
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

  const hasText = body.trim().length > 0;

  return (
    <form
      className="flex flex-col gap-1 border-t-[0.5px] border-separator bg-white/90 px-3 py-2 backdrop-blur-xl"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) void send(null);
      }}
    >
      {error && (
        <p role="alert" className="px-1 text-sm text-alert-text">
          {error}
        </p>
      )}
      <div className="flex items-end gap-2">
        <input ref={fileInput} type="file" className="hidden" onChange={onPick} disabled={busy} />
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          disabled={busy}
          aria-label="写真やファイルを送る"
          className="press flex size-11 shrink-0 items-center justify-center rounded-full text-[#3C3C43] disabled:opacity-50"
        >
          <span className="flex size-9 items-center justify-center rounded-full bg-ground">
            <Icon name="plus" size={20} strokeWidth={2.4} />
          </span>
        </button>
        <div className="flex min-w-0 flex-1 items-end rounded-[19px] border border-[#D1D1D6] bg-white pr-1 pl-3.5">
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={1}
            aria-label="メッセージ"
            placeholder="クラスにメッセージ"
            className="max-h-28 min-h-11 min-w-0 flex-1 resize-none bg-transparent py-[10px] text-base leading-6 text-black outline-none"
          />
          <button
            type="submit"
            disabled={busy || !hasText}
            aria-label={busy ? '送信中' : '送信'}
            className={`my-[7px] flex size-[30px] shrink-0 items-center justify-center rounded-full text-white transition-[transform,background-color] duration-300 ease-[cubic-bezier(.3,1.6,.5,1)] ${
              hasText && !busy ? 'scale-100 bg-accent' : 'scale-[.85] bg-disabled'
            }`}
          >
            <Icon name="arrowUp" size={16} strokeWidth={3} />
          </button>
        </div>
      </div>
    </form>
  );
}
