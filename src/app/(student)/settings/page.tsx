import { redirect } from 'next/navigation';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { LargeTitle } from '@/components/ui/LargeTitle';
import { ListGroup } from '@/components/ui/ListGroup';
import { signOut } from '@/lib/auth/actions';
import {
  CertificationList,
  ClassSection,
  DeleteAccountButton,
  DisplayNameForm,
  WeeklyGoalForm,
} from './forms';
import { NotificationSection } from './NotificationSection';
import { DEFAULT_NOTIFICATION_SETTINGS } from '@/lib/notifications/validation';

export default async function SettingsPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login');
  const supabase = await createServerSupabase();

  const { data: certs } = await supabase
    .from('certifications')
    .select('id, name, exam_date, ended_at')
    .order('created_at');

  const { data: membership } = await supabase
    .from('class_members')
    .select('class_id')
    .eq('student_id', profile.id)
    .maybeSingle();
  let className: string | null = null;
  if (membership) {
    const { data: cls } = await supabase
      .from('classes')
      .select('id, name')
      .eq('id', membership.class_id)
      .maybeSingle();
    className = cls?.name ?? null;
  }

  const { data: ns } = await supabase
    .from('notification_settings')
    .select('daily_enabled, daily_time, daily_message, idle_enabled, idle_days, idle_message')
    .eq('user_id', profile.id)
    .maybeSingle();
  const notification = ns
    ? { ...ns, daily_time: ns.daily_time.slice(0, 5) }
    : DEFAULT_NOTIFICATION_SETTINGS;

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <LargeTitle title="設定" />
      <DisplayNameForm initial={profile.display_name} />
      <WeeklyGoalForm initial={profile.weekly_goal_minutes} />
      <NotificationSection initial={notification} />
      <CertificationList
        certs={(certs ?? []).map((c) => ({
          id: c.id,
          name: c.name,
          examDate: c.exam_date,
          ended: c.ended_at !== null,
        }))}
      />
      <ClassSection joined={Boolean(membership)} className={className} />
      <ListGroup title="アカウント">
        <form action={signOut}>
          <button
            type="submit"
            className="press flex min-h-11 w-full items-center px-4 py-2.5 text-left text-base text-accent active:bg-ground"
          >
            ログアウト
          </button>
        </form>
        <DeleteAccountButton />
      </ListGroup>
    </main>
  );
}
