'use client';

import { useActionState } from 'react';
import { createClass, joinClassAsTeacher, type TeacherState } from './actions';

const input = 'min-w-0 rounded border border-gray-300 px-3 py-2';
const primary = 'rounded bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50';

function Err({ state }: { state: TeacherState }) {
  return state.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null;
}

export function CreateClassForm() {
  const [state, action, pending] = useActionState<TeacherState, FormData>(createClass, {});
  return (
    <form action={action} className="flex flex-col gap-2 rounded border border-gray-200 p-3">
      <label htmlFor="class-name" className="text-sm text-gray-600">クラスを作る</label>
      <div className="flex gap-2">
        <input id="class-name" name="name" placeholder="クラス名" maxLength={50} className={`${input} flex-1`} />
        <button type="submit" disabled={pending} className={primary}>作る</button>
      </div>
      <Err state={state} />
    </form>
  );
}

export function JoinAsTeacherForm() {
  const [state, action, pending] = useActionState<TeacherState, FormData>(joinClassAsTeacher, {});
  return (
    <form action={action} className="flex flex-col gap-2 rounded border border-gray-200 p-3">
      <label htmlFor="teacher-code" className="text-sm text-gray-600">先生用コードで別のクラスに入る</label>
      <div className="flex gap-2">
        <input id="teacher-code" name="code" autoComplete="off" className={`${input} flex-1`} />
        <button type="submit" disabled={pending} className={primary}>入る</button>
      </div>
      <Err state={state} />
    </form>
  );
}
