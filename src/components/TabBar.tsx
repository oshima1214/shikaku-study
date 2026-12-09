'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export type TabItem = { href: string; label: string };

export function TabBar({ items }: { items: TabItem[] }) {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-gray-200 bg-white">
      <ul className="mx-auto flex max-w-xl">
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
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
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
