'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import {
  addPlanItem,
  deletePlanItem,
  movePlanItem,
  togglePlanItem,
  updatePlanItem,
  type PlanState,
} from '@/app/(student)/schedule/actions';

const input = 'min-w-0 rounded border border-gray-300 px-3 py-2';
const primary = 'rounded bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50';
const small = 'min-h-11 min-w-11 rounded border border-gray-300 px-2 text-sm disabled:opacity-50';

export type ItemData = { id: string; due_on: string; title: string; done: boolean; overdue: boolean };

export function PlanItemRow({
  certId,
  item,
  isFirst,
  isLast,
}: {
  certId: string;
  item: ItemData;
  isFirst: boolean;
  isLast: boolean;
}) {
  const [toggleState, toggle, togglePending] = useActionState<PlanState, FormData>(togglePlanItem, {});
  const [moveState, move, movePending] = useActionState<PlanState, FormData>(movePlanItem, {});
  const [delState, del, delPending] = useActionState<PlanState, FormData>(deletePlanItem, {});
  const [editing, setEditing] = useState(false);
  const toggleForm = useRef<HTMLFormElement>(null);
  const error = toggleState.error ?? moveState.error ?? delState.error;

  if (editing) {
    return (
      <li className="py-2">
        <EditForm certId={certId} item={item} onDone={() => setEditing(false)} />
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-1 py-2">
      <div className="flex items-start gap-2">
        <form ref={toggleForm} action={toggle} className="flex min-h-11 items-center">
          <input type="hidden" name="id" value={item.id} />
          <input type="hidden" name="done" value={item.done ? '0' : '1'} />
          <input
            type="checkbox"
            checked={item.done}
            disabled={togglePending}
            onChange={() => toggleForm.current?.requestSubmit()}
            aria-label={`${item.title} を終えた`}
            className="h-6 w-6"
          />
        </form>
        <div className="min-w-0 flex-1 pt-2">
          <p className={`break-words ${item.done ? 'text-gray-500 line-through' : ''}`}>{item.title}</p>
          <p className={`text-sm ${item.overdue ? 'font-semibold text-red-700' : 'text-gray-600'}`}>
            {item.due_on}
            {item.overdue && <span className="ml-2 rounded bg-red-100 px-1">期限切れ</span>}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-1 pl-8">
        <form action={move}>
          <input type="hidden" name="id" value={item.id} />
          <input type="hidden" name="certification_id" value={certId} />
          <input type="hidden" name="dir" value="up" />
          <button type="submit" disabled={isFirst || movePending} aria-label="上へ" className={small}>↑</button>
        </form>
        <form action={move}>
          <input type="hidden" name="id" value={item.id} />
          <input type="hidden" name="certification_id" value={certId} />
          <input type="hidden" name="dir" value="down" />
          <button type="submit" disabled={isLast || movePending} aria-label="下へ" className={small}>↓</button>
        </form>
        <button type="button" onClick={() => setEditing(true)} className={small}>編集</button>
        <form
          action={del}
          onSubmit={(e) => {
            if (!window.confirm('この予定を削除します。よろしいですか？')) e.preventDefault();
          }}
        >
          <input type="hidden" name="id" value={item.id} />
          <button type="submit" disabled={delPending} className={`${small} border-red-600 text-red-600`}>削除</button>
        </form>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </li>
  );
}

function EditForm({ certId, item, onDone }: { certId: string; item: ItemData; onDone: () => void }) {
  const [state, action, pending] = useActionState<PlanState, FormData>(updatePlanItem, {});
  const [title, setTitle] = useState(item.title);
  const [dueOn, setDueOn] = useState(item.due_on);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (state.ok) onDone();
  }, [state, onDone]);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={item.id} />
      <input type="hidden" name="certification_id" value={certId} />
      <input name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} aria-label="やること" className={input} />
      <input name="due_on" type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} aria-label="日付" className={input} />
      {state.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className={primary}>保存</button>
        <button type="button" onClick={onDone} className="rounded border border-gray-300 px-4 py-2">やめる</button>
      </div>
    </form>
  );
}

export function AddPlanItemForm({ certId }: { certId: string }) {
  const [title, setTitle] = useState('');
  const [dueOn, setDueOn] = useState('');
  const [state, action, pending] = useActionState<PlanState, FormData>(async (prev, fd) => {
    const r = await addPlanItem(prev, fd);
    if (r.ok) {
      setTitle('');
      setDueOn('');
    }
    return r;
  }, {});
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="certification_id" value={certId} />
      <input name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="やること" aria-label="やること" className={input} />
      <input name="due_on" type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} aria-label="日付" className={input} />
      {state.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      <button type="submit" disabled={pending} className={primary}>＋ 追加</button>
    </form>
  );
}
