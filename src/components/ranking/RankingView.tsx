'use client';

import { useState } from 'react';
import { updateShareStudyTime } from '@/app/(student)/settings/actions';
import { formatMinutes } from '@/lib/progress';
import { barPercent, growthLabel, weekLabel, type RankingView as Ranking } from '@/lib/views/ranking';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { ListGroup, ListRow } from '../ui/ListGroup';
import { useToast } from '../ui/Toast';
import { Podium } from './Podium';

export function RankingView({
  ranking,
  shared,
  viewer = 'student',
}: {
  ranking: Ranking;
  shared: boolean;
  /** 先生が見るときは「あなたの今週」と「公開する」を出さない */
  viewer?: 'student' | 'teacher';
}) {
  const toast = useToast();
  const [pending, setPending] = useState(false);

  async function publish() {
    if (pending) return;
    setPending(true);
    try {
      const fd = new FormData();
      fd.set('share', '1');
      const r = await updateShareStudyTime({}, fd);
      if (r.error) toast.show(r.error, { kind: 'error' });
      else toast.show('みんなの記録に公開しました。設定からいつでもやめられます');
    } catch {
      toast.show('公開できませんでした。もう一度お試しください', { kind: 'error' });
    } finally {
      setPending(false);
    }
  }

  if (!ranking.joined) {
    return (
      <div className="px-4">
        <Card>
          <p className="text-secondary">{viewer === 'teacher' ? 'このクラスの記録は見られません' : 'クラスに入ると、みんなの記録が見られます'}</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-8">
      {toast.node}
      {/* 表彰台（上位3人）。明るい背景で、ペットを乗せる */}
      {ranking.entries.length > 0 && (
        <div className="px-4">
          <div className="overflow-hidden rounded-[24px] bg-gradient-to-b from-[#fff3c4] via-[#ffe0ec] to-[#e8f1ff] pb-0 shadow-[0_6px_20px_rgba(0,0,0,0.06)]">
            <p className="pt-4 text-center text-[13px] font-bold text-[#7a5a00]">
              🏆 今週のトップ（{weekLabel(ranking.weekStart, ranking.weekEnd)}）
            </p>
            <Podium entries={ranking.entries} />
          </div>
        </div>
      )}

      {viewer === 'student' && (
        <>
      {/* 自分の伸び（先週と比べる） */}
      <div className="px-4">
        <div className="flex items-center justify-between gap-3 rounded-[16px] bg-card px-4 py-3">
          <span className="text-sm font-semibold">あなたの今週</span>
          <span className="flex flex-col items-end">
            <span className="text-[17px] font-bold tabular-nums">{formatMinutes(ranking.myMinutes)}</span>
            {growthLabel(ranking.myMinutes, ranking.myLastWeekMinutes) && (
              <span className={`text-xs font-semibold ${ranking.myMinutes >= ranking.myLastWeekMinutes ? 'text-ok-text' : 'text-secondary'}`}>
                {growthLabel(ranking.myMinutes, ranking.myLastWeekMinutes)}
              </span>
            )}
          </span>
        </div>
      </div>
        </>
      )}

      {(ranking.entries.length === 0 || ranking.entries.length > 3) && (
      <ListGroup title={ranking.entries.length > 3 ? '4位から' : `今週（${weekLabel(ranking.weekStart, ranking.weekEnd)}）`}>
        {ranking.entries.length === 0 ? (
          <ListRow>
            <span className="text-sm text-secondary">まだ公開している人がいません</span>
          </ListRow>
        ) : (
          ranking.entries.slice(3).map((e, i) => {
            // 1位の時間を一番長いバーにして、長さで競う
            const pct = barPercent(e.minutes, ranking.entries[0]?.minutes ?? 0);
            const barColor = e.isMe ? 'bg-accent' : e.rank === 1 ? 'bg-[#ffcc00]' : 'bg-[#9ec5f5]';
            return (
              <ListRow key={`${e.rank}-${e.name}-${i}`} className={e.isMe ? 'bg-[#E8F1FF]' : ''}>
                <span className="flex items-center gap-3">
                  <span className={`w-7 shrink-0 text-center text-[17px] font-extrabold ${e.rank <= 3 ? 'text-accent' : 'text-secondary'}`}>
                    {e.rank}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="min-w-0 truncate font-semibold">
                        {e.name}
                        {e.isMe && <span className="ml-1 text-xs text-accent">（あなた）</span>}
                      </span>
                      <span className="shrink-0 text-sm font-semibold tabular-nums">{formatMinutes(e.minutes)}</span>
                    </span>
                    <span className="block h-3 overflow-hidden rounded-full bg-ground" aria-hidden>
                      <span
                        className={`anim-bar block h-full rounded-full ${barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </span>
                  </span>
                </span>
              </ListRow>
            );
          })
        )}
      </ListGroup>
      )}

      <div className="flex flex-col gap-3 px-4">
        {ranking.hiddenCount > 0 && <p className="px-4 text-sm text-secondary">ほか{ranking.hiddenCount}人は非公開です</p>}
        {viewer === 'student' && !shared && (
          <>
            <p className="px-4 text-sm text-secondary">あなたの時間は、まだみんなには見えていません（非公開）</p>
            <Button className="w-full" disabled={pending} onClick={() => void publish()}>
              自分の時間を公開する
            </Button>
            <p className="px-4 text-xs text-secondary">表示名・今週の勉強時間・選んだペットが、同じクラスの人に見えます。資格名やメモは見えません。</p>
          </>
        )}
      </div>
    </div>
  );
}
