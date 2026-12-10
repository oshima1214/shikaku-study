'use client';

import Link from 'next/link';
import { useState } from 'react';
import { applyTemplate } from '@/app/(student)/progress/units/actions';
import { computeCoverage, groupUnitsBySection, type CertUnit } from '@/lib/coverage/coverage';
import { UNIT_TEMPLATES } from '@/lib/coverage/templates';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Icon } from '../ui/Icon';
import { ListGroup, ListRow } from '../ui/ListGroup';
import { useToast } from '../ui/Toast';
import { statusStyle, STATUS_STYLES } from './status';
import { UnitSheet } from './UnitSheet';

export function UnitsView({
  cert,
  units,
  readOnly,
  backHref,
  backLabel,
}: {
  cert: { id: string; name: string };
  units: CertUnit[];
  readOnly: boolean;
  backHref: string;
  backLabel: string;
}) {
  const toast = useToast();
  // key を変えて、開くたびに入力欄を選んだ単元の値で作り直す
  const [sheet, setSheet] = useState<{ key: number; unit: CertUnit | null } | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [applying, setApplying] = useState(false);
  const coverage = computeCoverage(units);
  const groups = groupUnitsBySection(units);

  function open(unit: CertUnit | null) {
    setSheet((s) => ({ key: (s?.key ?? 0) + 1, unit }));
    setSheetOpen(true);
  }

  async function apply(templateId: string) {
    if (applying) return;
    setApplying(true);
    try {
      const r = await applyTemplate(cert.id, templateId);
      if (r.ok) toast.show('単元の一覧を入れました');
      else toast.show(r.error, { kind: 'error' });
    } catch {
      toast.show('入れられませんでした。もう一度お試しください', { kind: 'error' });
    } finally {
      setApplying(false);
    }
  }

  return (
    <div className="flex flex-col gap-5 pb-8">
      {toast.node}
      <Link href={backHref} className="inline-flex min-h-11 min-w-0 items-center gap-1 px-5 text-base font-semibold">
        <Icon name="chevronRight" size={16} strokeWidth={2.5} className="shrink-0 rotate-180" />
        <span className="truncate">{backLabel}</span>
      </Link>

      <div className="px-4">
        <Card className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h1 className="min-w-0 truncate text-[22px] font-extrabold">{cert.name}</h1>
            {coverage && (
              <span className="shrink-0 text-[28px] leading-none font-extrabold text-accent">
                {coverage.percent}
                <span className="text-sm font-semibold">%</span>
              </span>
            )}
          </div>
          {coverage ? (
            <>
              <div
                role="progressbar"
                aria-label="出題範囲の達成率"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={coverage.percent}
                className="h-2 overflow-hidden rounded-full bg-separator"
              >
                <div className="h-full rounded-full bg-accent" style={{ width: `${coverage.percent}%` }} />
              </div>
              <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-[13px]">
                {STATUS_STYLES.map((s, i) => (
                  <li key={s.label} className="flex items-center gap-1.5">
                    <span className={`size-2.5 shrink-0 rounded-full ${s.dot}`} aria-hidden />
                    <span className="text-secondary">{s.label}</span>
                    <span className="font-semibold">{coverage.counts[i]}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-secondary">
              {readOnly ? '範囲の一覧はまだ作られていません' : '単元の一覧を作ると、範囲のどこまで終わったかが分かります'}
            </p>
          )}
        </Card>
      </div>

      {!readOnly && units.length === 0 && (
        <ListGroup title="用意された一覧から入れる" footer="入れたあとで、単元の追加・削除・名前の変更ができます。">
          {UNIT_TEMPLATES.map((t) => (
            <ListRow key={t.id} onClick={applying ? undefined : () => void apply(t.id)} chevron={!applying}>
              <span className="flex items-center justify-between gap-2">
                <span className="font-semibold">{t.name}</span>
                <span className="text-[13px] text-secondary">{t.units.length}単元</span>
              </span>
            </ListRow>
          ))}
        </ListGroup>
      )}

      {groups.map((g) => (
        <ListGroup key={g.section ?? ''} title={g.section ?? undefined}>
          {g.units.map((u) => {
            const s = statusStyle(u.status);
            const body = (
              <span className="flex items-center gap-3">
                <span className="min-w-0 flex-1 break-words">{u.title}</span>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.pill}`}>{s.label}</span>
              </span>
            );
            return readOnly ? (
              <ListRow key={u.id}>{body}</ListRow>
            ) : (
              <ListRow key={u.id} onClick={() => open(u)}>
                {body}
              </ListRow>
            );
          })}
        </ListGroup>
      ))}

      {!readOnly && (
        <div className="px-4">
          <Button variant="plain" onClick={() => open(null)} className="w-full">
            ＋ 単元を追加
          </Button>
        </div>
      )}

      {!readOnly && sheet && (
        <UnitSheet
          key={sheet.key}
          certId={cert.id}
          unit={sheet.unit}
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          onDone={(message) => {
            setSheetOpen(false);
            toast.show(message);
          }}
        />
      )}
    </div>
  );
}
