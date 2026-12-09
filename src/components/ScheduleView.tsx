import Link from 'next/link';
import type { ScheduleItem, ScheduleViewModel } from '@/lib/views/student';
import { AddPlanItemForm, PlanItemRow } from './ScheduleControls';

function examText(days: number | null): string {
  if (days === null) return '試験日は未定';
  if (days > 0) return `試験まであと ${days} 日`;
  if (days === 0) return '試験は今日です';
  return '試験日は過ぎました';
}

function ReadOnlyItem({ i }: { i: ScheduleItem }) {
  return (
    <li className="flex items-start gap-2 py-2">
      <span aria-label={i.done ? '完了' : '未完了'}>{i.done ? '✅' : '⬜'}</span>
      <div className="min-w-0 flex-1">
        <p className={`break-words ${i.done ? 'text-gray-500 line-through' : ''}`}>{i.title}</p>
        <p className={`text-sm ${i.overdue ? 'font-semibold text-red-700' : 'text-gray-600'}`}>
          {i.due_on}
          {i.overdue && <span className="ml-2 rounded bg-red-100 px-1">期限切れ</span>}
        </p>
      </div>
    </li>
  );
}

export function ScheduleView({ model, readOnly }: { model: ScheduleViewModel; readOnly: boolean }) {
  return (
    <div className="flex flex-col gap-6 px-4 pb-8">
      {model.empty &&
        (readOnly ? (
          <p className="text-gray-600">資格はまだ登録されていません</p>
        ) : (
          <p>
            <Link href="/settings" className="font-semibold text-blue-600 underline">
              まず資格を登録しよう
            </Link>
          </p>
        ))}

      {model.certs.map((c) => (
        <section key={c.id} className="flex flex-col gap-3 rounded border border-gray-200 p-3">
          <div>
            <h2 className="break-words font-semibold">{c.name}</h2>
            {c.overdueCount > 0 && (
              <p className="text-sm font-semibold text-red-700">期限切れが {c.overdueCount} 件あります</p>
            )}
          </div>

          {c.items.length === 0 ? (
            <p className="text-sm text-gray-500">まだ予定がありません</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {c.items.map((i, n) =>
                readOnly ? (
                  <ReadOnlyItem key={i.id} i={i} />
                ) : (
                  <PlanItemRow
                    key={i.id}
                    certId={c.id}
                    item={i}
                    isFirst={n === 0}
                    isLast={n === c.items.length - 1}
                  />
                ),
              )}
            </ul>
          )}

          {!readOnly && <AddPlanItemForm certId={c.id} />}

          {c.examDate && (
            <p className="border-t border-gray-100 pt-2 text-sm font-semibold">
              🎯 {c.examDate}（{examText(c.daysUntilExam)}）
            </p>
          )}
        </section>
      ))}

      {model.endedCerts.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-semibold text-gray-600">終了した資格</h2>
          {model.endedCerts.map((c) => (
            <details key={c.id} className="rounded border border-gray-200 p-3">
              <summary className="cursor-pointer break-words font-semibold">{c.name}</summary>
              {c.items.length === 0 ? (
                <p className="pt-2 text-sm text-gray-500">予定はありませんでした</p>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {c.items.map((i) => (
                    <ReadOnlyItem key={i.id} i={i} />
                  ))}
                </ul>
              )}
            </details>
          ))}
        </section>
      )}
    </div>
  );
}
