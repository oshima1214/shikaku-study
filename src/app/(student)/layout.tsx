import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignOutButton } from '@/components/SignOutButton';
import { TabBar } from '@/components/TabBar';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login');
  const supabase = await createServerSupabase();
  const { data: unread } = await supabase.rpc('chat_unread_count');
  const tabs = [
    { href: '/progress', label: '進捗' },
    { href: '/schedule', label: '予定' },
    { href: '/chat', label: 'チャット', badge: unread ?? 0 },
  ];
  return (
    <div className="mx-auto min-h-screen max-w-xl pb-20">
      <header className="flex items-center justify-between px-4 py-3">
        <span className="truncate text-sm text-gray-600">{profile.display_name}</span>
        <div className="flex shrink-0 gap-2">
          <Link href="/settings" className="rounded border border-gray-300 px-3 py-1 text-sm">
            設定
          </Link>
          <SignOutButton />
        </div>
      </header>
      {children}
      <TabBar items={tabs} />
    </div>
  );
}
