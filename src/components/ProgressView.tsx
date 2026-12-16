'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatMinutes } from '@/lib/progress';
import { todayJST } from '@/lib/date';
import { celebrationKey, shouldCelebrate, type RingKey } from '@/lib/views/celebrate';
import { buildRings } from '@/lib/views/rings';
import type { ProgressViewModel } from '@/lib/views/student';
import { AddCertButton } from './certs/AddCertButton';
import { ProgressRings } from './ProgressRings';
import { RecordSheet, type LogInitial } from './progress/RecordSheet';
import { Sparkline } from './Sparkline';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { Celebration } from './ui/Celebration';
import { Icon } from './ui/Icon';
import { ListGroup, ListRow } from './ui/ListGroup';
import { stagger } from './ui/motion';
import { useToast } from './ui/Toast';

function monthDay(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return `${m}月${d}日`;
}

function Stat({ label, labelClass, value, goal }: { label: string; labelClass: string; value: string; goal: string }) {
  // 375px 幅で目標が長いときは、目標だけ次の行に回す（切らない）
  return (
    <div className="min-w-0">
      <div className={`text-xs font-semibold ${labelClass}`}>{label}</div>
      <div className="flex flex-wrap items-baseline gap-x-1">
        <span className="text-xl font-bold">{value}</span>
        <span className="text-[13px] font-medium whitespace-nowrap text-secondary">/ {goal}</span>
      </div>
    </div>
  );
}

function CoverageRow({
  coverage,
  href,
  readOnly,
}: {
  coverage: ProgressViewModel['certs'][number]['coverage'];
  href: string;
  readOnly: boolean;
}) {
  if (coverage === null) {
    // 先生には「作る」案内を出さない
    if (readOnly) return null;
    return (
      <Link href={href} className="flex min-h-11 items-center justify-between gap-2 text-[15px] font-semibold text-accent">
        <span>範囲の一覧を作る</span>
        <Icon name="chevronRight" size={16} strokeWidth={2.5} />
      </Link>
    );
  }
  return (
    <Link href={href} className="flex flex-col gap-1.5" aria-label={`出題範囲の達成率 ${coverage.percent}%。単元の一覧を開く`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-secondary">範囲</span>
        <span className="flex items-center gap-1">
          <span className="text-[17px] font-bold">
            {coverage.percent}
            <span className="text-[13px] text-secondary">%</span>
          </span>
          <Icon name="chevronRight" size={14} strokeWidth={2.5} className="text-secondary" />
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={coverage.percent}
        className="h-2 overflow-hidden rounded-full bg-separator"
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${coverage.percent}%` }} />
      </div>
      <span className="text-xs text-secondary">
        復習済み {coverage.done} / {coverage.total} 単元
      </span>
    </Link>
  );
}

export function ProgressView({
  model,
  readOnly,
  goalMinutes,
  unitsHrefBase,
}: {
  model: ProgressViewModel;
  readOnly: boolean;
  goalMinutes: number;
  /** 単元の一覧の画面の URL の頭。資格の id を後ろにつなぐ */
  unitsHrefBase: string;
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

  // 輪が一周したときだけ演出を出す（同じ週・同じ日に1回。先生の画面では出さない）
  const [celebrate, setCelebrate] = useState<{ message: string; rings: RingKey[] } | null>(null);
  const ratios = { study: rings.study.ratio, streak: rings.streak.ratio, plan: rings.plan.ratio };
  useEffect(() => {
    if (readOnly) return;
    const today = todayJST();
    const seen = (k: RingKey) => {
      try {
        return window.localStorage.getItem(celebrationKey(k, today)) === '1';
      } catch {
        return true; // 覚えられない端末では毎回出さない
      }
    };
    const due = (['study', 'streak', 'plan'] as RingKey[]).filter((k) => shouldCelebrate(ratios[k], seen(k)));
    if (due.length === 0) return;
    const names: Record<RingKey, string> = { study: '今週の勉強', streak: '連続日数', plan: '予定' };
    // 輪が伸びきってから出す
    const show = window.setTimeout(() => {
      for (const k of due) {
        try {
          window.localStorage.setItem(celebrationKey(k, today), '1');
        } catch {
          // 覚えられなくても演出は出す
        }
      }
      setCelebrate({ message: `${due.map((k) => names[k]).join('・')} 達成！`, rings: due });
    }, 1300);
    const hide = window.setTimeout(() => setCelebrate(null), 1300 + 2800);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 輪の割合が変わったときだけ見直す
  }, [readOnly, ratios.study, ratios.streak, ratios.plan]);

  function open(initial: LogInitial | null) {
    setSheet((s) => ({ key: (s?.key ?? 0) + 1, initial }));
    setSheetOpen(true);
  }

  return (
    <div className="flex flex-col gap-4 pb-8">
      {toast.node}
      {celebrate && <Celebration message={celebrate.message} />}
      {model.empty ? (
        <div className="px-4">
          <Card>
            {readOnly ? (
              <p className="text-secondary">資格はまだ登録されていません</p>
            ) : (
              <div className="flex flex-col gap-3">
                <p className="text-secondary">まず、目指す資格を登録しよう</p>
                <AddCertButton className="w-full" />
              </div>
            )}
          </Card>
        </div>
      ) : null}

      <div className="anim-rise px-4">
        <Card className="flex items-center gap-5">
          <ProgressRings rings={rings} label="今週の達成状況の輪" glow={celebrate?.rings ?? []} />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <Stat label="今週の勉強" labelClass="text-[#C7003A]" value={formatMinutes(rings.study.value)} goal={formatMinutes(rings.study.goal)} />
            <Stat label="連続日数" labelClass="text-ok-text" value={`${rings.streak.value}日`} goal={`${rings.streak.goal}日`} />
            <Stat label="今週の予定" labelClass="text-accent" value={`${rings.plan.value}件`} goal={`${rings.plan.goal}件`} />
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
              <dl className="grid grid-cols-2 gap-3">
                <div className="min-w-0">
                  <dt className="text-xs font-semibold text-secondary">今週</dt>
                  <dd className="mt-0.5 text-[17px] font-bold">{formatMinutes(c.weekMinutes)}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs font-semibold text-secondary">累計</dt>
                  <dd className="mt-0.5 text-[17px] font-bold">{formatMinutes(c.totalMinutes)}</dd>
                </div>
              </dl>
              <CoverageRow coverage={c.coverage} href={`${unitsHrefBase}/${c.id}`} readOnly={readOnly} />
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
                        <span className={`text-[13px] font-semibold ${diff > 0 ? 'text-ok-text' : 'text-alert-text'}`}>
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
                        {monthDay(l.studied_on)}・{certName}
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
              certs={model.certs.map((c) => ({ id: c.id, name: c.name, units: c.units }))}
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
