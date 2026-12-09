'use client';

import { createBrowserClient } from '@supabase/ssr';
import { useState } from 'react';
import type { Database } from '@/lib/supabase/types';

export function LoginButton() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function signIn() {
    setBusy(true);
    setError(null);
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
  }

  return (
    <>
      <button
        type="button"
        onClick={signIn}
        disabled={busy}
        className="rounded bg-blue-600 px-4 py-3 font-semibold text-white disabled:opacity-50"
      >
        Microsoft でログイン
      </button>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </>
  );
}
