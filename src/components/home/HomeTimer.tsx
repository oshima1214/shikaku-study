'use client';

import Link from 'next/link';
import { useState } from 'react';
import { formatDayJa, todayJST } from '@/lib/date';
import type { Pet } from '@/lib/pets';
import {
  elapsedMs,
  finishTimer,
  formatClock,
  formatDuration,
  pauseTimer,
  recordMinutes,
  resumeTimer,
  startTimer,
} from '@/lib/timer/session';
import { useNow, useTimer } from '@/lib/timer/useTimer';
import { RecordSheet, type RecordCert } from '../progress/RecordSheet';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { useToast } from '../ui/Toast';
import { PetSprite } from './PetSprite';

export function HomeTimer({
  userId,
  pet,
  motion,
  certs,
  today: serverToday,
}: {
  userId: string;
  pet: Pet;
  motion: string;
  certs: RecordCert[];
  today: string;
}) {
  const { state, loaded, update } = useTimer(userId);
  const now = useNow(state?.status === 'running');
  const toast = useToast();
  const [sheetKey, setSheetKey] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  // 開いたまま日付が変わっても合うように、勉強中は端末の時刻から今日を出す
  const today = state?.status === 'running' ? todayJST(new Date(now)) : serverToday;

  const status = state?.status ?? 'idle';
  const ms = state ? elapsedMs(state, now) : 0;
  const minutes = state?.status === 'finished' ? recordMinutes(state.finishedMs) : null;

  function discard() {
    if (!window.confirm('この時間を記録せずに消します。よろしいですか？')) return;
    update(null);
  }

  return (
    <div className="flex flex-col gap-4 px-4 pb-8">
      {toast.node}
      <p className="pt-2 text-[22px] font-extrabold">{formatDayJa(today)}</p>

      <Card className="flex flex-col items-center gap-4 py-6">
        <PetSprite pet={pet} motion={motion} moving={status === 'running'} />

        {/* 端末から読み終わるまでは何も出さない（待機と勉強中が入れ替わってちらつくのを防ぐ） */}
        {loaded && (
          <>
            {(status === 'running' || status === 'paused') && (
              <div className="flex flex-col items-center" aria-live="polite">
                <span className="text-[44px] leading-none font-extrabold tabular-nums" aria-label={`勉強した時間 ${formatDuration(ms)}`}>
                  {formatClock(ms)}
                </span>
                {status === 'paused' && <span className="mt-1 text-sm font-semibold text-secondary">休憩中</span>}
              </div>
            )}

            {status === 'finished' && state?.status === 'finished' && (
              <p className="text-center text-[17px] font-bold" role="status">
                {minutes === null
                  ? `${formatDuration(state.finishedMs)}でした。1分以下なので記録しません`
                  : `${formatDuration(state.finishedMs)} 勉強しました`}
              </p>
            )}

            <div className="flex w-full max-w-xs flex-col gap-2">
              {status === 'idle' && (
                <Button className="w-full" onClick={() => update(startTimer(Date.now(), todayJST()))}>
                  勉強する
                </Button>
              )}
              {status === 'running' && state && (
                <div className="flex gap-2">
                  <Button variant="plain" className="flex-1 bg-ground" onClick={() => update(pauseTimer(state, Date.now()))}>
                    休憩
                  </Button>
                  <Button className="flex-1" onClick={() => update(finishTimer(state, Date.now()))}>
                    おわる
                  </Button>
                </div>
              )}
              {status === 'paused' && state && (
                <div className="flex gap-2">
                  <Button className="flex-1" onClick={() => update(resumeTimer(state, Date.now()))}>
                    勉強する
                  </Button>
                  <Button variant="plain" className="flex-1 bg-ground" onClick={() => update(finishTimer(state, Date.now()))}>
                    おわる
                  </Button>
                </div>
              )}
              {status === 'finished' && minutes === null && (
                <Button className="w-full" onClick={() => update(null)}>
                  OK
                </Button>
              )}
              {status === 'finished' && minutes !== null && (
                <>
                  <Button
                    className="w-full"
                    disabled={certs.length === 0}
                    onClick={() => {
                      setSheetKey((k) => k + 1);
                      setSheetOpen(true);
                    }}
                  >
                    記録する
                  </Button>
                  <Button variant="destructive" className="w-full" onClick={discard}>
                    記録しない
                  </Button>
                </>
              )}
            </div>

            {certs.length === 0 && (
              <Link href="/settings" className="text-sm font-semibold text-accent underline">
                まず資格を登録しよう
              </Link>
            )}
          </>
        )}
      </Card>

      {state?.status === 'finished' && minutes !== null && sheetKey > 0 && (
        <RecordSheet
          key={sheetKey}
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          certs={certs}
          initial={null}
          preset={{ minutes, studied_on: state.startedOn }}
          onDone={(message) => {
            setSheetOpen(false);
            update(null);
            toast.show(message);
          }}
        />
      )}
    </div>
  );
}
