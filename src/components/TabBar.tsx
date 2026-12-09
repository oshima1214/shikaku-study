'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export type TabItem = { href: string; label: string; badge?: number };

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
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-gray-200 bg-white">
      <ul className="mx-auto flex max-w-xl">
        {items.map((item) => {
          const badge = item.badge === undefined ? null : badgeLabel(item.badge);
          const active = activeHref === item.href;
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`block py-3 text-center text-sm font-semibold ${
                  active ? 'border-t-2 border-blue-600 text-blue-600' : 'text-gray-500'
                }`}
              >
                {item.label}
                {badge !== null && (
                  <span
                    className="ml-1 inline-block min-w-5 rounded-full bg-red-600 px-1.5 text-xs leading-5 text-white"
                    aria-label={`未読${badge}件`}
                  >
                    {badge}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
