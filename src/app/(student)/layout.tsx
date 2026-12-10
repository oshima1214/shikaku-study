import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignOutButton } from '@/components/SignOutButton';
import { TabBar, type TabItem } from '@/components/TabBar';
import { Icon } from '@/components/ui/Icon';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  // プロフィールと未読数は互いに関係がないので、同時に問い合わせる
  const supabase = await createServerSupabase();
  const [profile, { data: unread }] = await Promise.all([
    getCurrentProfile(),
    supabase.rpc('chat_unread_count'),
  ]);
  if (!profile) redirect('/login');
  const tabs: TabItem[] = [
    { href: '/progress', label: '進捗', icon: 'rings' },
    { href: '/schedule', label: '予定', icon: 'calendar' },
    { href: '/chat', label: 'チャット', icon: 'chat', activeIcon: 'chatFill', badge: unread ?? 0 },
  ];
  return (
    <div className="mx-auto min-h-screen max-w-xl pb-[120px]">
      <header className="app-header flex items-center justify-between px-4 py-3">
        <span className="truncate text-[13px] font-semibold text-secondary">{profile.display_name}</span>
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
