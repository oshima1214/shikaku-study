'use client';

import { useState } from 'react';
import { deleteStudyLog, saveStudyLog } from '@/app/(student)/progress/actions';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { todayJST } from '@/lib/date';

const PRESETS = [15, 30, 60, 90];

export type LogInitial = {
  id: string;
  certification_id: string;
  studied_on: string;
  minutes: number;
  memo: string | null;
  score: number | null;
  max_score: number | null;
};

const fieldClass =
  'min-h-11 w-full rounded-field bg-ground px-3 text-base text-ink outline-none focus:ring-2 focus:ring-accent';

/** 記録の入力（下から出る画面）。開くたびに key を変えて作り直す前提 */
export function RecordSheet({
  open,
  onClose,
  certs,
  initial,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  certs: { id: string; name: string }[];
  initial: LogInitial | null;
  onDone: (message: string) => void;
}) {
  const [certId, setCertId] = useState(initial?.certification_id ?? (certs.length === 1 ? certs[0].id : ''));
  const [studiedOn, setStudiedOn] = useState(initial?.studied_on ?? todayJST());
  const [minutes, setMinutes] = useState(initial ? String(initial.minutes) : '');
  const [memo, setMemo] = useState(initial?.memo ?? '');
  const [score, setScore] = useState(initial?.score == null ? '' : String(initial.score));
  const [maxScore, setMaxScore] = useState(initial?.max_score == null ? '' : String(initial.max_score));
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const editing = initial !== null;
  const minutesNum = /^\d+$/.test(minutes.trim()) ? Number(minutes.trim()) : 0;

  async function submit() {
    if (pending) return;
    setPending(true);
    setError('');
    const fd = new FormData();
    fd.set('id', initial?.id ?? '');
    fd.set('certification_id', certId);
    fd.set('studied_on', studiedOn);
    fd.set('minutes', minutes);
    fd.set('memo', memo);
    fd.set('score', score);
    fd.set('max_score', maxScore);
    let r: Awaited<ReturnType<typeof saveStudyLog>>;
    try {
      r = await saveStudyLog(fd);
    } catch {
      r = { ok: false, error: '保存できませんでした。もう一度お試しください' };
    } finally {
      setPending(false);
    }
    if (!r.ok) {
      setError(r.error);
      return;
    }
    onDone(editing ? '保存しました' : `${minutesNum}分 を記録しました`);
  }

  async function remove() {
    if (!initial || pending) return;
    if (!window.confirm('この記録を削除します。よろしいですか？')) return;
    setPending(true);
    setError('');
    let r: Awaited<ReturnType<typeof deleteStudyLog>>;
    try {
      r = await deleteStudyLog(initial.id);
    } catch {
      r = { ok: false, error: '削除できませんでした。もう一度お試しください' };
    } finally {
      setPending(false);
    }
    if (!r.ok) {
      setError(r.error);
      return;
    }
    onDone('記録を削除しました');
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={editing ? '記録を直す' : '勉強を記録'}
      leading={<Button variant="plain" onClick={onClose} className="-ml-3">キャンセル</Button>}
      trailing={
        <Button variant="plain" type="submit" form="record-form" disabled={pending} className="-mr-3">
          保存
        </Button>
      }
    >
      <form
        id="record-form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className="flex flex-col gap-4 rounded-list bg-card p-4"
      >
        <div className="flex flex-col gap-1.5">
          {certs.length === 1 ? (
            <>
              <span className="text-[13px] font-semibold text-secondary">資格</span>
              <span className="min-h-11 truncate py-2.5 text-base font-semibold">{certs[0].name}</span>
            </>
          ) : (
            <>
              <label htmlFor="rec-cert" className="text-[13px] font-semibold text-secondary">資格</label>
              <select id="rec-cert" value={certId} onChange={(e) => setCertId(e.target.value)} className={fieldClass}>
                <option value="">選んでください</option>
                {certs.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </>
          )}
        </div>
        <TextField label="日付" type="date" value={studiedOn} onChange={(e) => setStudiedOn(e.target.value)} required />
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold text-secondary">勉強した時間</span>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((m) => {
              const on = minutes === String(m);
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMinutes(String(m))}
                  aria-pressed={on}
                  className={`press min-h-11 min-w-16 rounded-field px-3 text-[15px] font-semibold transition-colors ${
                    on ? 'bg-accent text-white' : 'bg-ground text-ink'
                  }`}
                >
                  {m}分
                </button>
              );
            })}
          </div>
          <TextField
            label="分（直接入力）"
            type="number"
            inputMode="numeric"
            min={1}
            max={1440}
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="rec-memo" className="text-[13px] font-semibold text-secondary">メモ（200文字まで）</label>
          <textarea
            id="rec-memo"
            rows={2}
            maxLength={200}
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            className={`${fieldClass} py-2.5`}
          />
        </div>
        <div className="flex items-end gap-2">
          <TextField label="得点（あれば）" type="number" inputMode="numeric" min={0} value={score} onChange={(e) => setScore(e.target.value)} className="w-full" />
          <span className="pb-3 text-secondary" aria-hidden="true">/</span>
          <TextField label="満点" type="number" inputMode="numeric" min={1} value={maxScore} onChange={(e) => setMaxScore(e.target.value)} className="w-full" />
        </div>
      </form>
      {error && (
        <p role="alert" className="px-1 pt-3 text-sm font-semibold text-alert-text">{error}</p>
      )}
      <div className="flex flex-col gap-1 pt-4">
        <Button type="submit" form="record-form" disabled={pending} className="w-full">
          {minutesNum > 0 ? `${minutesNum}分 を${editing ? '保存' : '記録'}` : editing ? '保存' : '記録する'}
        </Button>
        {editing && (
          <Button variant="destructive" onClick={remove} disabled={pending} className="w-full">
            この記録を削除
          </Button>
        )}
      </div>
    </Sheet>
  );
}
