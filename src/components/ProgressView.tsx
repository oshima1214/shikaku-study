'use client';

import Link from 'next/link';
import { useState } from 'react';
import { formatMinutes } from '@/lib/progress';
import { buildRings } from '@/lib/views/rings';
import type { ProgressViewModel } from '@/lib/views/student';
import { ProgressRings } from './ProgressRings';
import { RecordSheet, type LogInitial } from './progress/RecordSheet';
import { Sparkline } from './Sparkline';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { Icon } from './ui/Icon';
import { ListGroup, ListRow } from './ui/ListGroup';
import { stagger } from './ui/motion';
import { useToast } from './ui/Toast';

function monthDay(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return `${m}月${d}日`;
}

function Stat({ label, color, value, goal }: { label: string; color: string; value: string; goal: string }) {
  return (
    <div className="min-w-0">
      <div className="text-xs font-semibold" style={{ color }}>{label}</div>
      <div className="truncate text-xl font-bold">
        {value}
        <span className="text-[13px] font-medium text-secondary"> / {goal}</span>
      </div>
    </div>
  );
}

export function ProgressView({
  model,
  readOnly,
  goalMinutes,
}: {
  model: ProgressViewModel;
  readOnly: boolean;
  goalMinutes: number;
}) {
  const [sheet, setSheet] = useState<{ key: number; initial: LogInitial | null } | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const toast = useToast();

  const rings = buildRings({
    weekMinutes: model.weekMinutesAll,
    goalMinutes,
    streakDays: model.streakDays,
    planDone: model.planDone,
    planTotal: model.planTotal,
  });

  function open(initial: LogInitial | null) {
    setSheet((s) => ({ key: (s?.key ?? 0) + 1, initial }));
    setSheetOpen(true);
  }

  return (
    <div className="flex flex-col gap-4 pb-8">
      {toast.node}
      {model.empty ? (
        <div className="px-4">
          <Card>
            {readOnly ? (
              <p className="text-secondary">資格はまだ登録されていません</p>
            ) : (
              <Link href="/settings" className="font-semibold underline">
                まず資格を登録しよう
              </Link>
            )}
          </Card>
        </div>
      ) : null}

      <div className="anim-rise px-4">
        <Card className="flex items-center gap-5">
          <ProgressRings rings={rings} label="今週の達成状況の輪" />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <Stat label="今週の勉強" color="#C7003A" value={formatMinutes(rings.study.value)} goal={formatMinutes(rings.study.goal)} />
            <Stat label="連続日数" color="#1E7E34" value={`${rings.streak.value}日`} goal={`${rings.streak.goal}日`} />
            <Stat label="予定の達成" color="#0066CC" value={`${rings.plan.value}件`} goal={`${rings.plan.goal}件`} />
          </div>
        </Card>
      </div>

      {model.certs.map((c, i) => {
        const n = c.scores.length;
        const latest = n > 0 ? c.scores[n - 1] : null;
        const diff = n >= 2 ? c.scores[n - 1] - c.scores[n - 2] : null;
        return (
          <div key={c.id} className="anim-rise px-4" style={stagger(i + 1)}>
            <Card as="section" className="flex flex-col gap-3.5 py-[18px]">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-[17px] font-bold">{c.name}</h2>
                  <p className="mt-0.5 text-[13px] text-secondary">
                    {c.examDate ? `試験日 ${monthDay(c.examDate)}` : '試験日は未定'}
                  </p>
                </div>
                {c.daysUntilExam !== null && (
                  <div className="shrink-0 text-right">
                    {c.daysUntilExam >= 0 ? (
                      <>
                        <div className="text-[28px] leading-none font-extrabold tracking-tight text-accent">
                          {c.daysUntilExam}
                          <span className="text-sm font-semibold"> 日</span>
                        </div>
                        <div className="mt-1 text-[11px] font-semibold text-secondary">
                          {c.daysUntilExam === 0 ? '試験は今日' : '試験まで'}
                        </div>
                      </>
                    ) : (
                      <div className="text-[13px] font-semibold text-secondary">試験日は過ぎました</div>
                    )}
                  </div>
                )}
              </div>
              <div className="h-px bg-separator" />
              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-secondary">過去問の点数</div>
                  {latest === null ? (
                    <div className="mt-0.5 text-[13px] text-secondary">まだ点数の記録がありません</div>
                  ) : (
                    <div className="mt-0.5 text-[22px] font-bold">
                      {latest}
                      <span className="text-[13px] text-secondary">%</span>{' '}
                      {diff !== null && diff !== 0 && (
                        <span
                          className="text-[13px] font-semibold"
                          style={{ color: diff > 0 ? '#1E7E34' : '#C4170C' }}
                        >
                          {diff > 0 ? `＋${diff}` : `−${Math.abs(diff)}`}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                {n >= 2 && <Sparkline values={c.scores} id={c.id} />}
              </div>
            </Card>
          </div>
        );
      })}

      {!model.empty && (
        <div className="anim-rise" style={stagger(model.certs.length + 1)}>
          <ListGroup title="最近の記録">
            {model.recent.length === 0 ? (
              <ListRow>
                <span className="text-sm text-secondary">まだ記録がありません</span>
              </ListRow>
            ) : (
              model.recent.map(({ log: l, certName }) => (
                <ListRow
                  key={l.id}
                  onClick={
                    readOnly
                      ? undefined
                      : () =>
                          open({
                            id: l.id,
                            certification_id: l.certification_id,
                            studied_on: l.studied_on,
                            minutes: l.minutes,
                            memo: l.memo,
                            score: l.score,
                            max_score: l.max_score,
                          })
                  }
                >
                  <span className="flex items-center gap-3">
                    <span className="flex size-[34px] shrink-0 items-center justify-center rounded-[9px] bg-[#E8F1FF] text-accent">
                      <Icon name="book" size={18} />
                    </span>
                    <span className="block min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold">{l.memo || certName}</span>
                      <span className="block truncate text-xs text-secondary">
                        {monthDay(l.studied_on)}
                        {l.score !== null && l.max_score !== null ? `・${l.score}/${l.max_score}点` : ''}
                      </span>
                    </span>
                    <span className="shrink-0 text-[15px] font-semibold text-[#3C3C43]">{formatMinutes(l.minutes)}</span>
                  </span>
                </ListRow>
              ))
            )}
          </ListGroup>
        </div>
      )}

      {model.endedCerts.length > 0 && (
        <details className="px-4">
          <summary className="min-h-11 cursor-pointer px-4 py-2.5 text-[13px] font-semibold text-secondary">
            終了した資格（{model.endedCerts.length}）
          </summary>
          <ul className="flex flex-col overflow-hidden rounded-list bg-card text-[15px]">
            {model.endedCerts.map((c) => (
              <li key={c.id} className="truncate px-4 py-3">
                {c.name}（合計 {formatMinutes(c.totalMinutes)}）
              </li>
            ))}
          </ul>
        </details>
      )}

      {!readOnly && !model.empty && (
        <>
          <div className="pointer-events-none fixed inset-x-0 bottom-[104px] z-30 mx-auto flex w-full max-w-xl justify-end px-5">
            <Button
              variant="floating"
              onClick={() => open(null)}
              aria-label="勉強を記録する"
              className="pointer-events-auto !h-[52px] !w-auto gap-2 !rounded-[26px] pr-[22px] pl-[18px] text-base font-bold"
            >
              <Icon name="plus" size={20} strokeWidth={2.6} />
              記録する
            </Button>
          </div>
          {sheet && (
            <RecordSheet
              key={sheet.key}
              open={sheetOpen}
              onClose={() => setSheetOpen(false)}
              certs={model.certs.map((c) => ({ id: c.id, name: c.name }))}
              initial={sheet.initial}
              onDone={(message) => {
                setSheetOpen(false);
                toast.show(message);
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
