'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';

export function useToast(): { show: (text: string) => void; node: ReactNode } {
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const show = useCallback((text: string) => {
    if (timer.current) clearTimeout(timer.current);
    setToast((t) => ({ text, id: (t?.id ?? 0) + 1 }));
    timer.current = setTimeout(() => setToast(null), 2200);
  }, []);

  const node = (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-[max(16px,env(safe-area-inset-top))] z-[60] flex justify-center px-4"
    >
      {toast && (
        <div
          key={toast.id}
          className="anim-toast flex max-w-full items-center gap-2 rounded-2xl bg-[rgba(28,28,30,0.92)] px-4 py-2.5 text-[15px] font-semibold break-words text-white shadow-lg"
        >
          <Icon name="check" size={20} strokeWidth={3} className="anim-pop shrink-0 text-[#30d158]" />
          <span className="min-w-0">{toast.text}</span>
        </div>
      )}
    </div>
  );

  return { show, node };
}
