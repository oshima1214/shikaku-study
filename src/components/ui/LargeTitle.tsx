import type { ReactNode } from 'react';

export function LargeTitle({
  title,
  eyebrow,
  trailing,
}: {
  title: string;
  eyebrow?: string;
  trailing?: ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-3 px-5 pt-2 pb-3">
      <div className="min-w-0">
        {eyebrow && <p className="text-[13px] font-semibold text-secondary">{eyebrow}</p>}
        <h1 className="text-[34px] leading-tight font-extrabold tracking-tight">{title}</h1>
      </div>
      {trailing && <div className="shrink-0">{trailing}</div>}
    </div>
  );
}
