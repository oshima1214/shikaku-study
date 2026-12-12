import type { ReactNode } from 'react';

/** 設定画面のまとまり。アイコン付きの太い見出しの下に、欄を並べる */
export function SettingsSection({ icon, title, children }: { icon: string; title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 px-5 text-[20px] font-extrabold">
        <span aria-hidden className="flex size-8 items-center justify-center rounded-[10px] bg-[#E8F1FF] text-[18px]">
          {icon}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}
