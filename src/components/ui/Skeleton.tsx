// 画面を読み込んでいる間に出す、形だけの仮の表示
export function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton rounded-field bg-separator ${className}`} />;
}

/** 大きな見出しとカードが並ぶ画面の仮の表示。loading.tsx から使う */
export function PageSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <main className="flex flex-col gap-2" aria-busy="true">
      <p role="status" className="sr-only">
        読み込み中
      </p>
      <div className="px-5 pt-2 pb-3">
        <SkeletonBlock className="h-[41px] w-32" />
      </div>
      <div className="flex flex-col gap-3 px-4">
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="rounded-card bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <SkeletonBlock className="h-4 w-1/3" />
            <SkeletonBlock className="mt-3 h-4 w-full" />
            <SkeletonBlock className="mt-2 h-4 w-2/3" />
          </div>
        ))}
      </div>
    </main>
  );
}
