'use client';

import { createBrowserClient } from '@supabase/ssr';
import { useState } from 'react';
import type { Database } from '@/lib/supabase/types';

function MicrosoftMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 21 21" aria-hidden="true" className="shrink-0">
      <rect x="1" y="1" width="9" height="9" fill="#F25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
      <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
      <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
    </svg>
  );
}

export function LoginButton() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function signIn() {
    setBusy(true);
    setError(null);
    try {
      const supabase = createBrowserClient<Database>(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      );
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'azure',
        options: {
          scopes: 'email',
          redirectTo: `${window.location.origin}/auth/callback`,
          // 前回のアカウントで自動的に入らず、毎回アカウントを選べるようにする
          queryParams: { prompt: 'select_account' },
        },
      });
      if (error) {
        setError(`ログインできませんでした（${error.message}）`);
        setBusy(false);
      }
    } catch {
      setError('ログインできませんでした。もう一度お試しください');
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={signIn}
        disabled={busy}
        className="press flex min-h-14 w-full items-center justify-center gap-3 rounded-list bg-black px-5 text-[17px] font-semibold text-white disabled:bg-disabled"
      >
        <MicrosoftMark />
        Microsoft でログイン
      </button>
      {error && (
        <p role="alert" className="w-full break-words rounded-field bg-alert-soft p-3 text-sm font-semibold text-alert-text">
          {error}
        </p>
      )}
    </>
  );
}
