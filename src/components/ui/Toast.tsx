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

  const node = toast ? (
    <div
      key={toast.id}
      role="status"
      className="anim-toast fixed top-[max(16px,env(safe-area-inset-top))] left-1/2 z-[60] flex items-center gap-2 rounded-full bg-[rgba(28,28,30,0.92)] px-4 py-2.5 text-[15px] font-semibold text-white shadow-lg"
    >
      <Icon name="check" size={20} strokeWidth={3} className="anim-pop text-[#30d158]" />
      {toast.text}
    </div>
  ) : null;

  return { show, node };
}
