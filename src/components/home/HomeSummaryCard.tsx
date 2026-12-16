import Link from 'next/link';
import { formatMinutes } from '@/lib/progress';
import type { HomeSummary } from '@/lib/views/homeSummary';
import { Icon } from '../ui/Icon';

/** 猫のカードの下の「連続・今週・試験まで」。押すと進捗の画面へ */
export function HomeSummaryCard({ summary }: { summary: HomeSummary }) {
  const { streak, weekMinutes, goalMinutes, percent, nearest } = summary;
  return (
    <Link
      href="/progress"
      className="press flex flex-col gap-3 rounded-[20px] bg-white px-4 py-3.5 text-ink shadow-[0_4px_14px_rgba(0,0,0,0.06)]"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-baseline gap-1">
          <span aria-hidden>🔥</span>
          <span className="text-[13px] font-semibold text-secondary">連続</span>
          <span className="text-[20px] font-extrabold tabular-nums">{streak}</span>
          <span className="text-[13px] font-semibold">日</span>
        </span>
        {nearest && (
          <span className="flex min-w-0 items-baseline text-[13px] font-semibold text-secondary">
            {/* 資格名が長いときは名前だけを切り、日数は必ず見せる */}
            <span className="min-w-0 truncate">{nearest.name}</span>
            <span className="shrink-0">
              まで
              <span className="ml-1 text-[20px] font-extrabold text-accent tabular-nums">{nearest.days}</span>
              <span className="text-ink">日</span>
            </span>
          </span>
        )}
        <Icon name="chevronRight" size={16} strokeWidth={2.5} className="shrink-0 text-disabled" />
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between text-[13px]">
          <span className="font-semibold text-secondary">今週の勉強</span>
          <span className="font-semibold tabular-nums">
            {formatMinutes(weekMinutes)} <span className="text-secondary">/ {formatMinutes(goalMinutes)}</span>
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="今週の目標の達成"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="h-2 overflow-hidden rounded-full bg-separator"
        >
          <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
        </div>
      </div>
    </Link>
  );
}
