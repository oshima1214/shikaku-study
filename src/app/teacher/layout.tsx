import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignOutButton } from '@/components/SignOutButton';
import { TabBar } from '@/components/TabBar';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login');
  if (profile.role !== 'teacher') redirect('/');
  const supabase = await createServerSupabase();
  const { data: unread } = await supabase.rpc('chat_unread_count');
  const tabs = [
    { href: '/teacher', label: '生徒' },
    { href: '/teacher/chat', label: 'チャット', badge: unread ?? 0 },
  ];
  return (
    <div className="mx-auto min-h-screen max-w-4xl pb-20">
      <header className="flex items-center justify-between px-4 py-3">
        <Link href="/teacher" className="truncate text-sm text-gray-600">
          {profile.display_name}（先生）
        </Link>
        <SignOutButton />
      </header>
      {children}
      <TabBar items={tabs} />
    </div>
  );
}
