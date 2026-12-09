'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { createClass, joinClassAsTeacher, type TeacherState } from './actions';

/** サーバーアクションを呼ぶ。通信の失敗でも画面が固まらないようにする（リダイレクトはそのまま通す） */
async function call(fn: () => Promise<TeacherState>, fallback: string): Promise<TeacherState> {
  try {
    return await fn();
  } catch (e) {
    const digest = (e as { digest?: unknown } | null)?.digest;
    if (typeof digest === 'string' && digest.startsWith('NEXT_REDIRECT')) throw e;
    return { error: fallback };
  }
}

function OneFieldSheet({
  title,
  label,
  field,
  submitLabel,
  action,
  fallback,
  maxLength,
  onClose,
}: {
  title: string;
  label: string;
  field: string;
  submitLabel: string;
  action: (prev: TeacherState, fd: FormData) => Promise<TeacherState>;
  fallback: string;
  maxLength?: number;
  onClose: () => void;
}) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const formId = `sheet-${field}`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError(undefined);
    try {
      const fd = new FormData();
      fd.set(field, value);
      const r = await call(() => action({}, fd), fallback);
      if (r.error) setError(r.error);
    } finally {
      setPending(false);
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={title}
      leading={<Button variant="plain" onClick={onClose} className="-ml-3">キャンセル</Button>}
      trailing={
        <Button variant="plain" type="submit" form={formId} disabled={pending} className="-mr-3">
          {submitLabel}
        </Button>
      }
    >
      <form id={formId} onSubmit={submit} className="flex flex-col gap-4 rounded-list bg-card p-4">
        <TextField label={label} value={value} onChange={(e) => setValue(e.target.value)} maxLength={maxLength} autoComplete="off" />
      </form>
      {error && <p role="alert" className="break-words px-1 pt-3 text-sm font-semibold text-alert-text">{error}</p>}
      <div className="pt-4">
        <Button type="submit" form={formId} disabled={pending} className="w-full">{submitLabel}</Button>
      </div>
    </Sheet>
  );
}

export function TeacherActions() {
  const [open, setOpen] = useState<'create' | 'join' | null>(null);
  const close = () => setOpen(null);
  return (
    <>
      <ListGroup>
        <ListRow onClick={() => setOpen('create')} className="font-semibold text-accent">＋ クラスを作る</ListRow>
        <ListRow onClick={() => setOpen('join')} className="font-semibold text-accent">先生用コードで参加</ListRow>
      </ListGroup>
      {open === 'create' && (
        <OneFieldSheet
          title="クラスを作る"
          label="クラス名"
          field="name"
          submitLabel="作る"
          action={createClass}
          fallback="作れませんでした。もう一度お試しください"
          maxLength={50}
          onClose={close}
        />
      )}
      {open === 'join' && (
        <OneFieldSheet
          title="先生用コードで参加"
          label="先生用コード"
          field="code"
          submitLabel="入る"
          action={joinClassAsTeacher}
          fallback="入れませんでした。もう一度お試しください"
          onClose={close}
        />
      )}
    </>
  );
}
