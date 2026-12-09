'use server';

import { redirect } from 'next/navigation';
import { createServerSupabase } from '@/lib/supabase/server';

/** ログアウトしてログイン画面へ戻る。 */
export async function signOut(): Promise<void> {
  const supabase = await createServerSupabase();
  await supabase.auth.signOut().catch(() => undefined);
  redirect('/login');
}
