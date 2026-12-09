import { redirect } from 'next/navigation';
import { SignOutButton } from '@/components/SignOutButton';
import { getCurrentProfile } from '@/lib/supabase/server';
import { startAsStudent } from './actions';
import { TeacherForm } from './teacher-form';

export default async function OnboardingPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login');
  if (profile.role !== null) redirect('/');

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-8 p-6">
      <h1 className="text-2xl font-bold">はじめに</h1>
      <p className="text-sm text-gray-600">{profile.display_name} さん、使い方を選んでください。</p>
      <form action={startAsStudent}>
        <button
          type="submit"
          className="w-full rounded bg-blue-600 px-4 py-3 font-semibold text-white"
        >
          生徒としてはじめる
        </button>
      </form>
      <TeacherForm />
      <div className="flex items-center justify-between border-t pt-4 text-sm text-gray-600">
        <span>別のアカウントで入る</span>
        <SignOutButton />
      </div>
    </main>
  );
}
