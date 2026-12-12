'use client';

import { useState } from 'react';
import { formatDayJa, todayJST } from '@/lib/date';
import { pickLine, skyKind, speechLines, weatherLabel, type Scene, type Sky } from '@/lib/home/sky';
import { useWeather } from '@/lib/home/useWeather';
import { formatMinutes } from '@/lib/progress';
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
import { useHourJST, useNow, useTimer, useTodayJST } from '@/lib/timer/useTimer';
import { RecordSheet, type RecordCert } from '../progress/RecordSheet';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';
import { AddCertButton } from '../certs/AddCertButton';
import { PetSprite } from './PetSprite';
import { WeatherLayer } from './WeatherLayer';

// 空の色（見本 B）。夜は文字を白くする
const SKY_BG: Record<Sky, string> = {
  sunny: 'linear-gradient(180deg,#7ec8ff 0%,#c9ecff 55%,#f4fbff 100%)',
  cloudy: 'linear-gradient(180deg,#a9b8c8 0%,#d5dde6 55%,#f2f4f7 100%)',
  rain: 'linear-gradient(180deg,#6b7d93 0%,#9fb0c2 55%,#dfe5ec 100%)',
  snow: 'linear-gradient(180deg,#cfe0f0 0%,#eef4fb 55%,#ffffff 100%)',
  night: 'linear-gradient(180deg,#1b2a52 0%,#33467a 55%,#5d6fa3 100%)',
};

export function HomeTimer({
  userId,
  pet,
  motion,
  certs,
  today: serverToday,
  todayMinutes,
}: {
  userId: string;
  pet: Pet;
  motion: string;
  certs: RecordCert[];
  today: string;
  /** 今日すでに記録した勉強時間の合計（分） */
  todayMinutes: number;
}) {
  const { state, loaded, update } = useTimer(userId);
  const now = useNow(state?.status === 'running');
  const toast = useToast();
  const [sheetKey, setSheetKey] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  // 開いたまま日付が変わっても、翌朝アプリに戻ってきても合うように、端末の今日を使う
  const today = useTodayJST(serverToday);

  const status = state?.status ?? 'idle';
  const ms = state ? elapsedMs(state, now) : 0;
  const minutes = state?.status === 'finished' ? recordMinutes(state.finishedMs) : null;

  const weather = useWeather();
  // 時刻はサーバーと端末で違うので、端末で決める（夜の空）
  const hour = useHourJST();
  const sky = skyKind(hour, weather.weather);
  const night = sky === 'night';
  // セリフは開いたときに決めた seed と場面で選ぶ（場面が変わるまで同じ文）
  const [seed] = useState(() => Math.floor(Math.random() * 1000));
  const scene: Scene = status;
  const line = pickLine(speechLines(scene, sky), seed + ['idle', 'running', 'paused', 'finished'].indexOf(scene));

  function discard() {
    if (!window.confirm('この時間を記録せずに消します。よろしいですか？')) return;
    update(null);
  }

  return (
    <div className="flex flex-col gap-4 px-4 pb-8">
      {toast.node}
      {/* 画面全体の後ろに空を敷く（天気と時間で色が変わる） */}
      <div aria-hidden className="fixed inset-0 -z-10 transition-[background] duration-700" style={{ background: SKY_BG[sky] }} />
      <WeatherLayer sky={sky} />

      <div className="flex items-center justify-between gap-2 pt-2">
        <p className={`text-[22px] font-extrabold ${night ? 'text-white' : 'text-[#123a5a]'}`}>{formatDayJa(today)}</p>
        {weather.weather ? (
          <span className="shrink-0 rounded-full bg-white/85 px-3 py-1.5 text-[13px] font-bold text-[#123a5a] shadow-[0_2px_6px_rgba(0,0,0,0.08)]">
            {weatherLabel(weather.weather, weather.tempC, night)}
          </span>
        ) : weather.canAsk ? (
          <button
            type="button"
            onClick={() => void weather.request()}
            disabled={weather.busy}
            className="press shrink-0 rounded-full bg-white/85 px-3 py-1.5 text-[13px] font-bold text-[#2f8cff] shadow-[0_2px_6px_rgba(0,0,0,0.08)] disabled:opacity-60"
          >
            📍 天気を表示
          </button>
        ) : null}
      </div>

      <section className="flex flex-col items-center gap-3 rounded-[24px] bg-white/85 px-4 pt-5 pb-6 text-[#123a5a] shadow-[0_6px_20px_rgba(0,0,0,0.08)]">
        {loaded && (
          <p className="relative rounded-[14px] border-2 border-[#2f8cff] bg-white px-3 py-2 text-sm font-bold after:absolute after:-bottom-[7px] after:left-1/2 after:size-3 after:-translate-x-1/2 after:rotate-45 after:border-r-2 after:border-b-2 after:border-[#2f8cff] after:bg-white after:content-['']">
            {line}
          </p>
        )}
        <PetSprite pet={pet} motion={motion} moving={status === 'running'} />
        <div aria-hidden className="-mt-3 h-1.5 w-2/3 rounded-full bg-[#ffb703]/70" />

        {/* 端末から読み終わるまでは何も出さない（待機と勉強中が入れ替わってちらつくのを防ぐ） */}
        {loaded && (
          <>
            {status === 'idle' && (
              <p className="text-[15px] font-bold text-[#2f8cff]">きょう {formatMinutes(todayMinutes)}</p>
            )}
            {(status === 'running' || status === 'paused') && (
              <div className="flex flex-col items-center" aria-live="polite">
                <span className="text-[44px] leading-none font-extrabold text-[#2f8cff] tabular-nums" aria-label={`勉強した時間 ${formatDuration(ms)}`}>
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
                <Button className="w-full !rounded-full !bg-[#2f8cff] disabled:!bg-disabled" onClick={() => update(startTimer(Date.now(), todayJST()))}>
                  勉強する
                </Button>
              )}
              {status === 'running' && state && (
                <div className="flex gap-2">
                  <Button variant="plain" className="flex-1 !rounded-full border-[3px] border-[#2f8cff] bg-white" onClick={() => update(pauseTimer(state, Date.now()))}>
                    休憩
                  </Button>
                  <Button className="flex-1 !rounded-full !bg-[#2f8cff]" onClick={() => update(finishTimer(state, Date.now()))}>
                    おわる
                  </Button>
                </div>
              )}
              {status === 'paused' && state && (
                <div className="flex gap-2">
                  <Button className="flex-1 !rounded-full !bg-[#2f8cff]" onClick={() => update(resumeTimer(state, Date.now()))}>
                    勉強する
                  </Button>
                  <Button variant="plain" className="flex-1 !rounded-full border-[3px] border-[#2f8cff] bg-white" onClick={() => update(finishTimer(state, Date.now()))}>
                    おわる
                  </Button>
                </div>
              )}
              {status === 'finished' && minutes === null && (
                <Button className="w-full !rounded-full !bg-[#2f8cff] disabled:!bg-disabled" onClick={() => update(null)}>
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
              <div className="flex w-full max-w-xs flex-col items-center gap-1.5">
                <p className="text-xs text-[#4f7a99]">記録するには、目指す資格の登録が必要です</p>
                <AddCertButton className="w-full !rounded-full !bg-white !text-[#2f8cff] border-[3px] border-[#2f8cff]" />
              </div>
            )}
          </>
        )}
      </section>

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
