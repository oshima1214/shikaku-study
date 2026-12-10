'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { guardedHref } from '@/lib/forms/dirty';

/**
 * 保存していない変更があるあいだ、
 * - アプリ内のリンク（タブなど）で移ろうとしたら確認の画面を出す
 * - タブを閉じる・再読み込みするときはブラウザの確認を出す
 * 返す要素（確認の画面）をコンポーネントのどこかに置く。
 */
export function useUnsavedChangesGuard(dirty: boolean): ReactNode {
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const dirtyRef = useRef(dirty);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    // 捕捉の段階で拾うので、Next の Link の移動より先に止められる
    const onClick = (e: MouseEvent) => {
      if (!dirtyRef.current) return;
      const anchor = (e.target as Element | null)?.closest?.('a[href]');
      if (!(anchor instanceof HTMLAnchorElement)) return;
      const href = guardedHref(
        {
          href: anchor.href,
          target: anchor.target,
          download: anchor.hasAttribute('download'),
          button: e.button,
          metaKey: e.metaKey,
          ctrlKey: e.ctrlKey,
          shiftKey: e.shiftKey,
          altKey: e.altKey,
          defaultPrevented: e.defaultPrevented,
        },
        window.location.href,
      );
      if (!href) return;
      e.preventDefault();
      e.stopPropagation();
      setPendingHref(href);
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [dirty]);

  const leave = () => {
    const href = pendingHref;
    setPendingHref(null);
    dirtyRef.current = false;
    if (href) router.push(href);
  };

  return (
    <Sheet open={pendingHref !== null} onClose={() => setPendingHref(null)} title="保存していない変更">
      <div className="flex flex-col gap-3">
        <p className="text-center text-base">保存していない変更があります。</p>
        <p className="text-center text-sm text-secondary">このまま移動すると、変更は失われます。</p>
        <Button variant="destructive" onClick={leave} className="min-h-11 w-full">
          保存せずに移動
        </Button>
        <Button variant="plain" onClick={() => setPendingHref(null)} className="min-h-11 w-full">
          このページに残る
        </Button>
      </div>
    </Sheet>
  );
}
