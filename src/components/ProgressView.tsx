import Link from 'next/link';
import { formatMinutes } from '@/lib/progress';
import type { ProgressViewModel } from '@/lib/views/student';
import { ScoreChart } from './ScoreChart';

export function ProgressView({ model, readOnly }: { model: ProgressViewModel; readOnly: boolean }) {
  return (
    <div className="flex flex-col gap-6 px-4 pb-8">
      {model.empty ? (
        readOnly ? (
          <p className="text-gray-600">資格はまだ登録されていません</p>
        ) : (
          <p>
            <Link href="/settings" className="font-semibold text-blue-600 underline">
              まず資格を登録しよう
            </Link>
          </p>
        )
      ) : (
        <>
          <p className="text-lg font-bold">連続 {model.streakDays} 日</p>
          {!readOnly && (
            <Link
              href="/progress/new"
              className="rounded bg-blue-600 px-4 py-3 text-center font-semibold text-white"
            >
              ＋ 記録する
            </Link>
          )}
        </>
      )}

      {model.certs.map((c) => (
        <section key={c.id} className="flex flex-col gap-3 rounded border border-gray-200 p-3">
          <div>
            <h2 className="break-words font-semibold">{c.name}</h2>
            <p className="text-sm text-gray-600">
              {c.daysUntilExam === null
                ? '試験日は未定'
                : c.daysUntilExam > 0
                  ? `試験まであと ${c.daysUntilExam} 日`
                  : c.daysUntilExam === 0
                    ? '試験は今日です'
                    : '試験日は過ぎました'}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <div>
              <dt className="text-gray-600">今週</dt>
              <dd className="font-semibold">{formatMinutes(c.weekMinutes)}</dd>
            </div>
            <div>
              <dt className="text-gray-600">合計</dt>
              <dd className="font-semibold">{formatMinutes(c.totalMinutes)}</dd>
            </div>
          </dl>
          {c.scores.length >= 2 && (
            <div>
              <p className="text-sm text-gray-600">得点率の推移</p>
              <ScoreChart scores={c.scores} />
            </div>
          )}
          <div>
            <p className="text-sm text-gray-600">最近の記録</p>
            {c.recent.length === 0 ? (
              <p className="text-sm text-gray-500">まだ記録がありません</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {c.recent.map((l) => {
                  const body = (
                    <>
                      <span className="text-sm">{l.studied_on}</span>
                      <span className="ml-2 font-semibold">{formatMinutes(l.minutes)}</span>
                      {l.score !== null && l.max_score !== null && (
                        <span className="ml-2 text-sm">{l.score}/{l.max_score}点</span>
                      )}
                      {l.memo && <p className="break-words text-sm text-gray-600">{l.memo}</p>}
                    </>
                  );
                  return (
                    <li key={l.id}>
                      {readOnly ? (
                        <div className="py-2">{body}</div>
                      ) : (
                        <Link href={`/progress/new?id=${l.id}`} className="block py-2">
                          {body}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      ))}

      {model.endedCerts.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-gray-600">終了した資格</h2>
          <ul className="flex flex-col gap-1 text-sm">
            {model.endedCerts.map((c) => (
              <li key={c.id} className="break-words">
                {c.name}（合計 {formatMinutes(c.totalMinutes)}）
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
