'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { deleteStudyLog, saveStudyLog, type LogState } from '../actions';

const input = 'min-w-0 rounded border border-gray-300 px-3 py-2';
const primary = 'rounded bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50';
const danger = 'rounded border border-red-600 px-3 py-2 text-sm text-red-600 disabled:opacity-50';
const PRESETS = [15, 30, 60, 90];

export type LogFormInitial = {
  id: string;
  certification_id: string;
  studied_on: string;
  minutes: number | null;
  memo: string;
  score: number | null;
  max_score: number | null;
};

export function StudyLogForm({
  certs,
  initial,
}: {
  certs: { id: string; name: string }[];
  initial: LogFormInitial;
}) {
  const [state, action, pending] = useActionState<LogState, FormData>(saveStudyLog, {});
  const [minutes, setMinutes] = useState(initial.minutes === null ? '' : String(initial.minutes));
  const [studiedOn, setStudiedOn] = useState(initial.studied_on);
  const [memo, setMemo] = useState(initial.memo);
  const [score, setScore] = useState(initial.score === null ? '' : String(initial.score));
  const [maxScore, setMaxScore] = useState(initial.max_score === null ? '' : String(initial.max_score));
  const [certId, setCertId] = useState(
    initial.certification_id || (certs.length === 1 ? certs[0].id : ''),
  );
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={initial.id} />
      <div className="flex flex-col gap-1">
        <label htmlFor="certification_id" className="text-sm text-gray-600">資格</label>
        <select
          id="certification_id"
          name="certification_id"
          value={certId}
          onChange={(e) => setCertId(e.target.value)}
          className={input}
        >
          <option value="">選んでください</option>
          {certs.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="studied_on" className="text-sm text-gray-600">日付</label>
        <input id="studied_on" name="studied_on" type="date" value={studiedOn} onChange={(e) => setStudiedOn(e.target.value)} required className={input} />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="minutes" className="text-sm text-gray-600">勉強した時間（分）</label>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMinutes(String(m))}
              aria-pressed={minutes === String(m)}
              className={`rounded border px-3 py-2 text-sm ${
                minutes === String(m) ? 'border-blue-600 bg-blue-50 font-semibold' : 'border-gray-300'
              }`}
            >
              {m}分
            </button>
          ))}
        </div>
        <input
          id="minutes"
          name="minutes"
          type="number"
          inputMode="numeric"
          min={1}
          max={1440}
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
          className={input}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="memo" className="text-sm text-gray-600">メモ（200文字まで）</label>
        <textarea id="memo" name="memo" rows={3} maxLength={200} value={memo} onChange={(e) => setMemo(e.target.value)} className={input} />
      </div>
      <fieldset className="flex flex-col gap-1">
        <legend className="text-sm text-gray-600">模試・過去問の点数（あれば）</legend>
        <div className="flex items-center gap-2">
          <input name="score" type="number" inputMode="numeric" min={0} value={score} onChange={(e) => setScore(e.target.value)} aria-label="得点" className={`${input} w-24`} />
          <span>/</span>
          <input name="max_score" type="number" inputMode="numeric" min={1} value={maxScore} onChange={(e) => setMaxScore(e.target.value)} aria-label="満点" className={`${input} w-24`} />
          <span className="text-sm">点</span>
        </div>
      </fieldset>
      {state.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className={primary}>保存</button>
        <Link href="/progress" className="rounded border border-gray-300 px-4 py-2">やめる</Link>
      </div>
    </form>
  );
}

export function DeleteLogForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<LogState, FormData>(deleteStudyLog, {});
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm('この記録を削除します。よろしいですか？')) e.preventDefault();
      }}
      className="flex flex-col gap-2"
    >
      <input type="hidden" name="id" value={id} />
      <button type="submit" disabled={pending} className={danger}>この記録を削除</button>
      {state.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
    </form>
  );
}
