import { NextResponse, type NextRequest } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const failTo = (reason: string) =>
    NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(reason)}`);

  // Microsoft / Supabase 側で失敗したときは error と error_description が付いて戻ってくる
  const providerError = searchParams.get('error_description') ?? searchParams.get('error');
  if (providerError) return failTo(providerError);

  const code = searchParams.get('code');
  if (!code) return failTo('ログインの情報が届きませんでした');

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return failTo(error.message);
  return NextResponse.redirect(`${origin}/`);
}
