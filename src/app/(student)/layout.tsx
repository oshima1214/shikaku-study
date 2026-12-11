import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignOutButton } from '@/components/SignOutButton';
import { TabBar, type TabItem } from '@/components/TabBar';
import { Icon } from '@/components/ui/Icon';
import { studentAreaRedirect } from '@/lib/auth/routing';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  // プロフィールと未読数は互いに関係がないので、同時に問い合わせる
  const supabase = await createServerSupabase();
  const [profile, { data: unread }] = await Promise.all([
    getCurrentProfile(),
    supabase.rpc('chat_unread_count'),
  ]);
  if (!profile) redirect('/login');
  const away = studentAreaRedirect(profile.role);
  if (away) redirect(away);
  const tabs: TabItem[] = [
    // 進捗と予定は本人の操作でしか変わらず、操作のたびに作り直される（revalidatePath）ので、
    // 先読みしておいた内容を出しても古くならない。チャットは新しさが大事なので先読みしない。
    { href: '/home', label: 'ホーム', icon: 'home' },
    { href: '/progress', label: '進捗', icon: 'rings', prefetchAll: true },
    { href: '/schedule', label: '予定', icon: 'calendar', prefetchAll: true },
    { href: '/chat', label: 'チャット', icon: 'chat', activeIcon: 'chatFill', badge: unread ?? 0 },
    { href: '/ranking', label: 'みんなの記録', icon: 'people' },
  ];
  return (
    <div className="mx-auto min-h-screen max-w-xl pb-[120px]">
      <header className="app-header flex items-center justify-between px-4 py-3">
        {/* ホームでは空の色の上に出るので、白い下地を付けて読めるようにする */}
        <span className="truncate rounded-full bg-white/80 px-2.5 py-1 text-[13px] font-semibold text-secondary">{profile.display_name}</span>
        <div className="flex shrink-0 gap-2">
          <Link
            href="/settings"
            aria-label="設定"
            className="press flex size-11 items-center justify-center rounded-full bg-white text-secondary shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
          >
            <Icon name="settings" size={20} />
          </Link>
          <SignOutButton />
        </div>
      </header>
      {children}
      <TabBar items={tabs} />
    </div>
  );
}
