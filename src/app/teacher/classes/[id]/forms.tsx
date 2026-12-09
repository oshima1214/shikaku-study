'use client';

import { useActionState } from 'react';
import { closeClass, removeStudent, type ClassActionState } from './actions';

const danger = 'rounded border border-red-600 px-3 py-2 text-sm text-red-600 disabled:opacity-50';

type Action = (prev: ClassActionState, formData: FormData) => Promise<ClassActionState>;

function ConfirmForm({
  action,
  fields,
  label,
  message,
}: {
  action: Action;
  fields: Record<string, string>;
  label: string;
  message: string;
}) {
  const [state, formAction, pending] = useActionState<ClassActionState, FormData>(action, {});
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <button type="submit" disabled={pending} className={danger}>{label}</button>
      {state.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
    </form>
  );
}

export function RemoveStudentButton({ classId, studentId, name }: { classId: string; studentId: string; name: string }) {
  return (
    <ConfirmForm
      action={removeStudent}
      fields={{ class_id: classId, student_id: studentId }}
      label="外す"
      message={`${name}さんをこのクラスから外します。よろしいですか？`}
    />
  );
}

export function CloseClassButton({ classId }: { classId: string }) {
  return (
    <ConfirmForm
      action={closeClass}
      fields={{ class_id: classId }}
      label="クラスを終了する"
      message="クラスを終了します。よろしいですか？"
    />
  );
}
