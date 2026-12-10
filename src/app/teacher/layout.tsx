import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignOutButton } from '@/components/SignOutButton';
import { TabBar, type TabItem } from '@/components/TabBar';
import { teacherAreaRedirect } from '@/lib/auth/routing';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  // プロフィールと未読数は互いに関係がないので、同時に問い合わせる
  const supabase = await createServerSupabase();
  const [profile, { data: unread }] = await Promise.all([
    getCurrentProfile(),
    supabase.rpc('chat_unread_count'),
  ]);
  if (!profile) redirect('/login');
  const away = teacherAreaRedirect(profile.role);
  if (away) redirect(away);
  const tabs: TabItem[] = [
    { href: '/teacher', label: '生徒', icon: 'people' },
    { href: '/teacher/chat', label: 'チャット', icon: 'chat', activeIcon: 'chatFill', badge: unread ?? 0 },
  ];
  return (
    <div className="mx-auto min-h-screen max-w-4xl pb-[120px]">
      <header className="app-header flex items-center justify-between px-4 py-3">
        <Link href="/teacher" className="truncate text-[13px] font-semibold text-secondary">
          {profile.display_name}（先生）
        </Link>
        <SignOutButton />
      </header>
      {children}
      <TabBar items={tabs} />
    </div>
  );
}
