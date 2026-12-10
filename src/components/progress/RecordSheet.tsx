'use client';

import { useState } from 'react';
import { deleteStudyLog, saveStudyLog } from '@/app/(student)/progress/actions';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { groupUnitsBySection, UNIT_STATUS_LABELS } from '@/lib/coverage/coverage';
import { todayJST } from '@/lib/date';
import { statusStyle } from '../coverage/status';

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

export type RecordUnit = { id: string; section: string | null; title: string; status: number; position: number };
export type RecordCert = { id: string; name: string; units: RecordUnit[] };

const ADVANCE_OPTIONS = [1, 2, 3] as const;

const fieldClass =
  'min-h-11 w-full rounded-field bg-ground px-3 text-base text-ink outline-none focus:ring-2 focus:ring-accent';

/** 記録の入力（下から出る画面）。開くたびに key を変えて作り直す前提 */
export function RecordSheet({
  open,
  onClose,
  certs,
  initial,
  preset,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  certs: RecordCert[];
  initial: LogInitial | null;
  /** 新しい記録の初期値（ホームのタイマーから開くとき） */
  preset?: { minutes: number; studied_on: string };
  onDone: (message: string) => void;
}) {
  const [certId, setCertId] = useState(initial?.certification_id ?? (certs.length === 1 ? certs[0].id : ''));
  const [studiedOn, setStudiedOn] = useState(initial?.studied_on ?? preset?.studied_on ?? todayJST());
  const [minutes, setMinutes] = useState(initial ? String(initial.minutes) : preset ? String(preset.minutes) : '');
  const [memo, setMemo] = useState(initial?.memo ?? '');
  const [score, setScore] = useState(initial?.score == null ? '' : String(initial.score));
  const [maxScore, setMaxScore] = useState(initial?.max_score == null ? '' : String(initial.max_score));
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  // 進んだ単元（新しい記録のときだけ）。初めはたたんでおく
  const [unitsOpen, setUnitsOpen] = useState(false);
  const [unitIds, setUnitIds] = useState<string[]>([]);
  const [unitStatus, setUnitStatus] = useState<1 | 2 | 3>(1);

  const editing = initial !== null;
  const certUnits = certs.find((c) => c.id === certId)?.units ?? [];
  const showUnits = !editing && certUnits.length > 0;

  function chooseCert(id: string) {
    setCertId(id);
    // 資格を変えたら、選んだ単元は空に戻す（ほかの資格の単元は使えない）
    setUnitIds([]);
  }

  function toggleUnit(id: string) {
    setUnitIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }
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
    if (showUnits && unitIds.length > 0) {
      fd.set('unit_ids', unitIds.join(','));
      fd.set('unit_status', String(unitStatus));
    }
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
    if (r.warning) {
      onDone(r.warning);
      return;
    }
    // 実際に進んだ数で知らせる（もう先まで進んでいた単元は変わらない）
    const advanced =
      r.advanced === undefined ? '' : r.advanced > 0 ? `（単元 ${r.advanced}つを進めました）` : '（選んだ単元はもう先まで進んでいました）';
    onDone(editing ? '保存しました' : `${minutesNum}分 を記録しました${advanced}`);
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
              <select id="rec-cert" value={certId} onChange={(e) => chooseCert(e.target.value)} className={fieldClass}>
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
        {showUnits && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setUnitsOpen((v) => !v)}
              aria-expanded={unitsOpen}
              aria-controls="rec-units"
              className="flex min-h-11 items-center justify-between gap-2 rounded-field bg-ground px-3 text-left text-[15px] font-semibold"
            >
              <span>
                進んだ単元を選ぶ（任意）
                {unitIds.length > 0 && <span className="ml-1 text-accent">{unitIds.length}つ</span>}
              </span>
              <Icon name="chevronRight" size={16} strokeWidth={2.5} className={`shrink-0 text-secondary transition-transform ${unitsOpen ? 'rotate-90' : ''}`} />
            </button>
            {unitsOpen && (
              <div id="rec-units" className="flex flex-col gap-3">
                <fieldset className="flex flex-col gap-1.5">
                  <legend className="pb-1.5 text-[13px] font-semibold text-secondary">どこまで進んだ？</legend>
                  <div className="flex flex-wrap gap-2">
                    {ADVANCE_OPTIONS.map((st) => {
                      const on = unitStatus === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setUnitStatus(st)}
                          aria-pressed={on}
                          className={`press min-h-11 rounded-field px-3 text-[15px] font-semibold transition-colors ${
                            on ? 'bg-accent text-white' : 'bg-ground text-ink'
                          }`}
                        >
                          {UNIT_STATUS_LABELS[st]}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-secondary">今より下がることはありません</p>
                </fieldset>
                <div className="flex max-h-72 flex-col gap-3 overflow-y-auto rounded-field bg-ground p-2">
                  {groupUnitsBySection(certUnits).map((g) => (
                    <fieldset key={g.section === null ? '__none' : `s:${g.section}`} className="flex flex-col">
                      {g.section !== null && (
                        <legend className="px-2 pb-1 text-xs font-semibold text-secondary">{g.section}</legend>
                      )}
                      {g.units.map((u) => {
                        const st = statusStyle(u.status);
                        return (
                          <label key={u.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-field px-2 py-1.5 active:bg-card">
                            <input
                              type="checkbox"
                              checked={unitIds.includes(u.id)}
                              onChange={() => toggleUnit(u.id)}
                              className="size-5 shrink-0 accent-[var(--color-accent)]"
                            />
                            <span className="min-w-0 flex-1 break-words text-[15px]">{u.title}</span>
                            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${st.pill}`}>{st.label}</span>
                          </label>
                        );
                      })}
                    </fieldset>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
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
