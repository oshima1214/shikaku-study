'use client';

import { useActionState, useState } from 'react';
import {
  addCertification,
  deleteAccount,
  deleteCertification,
  endCertification,
  joinClass,
  leaveClass,
  updateCertification,
  updateDisplayName,
  type SettingsState,
} from './actions';

type Action = (prev: SettingsState, formData: FormData) => Promise<SettingsState>;

const input = 'min-w-0 rounded border border-gray-300 px-3 py-2';
const primary = 'rounded bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50';
const secondary = 'rounded border border-gray-300 px-3 py-2 text-sm disabled:opacity-50';
const danger = 'rounded border border-red-600 px-3 py-2 text-sm text-red-600 disabled:opacity-50';

function Err({ state }: { state: SettingsState }) {
  return state.error ? (
    <p role="alert" className="text-sm text-red-600">{state.error}</p>
  ) : null;
}

/** 確認してから送信する form 用のハンドラ */
const confirmSubmit = (message: string) => (e: React.FormEvent) => {
  if (!window.confirm(message)) e.preventDefault();
};

export function DisplayNameForm({ initial }: { initial: string }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(updateDisplayName, {});
  return (
    <form action={action} className="flex flex-col gap-2">
      <label htmlFor="display_name" className="text-sm text-gray-600">表示名</label>
      <div className="flex gap-2">
        <input id="display_name" name="display_name" defaultValue={initial} required maxLength={50} className={`${input} flex-1`} />
        <button type="submit" disabled={pending} className={primary}>変更</button>
      </div>
      <Err state={state} />
    </form>
  );
}

export function AddCertificationForm() {
  const [name, setName] = useState('');
  const [examDate, setExamDate] = useState('');
  // フォームは送信のたびにリセットされるので、入力は state で持ち、成功したときだけ消す
  const [state, action, pending] = useActionState<SettingsState, FormData>(
    async (prev, fd) => {
      const result = await addCertification(prev, fd);
      if (result.ok) {
        setName('');
        setExamDate('');
      }
      return result;
    },
    {},
  );
  return (
    <form action={action} className="flex flex-col gap-2 rounded border border-gray-200 p-3">
      <label htmlFor="new-name" className="text-sm text-gray-600">資格を追加</label>
      <input id="new-name" name="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="資格名" className={input} />
      <label htmlFor="new-date" className="text-sm text-gray-600">試験日（わからなければ空でOK）</label>
      <input id="new-date" name="exam_date" type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} className={input} />
      <Err state={state} />
      <button type="submit" disabled={pending} className={primary}>追加</button>
    </form>
  );
}

function SmallForm({
  action,
  id,
  label,
  className,
  confirmMessage,
}: {
  action: Action;
  id: string;
  label: string;
  className: string;
  confirmMessage?: string;
}) {
  const [state, formAction, pending] = useActionState<SettingsState, FormData>(action, {});
  return (
    <form
      action={formAction}
      onSubmit={confirmMessage ? confirmSubmit(confirmMessage) : undefined}
    >
      <input type="hidden" name="id" value={id} />
      <button type="submit" disabled={pending} className={className}>{label}</button>
      <Err state={state} />
    </form>
  );
}

export function CertificationItem({
  id,
  name,
  examDate,
  ended,
}: {
  id: string;
  name: string;
  examDate: string | null;
  ended: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(name);
  const [draftDate, setDraftDate] = useState(examDate ?? '');
  const [state, action, pending] = useActionState<SettingsState, FormData>(
    async (prev, fd) => {
      const result = await updateCertification(prev, fd);
      if (result.ok) setEditing(false);
      return result;
    },
    {},
  );
  return (
    <li className="flex flex-col gap-2 rounded border border-gray-200 p-3">
      {editing ? (
        <form action={action} className="flex flex-col gap-2">
          <input type="hidden" name="id" value={id} />
          <input name="name" value={draftName} onChange={(e) => setDraftName(e.target.value)} aria-label="資格名" className={input} />
          <input name="exam_date" type="date" value={draftDate} onChange={(e) => setDraftDate(e.target.value)} aria-label="試験日" className={input} />
          <Err state={state} />
          <div className="flex gap-2">
            <button type="submit" disabled={pending} className={primary}>保存</button>
            <button type="button" onClick={() => setEditing(false)} className={secondary}>やめる</button>
          </div>
        </form>
      ) : (
        <>
          <div>
            <p className="break-words font-semibold">
              {name}
              {ended && <span className="ml-2 text-xs font-normal text-gray-500">（終了）</span>}
            </p>
            <p className="text-sm text-gray-600">試験日: {examDate ?? '未定'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setDraftName(name);
                setDraftDate(examDate ?? '');
                setEditing(true);
              }}
              className={secondary}
            >
              編集
            </button>
            {!ended && <SmallForm action={endCertification} id={id} label="終了にする" className={secondary} />}
            <SmallForm
              action={deleteCertification}
              id={id}
              label="削除"
              className={danger}
              confirmMessage="この資格を削除します。記録と予定も消えます。よろしいですか？"
            />
          </div>
        </>
      )}
    </li>
  );
}

export function JoinClassForm() {
  const [state, action, pending] = useActionState<SettingsState, FormData>(joinClass, {});
  return (
    <form action={action} className="flex flex-col gap-2">
      <label htmlFor="code" className="text-sm text-gray-600">クラスコード</label>
      <div className="flex gap-2">
        <input id="code" name="code" autoComplete="off" className={`${input} flex-1`} />
        <button type="submit" disabled={pending} className={primary}>入る</button>
      </div>
      <Err state={state} />
    </form>
  );
}

export function LeaveClassButton() {
  const [state, action, pending] = useActionState<SettingsState, FormData>(() => leaveClass(), {});
  return (
    <form action={action} onSubmit={confirmSubmit('クラスを抜けます。よろしいですか？')}>
      <button type="submit" disabled={pending} className={danger}>クラスを抜ける</button>
      <Err state={state} />
    </form>
  );
}

export function DeleteAccountButton() {
  const [state, action, pending] = useActionState<SettingsState, FormData>(() => deleteAccount(), {});
  return (
    <form
      action={action}
      onSubmit={confirmSubmit('記録・予定がすべて消え、元に戻せません。アカウントを消しますか？')}
    >
      <button type="submit" disabled={pending} className={danger}>アカウントを消す</button>
      <Err state={state} />
    </form>
  );
}
