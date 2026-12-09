import { redirect } from 'next/navigation';
import { SignOutButton } from '@/components/SignOutButton';
import { Card } from '@/components/ui/Card';
import { getCurrentProfile } from '@/lib/supabase/server';
import { startAsStudent } from './actions';
import { TeacherForm } from './teacher-form';

export default async function OnboardingPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login');
  if (profile.role !== null) redirect('/');

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center gap-5 p-5">
      <div className="px-1">
        <h1 className="text-[34px] leading-tight font-extrabold tracking-tight">はじめに</h1>
        <p className="mt-1 break-words text-base text-secondary">
          {profile.display_name} さん、使い方を選んでください。
        </p>
      </div>
      <Card>
        <form action={startAsStudent} className="flex flex-col gap-3">
          <h2 className="text-[17px] font-bold">生徒として</h2>
          <p className="text-sm text-secondary">勉強の記録と予定を管理します。</p>
          <button
            type="submit"
            className="press min-h-12 w-full rounded-field bg-accent px-5 text-[17px] font-semibold text-white hover:bg-accent-pressed"
          >
            生徒としてはじめる
          </button>
        </form>
      </Card>
      <TeacherForm />
      <div className="flex min-h-11 items-center justify-between px-2 text-sm text-secondary">
        <span>別のアカウントで入る</span>
        <SignOutButton />
      </div>
    </main>
  );
}
