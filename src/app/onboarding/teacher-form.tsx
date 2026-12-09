'use client';

import { useActionState, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { TextField } from '@/components/ui/TextField';
import { startAsTeacher, type TeacherState } from './actions';

export function TeacherForm() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<TeacherState, FormData>(startAsTeacher, {});
  // 招待コードが違ったときは欄を開いたままにして、エラーを見せる
  const expanded = open || Boolean(state.error);
  return (
    <Card>
      <form action={action} className="flex flex-col gap-3">
        <h2 className="text-[17px] font-bold">先生として</h2>
        <p className="text-sm text-secondary">クラスと生徒の学習状況を見ます。招待コードが必要です。</p>
        {expanded && (
          <TextField
            label="招待コード"
            name="code"
            type="password"
            autoComplete="off"
            required
            autoFocus
          />
        )}
        {state.error && (
          <p role="alert" className="text-sm font-semibold text-alert-text">{state.error}</p>
        )}
        {expanded ? (
          <button
            key="submit"
            type="submit"
            disabled={pending}
            className="press min-h-12 w-full rounded-field bg-accent px-5 text-[17px] font-semibold text-white hover:bg-accent-pressed disabled:bg-disabled"
          >
            先生としてはじめる
          </button>
        ) : (
          <button
            key="expand"
            type="button"
            aria-expanded={false}
            onClick={() => setOpen(true)}
            className="press min-h-12 w-full rounded-field bg-ground px-5 text-[17px] font-semibold text-accent"
          >
            先生としてはじめる
          </button>
        )}
      </form>
    </Card>
  );
}
