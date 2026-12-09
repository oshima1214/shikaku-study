'use client';

import { CartesianGrid, Line, LineChart, ResponsiveContainer, XAxis, YAxis } from 'recharts';

/** 得点率（％）の推移の折れ線グラフ */
export function ScoreChart({ scores }: { scores: number[] }) {
  const data = scores.map((score, i) => ({ n: i + 1, score }));
  return (
    <div className="h-40 w-full" role="img" aria-label={`得点率の推移: ${scores.join('％、')}％`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="n" tick={{ fontSize: 12 }} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
          <Line type="monotone" dataKey="score" stroke="#2563eb" strokeWidth={2} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
