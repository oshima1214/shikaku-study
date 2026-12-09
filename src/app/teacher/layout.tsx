import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignOutButton } from '@/components/SignOutButton';
import { TabBar } from '@/components/TabBar';
import { getCurrentProfile } from '@/lib/supabase/server';

const TEACHER_TABS = [{ href: '/teacher', label: '生徒' }];

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login');
  if (profile.role !== 'teacher') redirect('/');
  return (
    <div className="mx-auto min-h-screen max-w-4xl pb-20">
      <header className="flex items-center justify-between px-4 py-3">
        <Link href="/teacher" className="truncate text-sm text-gray-600">
          {profile.display_name}（先生）
        </Link>
        <SignOutButton />
      </header>
      {children}
      <TabBar items={TEACHER_TABS} />
    </div>
  );
}
