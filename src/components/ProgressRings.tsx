import { ringOffset, type Ring } from '@/lib/views/rings';

const RINGS = [
  { key: 'study', r: 56, color: 'var(--color-ring-study)', bg: 'var(--color-ring-study-bg)', delay: '0s' },
  { key: 'streak', r: 42, color: 'var(--color-ring-streak)', bg: 'var(--color-ring-streak-bg)', delay: '0.12s' },
  { key: 'plan', r: 28, color: 'var(--color-ring-plan)', bg: 'var(--color-ring-plan-bg)', delay: '0.24s' },
] as const;

/** 3 重の輪。伸びは CSS の transition / animation（動きを減らす設定では止まる） */
export function ProgressRings({
  rings,
  size = 120,
  label,
  glow = [],
}: {
  rings: { study: Ring; streak: Ring; plan: Ring };
  size?: number;
  label: string;
  /** 一周したばかりで光らせる輪 */
  glow?: readonly string[];
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 132 132" className="shrink-0" role="img" aria-label={label}>
      <g transform="rotate(-90 66 66)" fill="none" strokeLinecap="round" strokeWidth={12}>
        {RINGS.map(({ key, r, color, bg, delay }) => {
          const c = 2 * Math.PI * r;
          return (
            <g key={key} className={glow.includes(key) ? 'ring-glow' : undefined}>
              <circle cx={66} cy={66} r={r} stroke={bg} />
              <circle
                className="anim-ring"
                cx={66}
                cy={66}
                r={r}
                stroke={color}
                strokeDasharray={c}
                strokeDashoffset={ringOffset(c, rings[key].ratio)}
                style={{ ['--c' as string]: c, animationDelay: delay }}
              />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
