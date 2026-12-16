'use client';

import Link from 'next/link';
import { useState } from 'react';
import { generateSchedule, toggleScheduleTask } from '@/app/(student)/schedule/ai-actions';
import { dayState, monthGrid, scheduleSummary, tasksOn, weekOf, type DayState, type ScheduleTask } from '@/lib/schedule/view';
import { setExamDate } from '@/app/(student)/settings/actions';
import { AddCertButton } from '../certs/AddCertButton';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Icon } from '../ui/Icon';
import { useToast } from '../ui/Toast';

export type ScheduleCert = { id: string; name: string; examDate: string | null };

const DAY_STYLE: Record<DayState, string> = {
  done: 'bg-[#34c759] text-white',
  partial: 'bg-[#ffcc00] text-[#3c2f00]',
  missed: 'bg-[#ffe5e3] text-alert-text',
  planned: 'bg-[#d6e9ff] text-[#004c99]',
  none: 'text-ink',
};
const LEGEND: { state: DayState; label: string }[] = [
  { state: 'done', label: '全部やった' },
  { state: 'partial', label: '一部' },
  { state: 'missed', label: 'やらなかった' },
  { state: 'planned', label: '予定' },
];
const WEEK = ['日', '月', '火', '水', '木', '金', '土'];

function md(day: string): string {
  const [, m, d] = day.split('-').map(Number);
  return `${m}/${d}`;
}
function shiftDay(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}
function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** 試験日を決める・変える。試験日がないときは入力欄をすぐ出し、あるときは「変える」を押すと出す */
function ExamDateEditor({ certId, current, today }: { certId: string; current: string | null; today: string }) {
  const [editing, setEditing] = useState(current === null);
  const [value, setValue] = useState(current ?? '');
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function save() {
    if (pending) return;
    setPending(true);
    setError(undefined);
    try {
      const r = await setExamDate(certId, value);
      if (r.error) setError(r.error);
      else setEditing(false);
    } catch {
      setError('保存できませんでした。もう一度お試しください');
    } finally {
      setPending(false);
    }
  }

  if (!editing) {
    return (
      <button type="button" onClick={() => setEditing(true)} className="self-end text-sm font-semibold text-accent">
        試験日を変える
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-1.5">
      <label className="flex items-center gap-2">
        <span className="shrink-0 text-[13px] font-semibold text-secondary">試験日</span>
        <input
          type="date"
          min={today}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="min-h-11 min-w-0 flex-1 rounded-field bg-ground px-3 text-base outline-none focus:ring-2 focus:ring-accent"
        />
        <Button className="shrink-0 !min-h-11 !px-4 !text-base" disabled={pending || value === ''} onClick={() => void save()}>
          決める
        </Button>
      </label>
      {error && <p role="alert" className="text-sm font-semibold text-alert-text">{error}</p>}
      {current !== null && (
        <button
          type="button"
          onClick={() => {
            setEditing(false);
            setValue(current);
            setError(undefined);
          }}
          className="self-end text-sm font-semibold text-secondary"
        >
          キャンセル
        </button>
      )}
    </div>
  );
}

export function AiScheduleView({
  certs,
  selectedId,
  hrefBase,
  unitsHref,
  scheduleExamDate,
  hasUnits,
  tasks: initialTasks,
  totals,
  today,
  remaining,
  readOnly,
}: {
  certs: ScheduleCert[];
  selectedId: string | null;
  /** 資格を切り替えるリンクの頭（?cert= をつなぐ） */
  hrefBase: string;
  /** 範囲の一覧の画面（生徒だけ） */
  unitsHref: string | null;
  /** スケジュールを組んだときの試験日。まだ組んでいなければ null */
  scheduleExamDate: string | null;
  hasUnits: boolean;
  /** カレンダーに出すやること（120日前から） */
  tasks: ScheduleTask[];
  /** スケジュール全体のチェックした数と全体の数（データベースで数えたもの） */
  totals: { done: number; total: number };
  today: string;
  /** 今日 AI にお願いできる残りの回数（読めなければ null） */
  remaining: number | null;
  readOnly: boolean;
}) {
  const toast = useToast();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [calView, setCalView] = useState<'week' | 'month'>('week');
  const [weekAnchor, setWeekAnchor] = useState(today);
  const [selectedDay, setSelectedDay] = useState(today);
  const [overrides, setOverrides] = useState<Record<string, string | null>>({});
  const [generating, setGenerating] = useState(false);

  const cert = certs.find((c) => c.id === selectedId) ?? null;
  if (!cert) {
    return (
      <div className="px-4">
        <Card className="flex flex-col gap-3">
          <p className="text-secondary">{readOnly ? '資格はまだ登録されていません' : '資格を登録すると、ここで勉強のスケジュールが立てられます'}</p>
          {!readOnly && <AddCertButton className="w-full" />}
        </Card>
      </div>
    );
  }

  // チェックはすぐ画面に出す（保存できなければ戻す）
  const tasks = initialTasks.map((t) => (t.id in overrides ? { ...t, done_at: overrides[t.id] } : t));
  const base = scheduleSummary(tasks, today, cert.examDate);
  // ゲージは全体の数に、まだ画面だけのチェックの増減を足す
  const delta = initialTasks.reduce(
    (d, t) => (t.id in overrides ? d + (overrides[t.id] !== null ? 1 : 0) - (t.done_at !== null ? 1 : 0) : d),
    0,
  );
  const done = Math.max(0, Math.min(totals.total, totals.done + delta));
  const summary = {
    ...base,
    done,
    total: totals.total,
    percent: totals.total === 0 ? 0 : Math.round((done / totals.total) * 100),
  };
  const hasSchedule = scheduleExamDate !== null;
  const examChanged = hasSchedule && cert.examDate !== scheduleExamDate;
  const dayTasks = tasksOn(tasks, selectedDay);

  async function toggle(t: ScheduleTask) {
    const next = t.done_at === null ? new Date().toISOString() : null;
    setOverrides((o) => ({ ...o, [t.id]: next }));
    try {
      const r = await toggleScheduleTask(t.id, next !== null);
      if (!r.ok) throw new Error(r.error);
    } catch {
      setOverrides((o) => ({ ...o, [t.id]: t.done_at }));
      toast.show('保存できませんでした。もう一度お試しください', { kind: 'error' });
    }
  }

  async function generate() {
    if (generating || !cert) return;
    if (hasSchedule && !window.confirm('今日から試験日までのやることを組み直します。チェックした記録は残ります')) return;
    setGenerating(true);
    try {
      const r = await generateSchedule(cert.id);
      if (r.ok) {
        setOverrides({});
        toast.show(hasSchedule ? 'スケジュールを組み直しました' : 'スケジュールができました');
      } else toast.show(r.error, { kind: 'error' });
    } catch {
      toast.show('うまく組めませんでした。もう一度押してください', { kind: 'error' });
    } finally {
      setGenerating(false);
    }
  }

  const canPlan = cert.examDate !== null && summary.daysLeft !== null && summary.daysLeft > 0 && hasUnits;

  return (
    <div className="flex flex-col gap-4 pb-8">
      {toast.node}

      {certs.length > 1 && (
        <nav aria-label="資格を選ぶ" className="flex gap-2 overflow-x-auto px-4 pb-1">
          {certs.map((c) => (
            <Link
              key={c.id}
              href={`${hrefBase}?cert=${c.id}`}
              aria-current={c.id === cert.id ? 'page' : undefined}
              className={`press shrink-0 rounded-full px-3.5 py-2 text-sm font-semibold ${
                c.id === cert.id ? 'bg-accent text-white' : 'bg-card text-ink'
              }`}
            >
              {c.name}
            </Link>
          ))}
        </nav>
      )}

      {/* カウントダウンと全体の進み具合 */}
      <div className="px-4">
        <Card className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="min-w-0 truncate text-[17px] font-bold">{cert.name}</h2>
            {summary.daysLeft !== null && summary.daysLeft >= 0 && cert.examDate && (
              <span className="shrink-0 text-right">
                <span className="text-xs font-semibold text-secondary">試験まで あと</span>
                <span className="text-[28px] leading-none font-extrabold text-accent"> {summary.daysLeft}</span>
                <span className="text-sm font-semibold">日</span>
                <span className="ml-1 text-xs text-secondary">（{md(cert.examDate)}）</span>
              </span>
            )}
          </div>
          {!readOnly && cert.examDate && <ExamDateEditor key={`${cert.id}-${cert.examDate}`} certId={cert.id} current={cert.examDate} today={today} />}
          {hasSchedule && (
            <>
              <div
                role="progressbar"
                aria-label="スケジュールの進み具合"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={summary.percent}
                className="h-3 overflow-hidden rounded-full bg-separator"
              >
                <div className="anim-bar h-full rounded-full bg-accent" style={{ width: `${summary.percent}%` }} />
              </div>
              <p className="text-xs text-secondary">
                全体の予定 {summary.percent}%（{summary.done} / {summary.total}）
              </p>
            </>
          )}
          {!cert.examDate && (
            <>
              <p className="text-sm text-secondary">試験日を決めると、AI がスケジュールを組みます</p>
              {!readOnly && <ExamDateEditor key={`${cert.id}-none`} certId={cert.id} current={null} today={today} />}
            </>
          )}
          {cert.examDate && summary.daysLeft !== null && summary.daysLeft <= 0 && (
            <p className="text-sm text-secondary">{summary.daysLeft === 0 ? '試験は今日です。がんばって！' : '試験日は過ぎました'}</p>
          )}
          {cert.examDate && !hasUnits && !readOnly && (
            <p className="text-sm text-secondary">
              AI が単元を割り振るので、{' '}
              {unitsHref ? (
                <Link href={unitsHref} className="font-semibold text-accent underline">
                  先に範囲の一覧を作ろう
                </Link>
              ) : (
                '先に範囲の一覧を作ろう'
              )}
            </p>
          )}
          {examChanged && <p className="text-sm font-semibold text-alert-text">試験日が変わりました。組み直してください</p>}
        </Card>
      </div>

      {hasSchedule && (
        <>
          {/* その日のやること */}
          <section aria-labelledby="day-tasks" className="px-4">
            <h2 id="day-tasks" className="px-4 pb-1.5 text-[13px] font-semibold text-secondary">
              {selectedDay === today ? `今日やること（${md(today)}）` : `${md(selectedDay)} にやること`}
            </h2>
            <div className="overflow-hidden rounded-list bg-card">
              {dayTasks.length === 0 ? (
                <p className="px-4 py-3 text-sm text-secondary">
                  {selectedDay === today ? '今日はお休みの日です' : 'この日のやることはありません'}
                </p>
              ) : (
                dayTasks.map((t) => (
                  <label
                    key={t.id}
                    className={`flex min-h-11 items-center gap-3 border-b-[0.5px] border-separator px-4 py-2.5 last:border-b-0 ${readOnly ? '' : 'cursor-pointer'}`}
                  >
                    <input
                      type="checkbox"
                      checked={t.done_at !== null}
                      disabled={readOnly}
                      onChange={() => void toggle(t)}
                      className="size-5 shrink-0 accent-[var(--color-accent)]"
                    />
                    <span className={`min-w-0 flex-1 break-words ${t.done_at !== null ? 'text-secondary line-through' : ''}`}>{t.title}</span>
                  </label>
                ))
              )}
            </div>
          </section>

          {/* カレンダー（初めは週、「月で見る」で月） */}
          <div className="px-4">
            <Card className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => (calView === 'week' ? setWeekAnchor((d) => shiftDay(d, -7)) : setMonth((m) => shiftMonth(m, -1)))}
                  aria-label={calView === 'week' ? '前の週' : '前の月'}
                  className="press flex size-11 items-center justify-center rounded-full"
                >
                  <Icon name="chevronRight" size={18} strokeWidth={2.5} className="rotate-180" />
                </button>
                <span className="flex flex-col items-center">
                  <span className="font-bold">
                    {calView === 'week'
                      ? `${md(weekOf(weekAnchor)[0])}〜${md(weekOf(weekAnchor)[6])}`
                      : `${Number(month.slice(0, 4))}年${Number(month.slice(5))}月`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (calView === 'week') setMonth(weekAnchor.slice(0, 7));
                      else setWeekAnchor(selectedDay);
                      setCalView((v) => (v === 'week' ? 'month' : 'week'));
                    }}
                    className="min-h-8 text-xs font-semibold text-accent"
                  >
                    {calView === 'week' ? '月で見る' : '週で見る'}
                  </button>
                </span>
                <button
                  type="button"
                  onClick={() => (calView === 'week' ? setWeekAnchor((d) => shiftDay(d, 7)) : setMonth((m) => shiftMonth(m, 1)))}
                  aria-label={calView === 'week' ? '次の週' : '次の月'}
                  className="press flex size-11 items-center justify-center rounded-full"
                >
                  <Icon name="chevronRight" size={18} strokeWidth={2.5} />
                </button>
              </div>
              <table className="w-full table-fixed text-center text-sm">
                <thead>
                  <tr>
                    {WEEK.map((w, i) => (
                      <th key={w} className={`pb-1 text-xs font-semibold ${i === 0 ? 'text-alert-text' : i === 6 ? 'text-accent' : 'text-secondary'}`}>
                        {w}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(calView === 'week' ? [weekOf(weekAnchor)] : monthGrid(month)).map((week, wi) => (
                    <tr key={wi}>
                      {week.map((day, di) => {
                        if (!day) return <td key={di} />;
                        const state = dayState(tasks, day, today);
                        const isExam = day === cert.examDate;
                        const isToday = day === today;
                        const selected = day === selectedDay;
                        return (
                          <td key={day} className="p-0.5">
                            <button
                              type="button"
                              onClick={() => setSelectedDay(day)}
                              aria-pressed={selected}
                              aria-label={`${md(day)}${isExam ? ' 試験日' : ''}`}
                              className={`flex aspect-square w-full items-center justify-center rounded-full text-[13px] font-semibold ${DAY_STYLE[state]} ${
                                isToday ? 'ring-2 ring-ink' : ''
                              } ${selected && !isToday ? 'ring-2 ring-accent' : ''}`}
                            >
                              {isExam ? '🎯' : Number(day.slice(8))}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              <ul className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-[11px] text-secondary">
                {LEGEND.map((l) => (
                  <li key={l.state} className="flex items-center gap-1">
                    <span className={`size-2.5 rounded-full ${DAY_STYLE[l.state]}`} aria-hidden />
                    {l.label}
                  </li>
                ))}
                <li>🎯 試験日</li>
              </ul>
            </Card>
          </div>

        </>
      )}

      {!readOnly && canPlan && (
        <div className="flex flex-col gap-1 px-4">
          <Button className="w-full" disabled={generating} onClick={() => void generate()}>
            {generating ? 'AI がスケジュールを考えています…' : hasSchedule ? 'スケジュールを組み直す' : 'AI にスケジュールを組んでもらう'}
          </Button>
          {remaining !== null && <p className="text-center text-xs text-secondary">AI にお願いできるのは、あと {remaining} 回（今日）</p>}
        </div>
      )}
    </div>
  );
}
