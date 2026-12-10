'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useUnsavedChangesGuard } from '@/components/useUnsavedChangesGuard';
import { withDirtyKey } from '@/lib/forms/dirty';

type Ctx = { report: (key: string, dirty: boolean) => void };
const UnsavedCtx = createContext<Ctx | null>(null);

/**
 * 画面の中のどこかに保存していない変更があるかをまとめて見て、確認の画面を1つだけ出す。
 * 設定画面のように、保存ボタンが複数ある画面を包む。
 */
export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const [dirtyKeys, setDirtyKeys] = useState<ReadonlySet<string>>(() => new Set());
  const report = useCallback((key: string, dirty: boolean) => {
    setDirtyKeys((prev) => withDirtyKey(prev, key, dirty));
  }, []);
  const guard = useUnsavedChangesGuard(dirtyKeys.size > 0);
  const value = useMemo(() => ({ report }), [report]);
  return (
    <UnsavedCtx.Provider value={value}>
      {children}
      {guard}
    </UnsavedCtx.Provider>
  );
}

/** このフォームに保存していない変更があるかを知らせる。Provider の外では何もしない */
export function useReportUnsaved(key: string, dirty: boolean) {
  const ctx = useContext(UnsavedCtx);
  useEffect(() => {
    if (!ctx) return;
    ctx.report(key, dirty);
  }, [ctx, key, dirty]);
  useEffect(() => {
    if (!ctx) return;
    return () => ctx.report(key, false);
  }, [ctx, key]);
}

/** 保存ボタンの上に出す「保存していない変更があります」 */
export function UnsavedNotice({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <p role="status" className="flex items-center gap-2 rounded-field bg-teacher-soft px-3 py-2 text-[13px] font-semibold text-teacher-text">
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-teacher-text" />
      保存していない変更があります
    </p>
  );
}
