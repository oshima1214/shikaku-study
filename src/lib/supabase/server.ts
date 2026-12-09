import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { cache } from 'react';
import type { Database, Profile } from './types';

export async function createServerSupabase(): Promise<SupabaseClient<Database>> {
  const cookieStore = await cookies();
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (list) => {
          try {
            list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Server Component からは書けない。更新は proxy 側で行う。
          }
        },
      },
    },
  );
}

/**
 * ログイン中ユーザーのプロフィール。未ログイン・未作成なら null。
 * 1回の表示の中では結果を使い回す（layout と page で二重に問い合わせない）。
 * 本人確認は RPC 側で行われる（PostgREST が JWT を検証し、auth.uid() で本人の行だけを返す）
 * ので、ここで auth.getUser() を呼んで Auth サーバーへ問い合わせる必要はない。
 */
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('get_my_profile');
  if (error || !data || data.length === 0) return null;
  return data[0];
});
