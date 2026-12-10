'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon, type IconName } from '@/components/ui/Icon';

export type TabItem = {
  href: string;
  label: string;
  icon: IconName;
  activeIcon?: IconName;
  badge?: number;
  /** データまで丸ごと先読みする（押した瞬間に本物の画面を出す）。新しさが大事な画面には付けない */
  prefetchAll?: boolean;
};

export function badgeLabel(n: number): string | null {
  if (!(n >= 1)) return null;
  return n >= 10 ? '9+' : String(n);
}

export function TabBar({ items }: { items: TabItem[] }) {
  const pathname = usePathname();
  // /teacher と /teacher/chat のように入れ子のタブは、いちばん長く合う 1 つだけを選ぶ
  const activeHref = items
    .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <nav
      aria-label="メインメニュー"
      className="hide-with-keyboard fixed inset-x-0 bottom-0 z-40 h-[84px] border-t-[0.5px] border-black/20 bg-[rgba(249,249,249,0.78)] pb-[env(safe-area-inset-bottom)] backdrop-blur-[20px] backdrop-saturate-[180%]"
    >
      <ul className="mx-auto flex h-full max-w-xl">
        {items.map((item) => {
          const badge = item.badge === undefined ? null : badgeLabel(item.badge);
          const active = activeHref === item.href;
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                prefetch={item.prefetchAll ? true : undefined}
                aria-current={active ? 'page' : undefined}
                className={`press flex h-full flex-col items-center justify-start gap-0.5 pt-2 text-[11px] font-semibold whitespace-nowrap ${
                  active ? 'text-accent' : 'text-secondary'
                }`}
              >
                <span className="relative">
                  <Icon name={active && item.activeIcon ? item.activeIcon : item.icon} size={26} />
                  {badge !== null && (
                    <span
                      className="anim-pop absolute -top-1 -right-3 inline-block min-w-[18px] rounded-full bg-alert px-1 text-center text-[11px] leading-[18px] font-bold text-white"
                    >
                      <span aria-hidden="true">{badge}</span>
                      <span className="sr-only">未読{badge}件</span>
                    </span>
                  )}
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
