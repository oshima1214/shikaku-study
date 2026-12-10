'use client';

import { useState, useTransition } from 'react';
import { signOut } from '@/lib/auth/actions';
import { Icon } from '@/components/ui/Icon';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';

/** ログアウトの前に「ログアウトしますか？」を確かめる。icon は上の丸いボタン、row は設定画面の行。 */
export function SignOutButton({ variant = 'icon' }: { variant?: 'icon' | 'row' }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const confirm = () => {
    startTransition(async () => {
      await signOut();
    });
  };

  return (
    <>
      {variant === 'icon' ? (
        <button
          type="button"
          aria-label="ログアウト"
          onClick={() => setOpen(true)}
          className="press flex size-11 items-center justify-center rounded-full bg-white text-secondary shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
        >
          <Icon name="logout" size={20} />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="press flex min-h-11 w-full items-center px-4 py-2.5 text-left text-base text-accent active:bg-ground"
        >
          ログアウト
        </button>
      )}
      <Sheet open={open} onClose={() => !pending && setOpen(false)} title="ログアウト">
        <div className="flex flex-col gap-3">
          <p className="text-center text-base">ログアウトしますか？</p>
          <p className="text-center text-sm text-secondary">もう一度使うときは、Microsoft アカウントでログインし直します。</p>
          <Button variant="destructive" onClick={confirm} disabled={pending} className="min-h-11 w-full">
            {pending ? 'ログアウトしています…' : 'ログアウトする'}
          </Button>
          <Button variant="plain" onClick={() => setOpen(false)} disabled={pending} className="min-h-11 w-full">
            キャンセル
          </Button>
        </div>
      </Sheet>
    </>
  );
}
