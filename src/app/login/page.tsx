import { redirect } from 'next/navigation';
import { Icon } from '@/components/ui/Icon';
import { getCurrentProfile } from '@/lib/supabase/server';
import { LoginButton } from './LoginButton';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  // ログイン済みならトップへ（トップがロールに合わせて振り分ける）
  if (await getCurrentProfile()) redirect('/');
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col items-center justify-center gap-5 p-6 text-center">
      <div
        aria-hidden="true"
        className="anim-pop flex size-24 items-center justify-center rounded-[22px] bg-gradient-to-br from-[#0A84FF] to-[#8E4EC6] text-white shadow-[0_8px_24px_rgba(10,132,255,0.35)]"
      >
        <Icon name="rings" size={52} />
      </div>
      <h1 className="text-[34px] leading-tight font-extrabold tracking-tight">資格学習</h1>
      <p className="text-base text-secondary">Microsoft アカウントでログインします。</p>
      <div className="flex w-full flex-col gap-4 pt-2">
        <LoginButton />
        {error && (
          <div role="alert" className="break-words rounded-field bg-alert-soft p-3 text-left text-sm text-alert-text">
            <p className="font-semibold">ログインできませんでした。</p>
            <p className="mt-1">理由: {error.slice(0, 300)}</p>
          </div>
        )}
      </div>
    </main>
  );
}
