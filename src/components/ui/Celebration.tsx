'use client';

// 進捗の輪が一周したときの紙吹雪と「達成！」。押しても邪魔にならないよう、上に重ねるだけ
const COLORS = ['#ff2d55', '#34c759', '#0a84ff', '#ffcc00', '#ff9500', '#af52de'];

export function Celebration({ message }: { message: string }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" role="status" aria-live="polite">
      {Array.from({ length: 28 }, (_, i) => (
        <span
          key={i}
          aria-hidden
          className="confetti absolute top-0 block rounded-sm"
          style={{
            left: `${(i * 37) % 100}%`,
            width: 8 + (i % 3) * 3,
            height: 12 + (i % 4) * 2,
            background: COLORS[i % COLORS.length],
            ['--dx' as string]: `${((i * 53) % 120) - 60}px`,
            ['--dur' as string]: `${1.8 + (i % 5) * 0.25}s`,
            ['--delay' as string]: `${(i % 7) * 0.08}s`,
          }}
        />
      ))}
      <div className="absolute inset-x-0 top-1/3 flex justify-center">
        <p className="celebrate-pop rounded-full bg-white/95 px-6 py-3 text-center text-[22px] font-extrabold text-[#C7003A] shadow-[0_8px_24px_rgba(0,0,0,0.15)]">
          🎉 {message}
        </p>
      </div>
    </div>
  );
}
