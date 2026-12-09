'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ListGroup } from '@/components/ui/ListGroup';
import { useToast } from '@/components/ui/Toast';
import { closeClass, removeStudent, type ClassActionState } from './actions';

type Action = (prev: ClassActionState, formData: FormData) => Promise<ClassActionState>;

function ConfirmButton({
  action,
  fields,
  label,
  message,
  className,
}: {
  action: Action;
  fields: Record<string, string>;
  label: string;
  message: string;
  className?: string;
}) {
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function run() {
    if (pending) return;
    if (!window.confirm(message)) return;
    setPending(true);
    setError(undefined);
    try {
      const fd = new FormData();
      for (const [k, v] of Object.entries(fields)) fd.set(k, v);
      const r = await action({}, fd);
      if (r.error) setError(r.error);
    } catch (e) {
      const digest = (e as { digest?: unknown } | null)?.digest;
      if (typeof digest === 'string' && digest.startsWith('NEXT_REDIRECT')) throw e;
      setError('できませんでした。もう一度お試しください');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={className}>
      <Button variant="destructive" disabled={pending} onClick={run}>{label}</Button>
      {error && <p role="alert" className="break-words px-3 text-sm font-semibold text-alert-text">{error}</p>}
    </div>
  );
}

export function RemoveStudentButton({ classId, studentId, name }: { classId: string; studentId: string; name: string }) {
  return (
    <ConfirmButton
      action={removeStudent}
      fields={{ class_id: classId, student_id: studentId }}
      label="外す"
      message={`${name}さんをこのクラスから外します。よろしいですか？`}
    />
  );
}

export function CloseClassButton({ classId }: { classId: string }) {
  return (
    <ConfirmButton
      action={closeClass}
      fields={{ class_id: classId }}
      label="クラスを終了する"
      message="クラスを終了します。よろしいですか？"
      className="flex flex-col items-center"
    />
  );
}

function CodeRow({ label, code, onCopy }: { label: string; code: string; onCopy: (code: string) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-secondary">{label}</p>
        <code className="block select-all truncate font-mono text-xl font-bold tracking-wider">{code}</code>
      </div>
      <Button variant="plain" onClick={() => onCopy(code)} aria-label={`${label}をコピー`}>コピー</Button>
    </div>
  );
}

export function CodeCards({ studentCode, teacherCode }: { studentCode: string; teacherCode: string }) {
  const toast = useToast();
  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      toast.show('コピーしました');
    } catch {
      toast.show('コピーできませんでした', { kind: 'error' });
    }
  }
  return (
    <>
      <ListGroup>
        <CodeRow label="生徒コード" code={studentCode} onCopy={copy} />
        <CodeRow label="先生用コード" code={teacherCode} onCopy={copy} />
      </ListGroup>
      {toast.node}
    </>
  );
}
