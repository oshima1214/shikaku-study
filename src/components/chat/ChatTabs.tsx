import Link from 'next/link';

const TABS = [
  { key: 'class', href: '/chat', label: 'クラス' },
  { key: 'ai', href: '/chat/ai', label: 'AI に相談' },
] as const;

/** 生徒のチャット画面の上に出す「クラス / AI に相談」の切り替え（見た目は SegmentedControl、中身はリンク） */
export function ChatTabs({ active }: { active: 'class' | 'ai' }) {
  return (
    <nav aria-label="チャットの切り替え" className="collapse-with-keyboard border-b-[0.5px] border-black/10 bg-white/80 px-4 py-2 backdrop-blur-xl backdrop-saturate-150">
      <div className="grid grid-cols-2 rounded-[9px] bg-[#7676801f] p-0.5">
        {TABS.map((t) => {
          const on = t.key === active;
          return (
            <Link
              key={t.key}
              href={t.href}
              aria-current={on ? 'page' : undefined}
              className={`flex min-h-11 min-w-0 items-center justify-center rounded-[7px] px-3 text-[13px] font-semibold ${
                on ? 'bg-white text-ink shadow-[0_3px_8px_rgba(0,0,0,0.12),0_3px_1px_rgba(0,0,0,0.04)]' : 'text-[#3c3c43]'
              }`}
            >
              <span className="block min-w-0 truncate">{t.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
