'use client';

import { createBrowserClient } from '@supabase/ssr';
import { useState } from 'react';
import type { Database } from '@/lib/supabase/types';

export default function LoginPage() {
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
      options: { scopes: 'email', redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      setError('ログインできませんでした。もう一度お試しください。');
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-bold">資格学習</h1>
      <p className="text-sm text-gray-600">学校の Microsoft アカウントでログインします。</p>
      <button
        type="button"
        onClick={signIn}
        disabled={busy}
        className="rounded bg-blue-600 px-4 py-3 font-semibold text-white disabled:opacity-50"
      >
        Microsoft でログイン
      </button>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </main>
  );
}
