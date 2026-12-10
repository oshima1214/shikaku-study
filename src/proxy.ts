import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { proxyRedirect } from '@/lib/auth/routing';
import type { Database } from '@/lib/supabase/types';

export async function proxy(request: NextRequest) {
  // Supabase の Redirect URLs に /auth/callback が許可されていないと、Site URL（/）に
  // ?code= や ?error= を付けて戻ってくる。その場合もコールバックで処理する。
  const { searchParams } = request.nextUrl;
  if (
    request.nextUrl.pathname === '/' &&
    (searchParams.has('code') || searchParams.has('error'))
  ) {
    const url = request.nextUrl.clone();
    url.pathname = '/auth/callback';
    return NextResponse.redirect(url);
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // 更新された cookie を引き継いでリダイレクトする
  const redirectTo = (path: string) => {
    const res = NextResponse.redirect(new URL(path, request.url));
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    return res;
  };

  // getClaims は JWT の署名を手元で確かめる（非対称鍵のプロジェクトでは Auth サーバーへの
  // 問い合わせが要らない）。期限切れならここでトークンを更新し、cookie に書き戻す。
  const { data: claimsData } = await supabase.auth.getClaims();
  const signedIn = Boolean(claimsData?.claims?.sub);

  // ここでは DB を読まない（毎回 1 往復かかるため）。ロールによる振り分けは、
  // どのみちプロフィールを読む各レイアウトとトップ画面で行う。
  const to = proxyRedirect(request.nextUrl.pathname, signedIn);
  return to === null ? response : redirectTo(to);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|sw\\.js$|manifest\\.webmanifest$|icons/|apple-icon|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)'],
};
