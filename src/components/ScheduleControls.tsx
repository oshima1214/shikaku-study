'use client';

import { useState } from 'react';
import { addPlanItem } from '@/app/(student)/schedule/actions';
import { Icon } from '@/components/ui/Icon';
import type { PlanItemData } from './schedule/PlanItemSheet';

export type ItemData = PlanItemData;

/** 丸いチェック。押すと緑で塗られ、チェックが描かれ、少し拡大する */
export function CheckCircle({ done, fresh }: { done: boolean; fresh: boolean }) {
  return (
    <span
      className={`inline-flex size-[26px] items-center justify-center rounded-full border-2 transition-all duration-300 ${
        done ? 'scale-110 border-ok bg-ok' : 'border-disabled bg-transparent'
      } ${done && fresh ? 'anim-pop' : ''}`}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {done && <path d="M5 12.5l4.5 4.5L19 7" className={fresh ? 'anim-check' : ''} style={{ ['--len' as string]: 22, strokeDasharray: 22 }} />}
      </svg>
    </span>
  );
}

/** 最後の行: ＋アイコン、やること、日付、追加ボタン */
export function AddPlanItemRow({ certId, onAdded }: { certId: string; onAdded: (message: string) => void }) {
  const [title, setTitle] = useState('');
  const [dueOn, setDueOn] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit() {
    if (pending) return;
    setPending(true);
    setError('');
    let r: Awaited<ReturnType<typeof addPlanItem>>;
    try {
      r = await addPlanItem(certId, dueOn, title);
    } catch {
      r = { ok: false, error: '保存できませんでした。もう一度お試しください' };
    } finally {
      setPending(false);
    }
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setTitle('');
    setDueOn('');
    onAdded('予定を追加しました');
  }

  const field = 'min-h-11 min-w-0 rounded-field bg-ground px-3 text-base text-ink outline-none placeholder:text-secondary focus:ring-2 focus:ring-accent';
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className="flex flex-col gap-2 px-4 py-3"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-[26px] shrink-0 items-center justify-center text-accent">
          <Icon name="plus" size={22} />
        </span>
        <label htmlFor={`add-title-${certId}`} className="sr-only">
          やること
        </label>
        <input
          id={`add-title-${certId}`}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={100}
          placeholder="やることを追加"
          className={`${field} flex-1`}
        />
      </div>
      <div className="flex items-center gap-2 pl-[38px]">
        <label htmlFor={`add-due-${certId}`} className="sr-only">
          日付
        </label>
        <input
          id={`add-due-${certId}`}
          type="date"
          value={dueOn}
          onChange={(e) => setDueOn(e.target.value)}
          required
          className={`${field} min-w-0 flex-1`}
        />
        <button
          type="submit"
          disabled={pending}
          className="press min-h-11 shrink-0 rounded-field bg-accent px-4 text-[15px] font-semibold text-white hover:bg-accent-pressed disabled:bg-disabled"
        >
          追加
        </button>
      </div>
      {error && <p role="alert" className="pl-[38px] text-sm font-semibold text-alert-text">{error}</p>}
    </form>
  );
}
