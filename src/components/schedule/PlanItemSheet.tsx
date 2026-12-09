'use client';

import { useState } from 'react';
import { deletePlanItem, movePlanItem, updatePlanItem } from '@/app/(student)/schedule/actions';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';

export type PlanItemData = { id: string; due_on: string; title: string; done: boolean; overdue: boolean };

/** 予定の編集（下から出る画面）。開くたびに key を変えて作り直す前提 */
export function PlanItemSheet({
  open,
  onClose,
  certId,
  item,
  isFirst,
  isLast,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  certId: string;
  item: PlanItemData;
  isFirst: boolean;
  isLast: boolean;
  onDone: (message: string) => void;
}) {
  const [title, setTitle] = useState(item.title);
  const [dueOn, setDueOn] = useState(item.due_on);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function run(fn: () => Promise<{ ok: true } | { ok: false; error: string }>, message: string) {
    if (pending) return;
    setPending(true);
    setError('');
    let r: { ok: true } | { ok: false; error: string };
    try {
      r = await fn();
    } catch {
      r = { ok: false, error: '保存できませんでした。もう一度お試しください' };
    } finally {
      setPending(false);
    }
    if (!r.ok) {
      setError(r.error);
      return;
    }
    onDone(message);
  }

  function remove() {
    if (!window.confirm('この予定を削除します。よろしいですか？')) return;
    void run(() => deletePlanItem(item.id), '予定を削除しました');
  }

  const arrow =
    'press inline-flex size-11 items-center justify-center rounded-field bg-ground text-ink disabled:text-disabled';

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="予定を直す"
      leading={<Button variant="plain" onClick={onClose} className="-ml-3">キャンセル</Button>}
      trailing={
        <Button variant="plain" type="submit" form="plan-form" disabled={pending} className="-mr-3">
          保存
        </Button>
      }
    >
      <form
        id="plan-form"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => updatePlanItem(item.id, certId, dueOn, title), '保存しました');
        }}
        className="flex flex-col gap-4 rounded-list bg-card p-4"
      >
        <TextField label="やること" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} />
        <TextField label="日付" type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} required />
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-semibold text-secondary">並べ替え</span>
          <div className="flex gap-2">
            <button
              type="button"
              aria-label="上へ"
              disabled={isFirst || pending}
              onClick={() => void run(() => movePlanItem(item.id, certId, 'up'), '上へ動かしました')}
              className={arrow}
            >
              <Icon name="arrowUp" size={20} />
            </button>
            <button
              type="button"
              aria-label="下へ"
              disabled={isLast || pending}
              onClick={() => void run(() => movePlanItem(item.id, certId, 'down'), '下へ動かしました')}
              className={arrow}
            >
              <Icon name="arrowUp" size={20} className="rotate-180" />
            </button>
          </div>
        </div>
      </form>
      {error && (
        <p role="alert" className="px-1 pt-3 text-sm font-semibold text-alert-text">{error}</p>
      )}
      <div className="flex flex-col gap-1 pt-4">
        <Button type="submit" form="plan-form" disabled={pending} className="w-full">保存</Button>
        <Button variant="destructive" onClick={remove} disabled={pending} className="w-full">
          この予定を削除
        </Button>
      </div>
    </Sheet>
  );
}
