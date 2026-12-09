'use client';

import Link from 'next/link';
import { startTransition, useOptimistic, useState } from 'react';
import { togglePlanItem } from '@/app/(student)/schedule/actions';
import { weekStrip, type ScheduleItem, type ScheduleViewModel } from '@/lib/views/student';
import { AddPlanItemRow, CheckCircle } from './ScheduleControls';
import { PlanItemSheet } from './schedule/PlanItemSheet';
import { Card } from './ui/Card';
import { ListGroup } from './ui/ListGroup';
import { SegmentedControl } from './ui/SegmentedControl';
import { useToast } from './ui/Toast';

type Cert = ScheduleViewModel['certs'][number];

function examText(days: number | null): string {
  if (days === null) return '試験日は未定';
  if (days > 0) return `試験まであと ${days} 日`;
  if (days === 0) return '試験は今日です';
  return '試験日は過ぎました';
}

function dueLabel(d: string): string {
  return `${Number(d.slice(5, 7))}月${Number(d.slice(8, 10))}日`;
}

function ReadOnlyItem({ i }: { i: ScheduleItem }) {
  return (
    <div className="flex min-h-11 items-center gap-3 px-4 py-2">
      <span
        role="img"
        aria-label={i.done ? '完了' : '未完了'}
        className={`inline-flex size-[26px] shrink-0 items-center justify-center rounded-full border-2 ${
          i.done ? 'border-ok bg-ok' : 'border-disabled'
        }`}
      >
        {i.done && (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12.5l4.5 4.5L19 7" />
          </svg>
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className={`truncate text-base ${i.done ? 'text-secondary line-through' : ''}`}>{i.title}</p>
        <p className={`text-[13px] font-semibold ${i.overdue ? 'text-alert-text' : 'text-secondary'}`}>
          {dueLabel(i.due_on)}
          {i.overdue && <span className="ml-2 rounded-full bg-alert-soft px-2 py-0.5">期限切れ</span>}
        </p>
      </div>
    </div>
  );
}

function CertCard({ cert, today, readOnly }: { cert: Cert; today: string; readOnly: boolean }) {
  const toast = useToast();
  const [opt, setOpt] = useOptimistic<Record<string, boolean>, { id: string; done: boolean }>(
    {},
    (s, a) => ({ ...s, [a.id]: a.done }),
  );
  const [fresh, setFresh] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ key: number; id: string } | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const items = cert.items.map((i) => ({ ...i, done: opt[i.id] ?? i.done }));
  const doneCount = items.filter((i) => i.done).length;
  const pct = items.length === 0 ? 0 : Math.round((doneCount / items.length) * 100);
  const week = weekStrip(today, items);
  const sheetIndex = sheet ? items.findIndex((i) => i.id === sheet.id) : -1;

  function toggle(id: string, done: boolean) {
    setFresh(id);
    startTransition(async () => {
      setOpt({ id, done });
      try {
        const r = await togglePlanItem(id, done);
        if (!r.ok) toast.show(r.error, { kind: 'error' });
      } catch {
        toast.show('保存できませんでした。もう一度お試しください', { kind: 'error' });
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {toast.node}
      <div className="px-4">
        <Card>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="min-w-0 truncate text-[17px] font-bold">{cert.name}</h2>
            <p className="shrink-0 text-[13px] font-semibold text-secondary">
              {doneCount} / {items.length} 完了
            </p>
          </div>
          <div
            className="mt-3 h-2 overflow-hidden rounded-full bg-ground"
            role="progressbar"
            aria-label="完了した予定"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#0A84FF] to-[#5E5CE6] transition-[width] duration-500 ease-[cubic-bezier(.2,.8,.2,1)]"
              style={{ width: `${pct}%` }}
            />
          </div>
          <ol className="mt-4 grid grid-cols-7 gap-1 text-center" aria-label="今週">
            {week.map((d) => (
              <li key={d.date} className="flex flex-col items-center gap-1">
                <span className="text-xs text-secondary">{d.weekday}</span>
                <span
                  className={`flex size-8 items-center justify-center rounded-full text-[15px] font-semibold ${
                    d.today ? 'bg-accent text-white' : ''
                  }`}
                  aria-current={d.today ? 'date' : undefined}
                >
                  {d.day}
                </span>
                <span
                  className={`size-1.5 rounded-full ${d.hasItem ? 'bg-accent' : 'bg-transparent'}`}
                  aria-label={d.hasItem ? '予定あり' : undefined}
                />
              </li>
            ))}
          </ol>
          {cert.overdueCount > 0 && (
            <p className="mt-3 text-[13px] font-semibold text-alert-text">
              期限切れが {cert.overdueCount} 件あります
            </p>
          )}
        </Card>
      </div>

      <ListGroup title="やること">
        {items.length === 0 && (
          <p className="px-4 py-3 text-[15px] text-secondary">まだ予定がありません</p>
        )}
        {items.map((i) =>
          readOnly ? (
            <ReadOnlyItem key={i.id} i={i} />
          ) : (
            <div key={i.id} className="flex min-h-11 items-center">
              <button
                type="button"
                role="checkbox"
                aria-checked={i.done}
                aria-label={`${i.title} を終えた`}
                onClick={() => toggle(i.id, !i.done)}
                className="press flex min-h-11 min-w-11 shrink-0 items-center justify-center pl-2"
              >
                <CheckCircle done={i.done} fresh={fresh === i.id} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSheet((s) => ({ key: (s?.key ?? 0) + 1, id: i.id }));
                  setSheetOpen(true);
                }}
                className="flex min-h-11 min-w-0 flex-1 flex-col items-start justify-center py-2 pl-1 pr-4 text-left"
              >
                <span
                  className={`w-full truncate text-base transition-colors duration-300 ${
                    i.done ? 'text-secondary line-through' : ''
                  }`}
                >
                  {i.title}
                  <span className="sr-only">を編集</span>
                </span>
                <span className={`text-[13px] font-semibold ${i.overdue ? 'text-alert-text' : 'text-secondary'}`}>
                  {i.overdue && <span aria-hidden="true" className="mr-1.5 inline-block size-2 rounded-full bg-alert align-baseline" />}
                  {dueLabel(i.due_on)}
                  {i.overdue && <span className="ml-2 rounded-full bg-alert-soft px-2 py-0.5">期限切れ</span>}
                </span>
              </button>
            </div>
          ),
        )}
        {!readOnly && <AddPlanItemRow certId={cert.id} onAdded={toast.show} />}
      </ListGroup>

      {!readOnly && sheet && sheetIndex >= 0 && (
        <PlanItemSheet
          key={sheet.key}
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          certId={cert.id}
          item={items[sheetIndex]}
          isFirst={sheetIndex === 0}
          isLast={sheetIndex === items.length - 1}
          onDone={(message) => {
            setSheetOpen(false);
            toast.show(message);
          }}
        />
      )}

      {cert.examDate && (
        <p className="px-5 text-[13px] font-semibold text-secondary">
          試験日 {dueLabel(cert.examDate)}（{examText(cert.daysUntilExam)}）
        </p>
      )}
    </div>
  );
}

export function ScheduleView({
  model,
  readOnly,
  today,
}: {
  model: ScheduleViewModel;
  readOnly: boolean;
  today: string;
}) {
  const [selected, setSelected] = useState(model.certs[0]?.id ?? '');
  const current = model.certs.find((c) => c.id === selected) ?? model.certs[0];
  const options = model.certs.map((c) => ({ value: c.id, label: c.name }));

  return (
    <div className="flex flex-col gap-4 pb-8">
      {model.empty &&
        (readOnly ? (
          <p className="px-4 text-secondary">資格はまだ登録されていません</p>
        ) : (
          <div className="px-4">
            <Card>
              <Link href="/settings" className="font-semibold underline">
                まず資格を登録しよう
              </Link>
            </Card>
          </div>
        ))}

      {model.certs.length === 2 && (
        <div className="px-4">
          <SegmentedControl options={options} value={current.id} onChange={setSelected} ariaLabel="資格を選ぶ" />
        </div>
      )}
      {model.certs.length >= 3 && (
        <div role="group" aria-label="資格を選ぶ" className="flex gap-2 overflow-x-auto px-4 pb-1">
          {model.certs.map((c) => {
            const on = c.id === current.id;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => setSelected(c.id)}
                className={`press min-h-11 max-w-[60vw] shrink-0 truncate rounded-full px-4 text-[15px] font-semibold transition-colors ${
                  on ? 'bg-accent text-white' : 'bg-card text-ink'
                }`}
              >
                {c.name}
              </button>
            );
          })}
        </div>
      )}

      {current && <CertCard key={current.id} cert={current} today={today} readOnly={readOnly} />}

      {model.endedCerts.length > 0 && (
        <section className="flex flex-col gap-3 px-4">
          <h2 className="text-[13px] font-semibold text-secondary">終了した資格</h2>
          {model.endedCerts.map((c) => (
            <details key={c.id} className="rounded-list bg-card">
              <summary className="min-h-11 cursor-pointer px-4 py-3 font-semibold"><span className="block truncate">{c.name}</span></summary>
              {c.items.length === 0 ? (
                <p className="px-4 pb-3 text-sm text-secondary">予定はありませんでした</p>
              ) : (
                <div className="pb-2">
                  {c.items.map((i) => (
                    <ReadOnlyItem key={i.id} i={i} />
                  ))}
                </div>
              )}
            </details>
          ))}
        </section>
      )}
    </div>
  );
}
