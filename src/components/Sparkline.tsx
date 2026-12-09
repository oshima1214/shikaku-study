const W = 150;
const H = 48;

/** 得点率（0〜100）の小さな折れ線。2 件以上のとき使う */
export function Sparkline({ values, id }: { values: number[]; id: string }) {
  const pts = values.slice(-10);
  const lo = Math.min(...pts);
  const hi = Math.max(...pts);
  const span = hi - lo || 1;
  const xy = pts.map((v, i) => [
    4 + (i * (W - 8)) / Math.max(1, pts.length - 1),
    hi === lo ? H / 2 : 40 - ((v - lo) / span) * 30,
  ]);
  const line = xy.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const last = xy[xy.length - 1];
  const gid = `sg-${id}`;
  return (
    <svg
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      className="shrink-0"
      role="img"
      aria-label={`点数の推移 ${pts.map((v) => `${v}%`).join('、')}`}
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0A84FF" stopOpacity=".25" />
          <stop offset="1" stopColor="#0A84FF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${last[0].toFixed(1)} ${H} L${xy[0][0].toFixed(1)} ${H} Z`} fill={`url(#${gid})`} />
      <path d={line} fill="none" stroke="#0A84FF" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      {xy.slice(0, -1).map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={3} fill="#0A84FF" />
      ))}
      <circle cx={last[0]} cy={last[1]} r={4} fill="#fff" stroke="#0A84FF" strokeWidth={2.5} />
    </svg>
  );
}
