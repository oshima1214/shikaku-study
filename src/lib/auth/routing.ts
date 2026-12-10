import type { Profile } from '@/lib/supabase/types';

type Role = Profile['role'];

const startsWithPath = (pathname: string, base: string) =>
  pathname === base || pathname.startsWith(`${base}/`);

/**
 * proxy での振り分け。ログインしているかだけで決め、DB は読まない
 * （ロールの確認は、どのみちプロフィールを読む各レイアウトで行う）。
 * ログイン済みでログイン画面に来たときは、ログイン画面がプロフィールを読めた場合だけトップへ戻す
 * （ここで戻すと、プロフィールを読めないときにトップとログイン画面を行き来し続けるため）。
 * 移す先の道を返す。そのまま通すなら null。
 */
export function proxyRedirect(pathname: string, signedIn: boolean): string | null {
  if (startsWithPath(pathname, '/auth')) return null; // OAuth コールバック
  if (signedIn) return null;
  return startsWithPath(pathname, '/login') ? null : '/login';
}

/** 生徒の画面に入れないときの移す先。入れるなら null */
export function studentAreaRedirect(role: Role): string | null {
  if (role === null) return '/onboarding';
  return role === 'teacher' ? '/teacher' : null;
}

/** 先生の画面に入れないときの移す先。入れるなら null */
export function teacherAreaRedirect(role: Role): string | null {
  if (role === null) return '/onboarding';
  return role === 'teacher' ? null : '/progress';
}
