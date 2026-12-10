'use client';

import { useState } from 'react';
import { updateShareStudyTime } from '@/app/(student)/settings/actions';
import { formatMinutes } from '@/lib/progress';
import { weekLabel, type RankingView as Ranking } from '@/lib/views/ranking';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { ListGroup, ListRow } from '../ui/ListGroup';
import { useToast } from '../ui/Toast';

export function RankingView({ ranking, shared }: { ranking: Ranking; shared: boolean }) {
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
          <p className="text-secondary">クラスに入ると、みんなの記録が見られます</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-8">
      {toast.node}
      <ListGroup title={`今週（${weekLabel(ranking.weekStart, ranking.weekEnd)}）`}>
        {ranking.entries.length === 0 ? (
          <ListRow>
            <span className="text-sm text-secondary">まだ公開している人がいません</span>
          </ListRow>
        ) : (
          ranking.entries.map((e, i) => (
            <ListRow key={`${e.rank}-${e.name}-${i}`} className={e.isMe ? 'bg-[#E8F1FF]' : ''}>
              <span className="flex items-center gap-3">
                <span className={`w-7 shrink-0 text-center text-[17px] font-extrabold ${e.rank <= 3 ? 'text-accent' : 'text-secondary'}`}>
                  {e.rank}
                </span>
                <span className="min-w-0 flex-1 truncate font-semibold">
                  {e.name}
                  {e.isMe && <span className="ml-1 text-xs text-accent">（あなた）</span>}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{formatMinutes(e.minutes)}</span>
              </span>
            </ListRow>
          ))
        )}
      </ListGroup>

      <div className="flex flex-col gap-3 px-4">
        {ranking.hiddenCount > 0 && <p className="px-4 text-sm text-secondary">ほか{ranking.hiddenCount}人は非公開です</p>}
        {!shared && (
          <>
            <p className="px-4 text-sm text-secondary">あなたの今週: {formatMinutes(ranking.myMinutes)}（非公開）</p>
            <Button className="w-full" disabled={pending} onClick={() => void publish()}>
              自分の時間を公開する
            </Button>
            <p className="px-4 text-xs text-secondary">表示名と今週の勉強時間だけが、同じクラスの人に見えます。</p>
          </>
        )}
      </div>
    </div>
  );
}
