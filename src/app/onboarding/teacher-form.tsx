'use client';

import { useActionState } from 'react';
import { startAsTeacher, type TeacherState } from './actions';

export function TeacherForm() {
  const [state, action, pending] = useActionState<TeacherState, FormData>(startAsTeacher, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <label htmlFor="code" className="text-sm text-gray-600">招待コード</label>
      <input
        id="code"
        name="code"
        type="password"
        autoComplete="off"
        required
        className="rounded border border-gray-300 px-3 py-2"
      />
      {state.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="rounded border border-blue-600 px-4 py-3 font-semibold text-blue-600 disabled:opacity-50"
      >
        先生としてはじめる
      </button>
    </form>
  );
}
