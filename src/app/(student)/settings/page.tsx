import { UnsavedChangesProvider } from '@/components/unsaved/UnsavedChanges';
import { redirect } from 'next/navigation';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { LargeTitle } from '@/components/ui/LargeTitle';
import { SettingsSection } from '@/components/ui/SettingsSection';
import { ListGroup } from '@/components/ui/ListGroup';
import { SignOutButton } from '@/components/SignOutButton';
import {
  CertificationList,
  ClassSection,
  DeleteAccountButton,
  DisplayNameForm,
  PetForm,
  ShareStudyTimeForm,
  WeeklyGoalForm,
} from './forms';
import { NotificationSection } from './NotificationSection';
import { DEFAULT_NOTIFICATION_SETTINGS } from '@/lib/notifications/validation';

export default async function SettingsPage() {
  const supabase = await createServerSupabase();

  // 資格の一覧は本人の ID が要らないので、プロフィールを待たずに投げておく
  const certsPromise = supabase
    .from('certifications')
    .select('id, name, exam_date, ended_at')
    .order('created_at');
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login');

  // 所属クラス（所属 → クラス名の順に読む）と通知設定は互いに関係がないので、同時に進める
  const loadClass = async (): Promise<{ joined: boolean; className: string | null }> => {
    const { data: membership } = await supabase
      .from('class_members')
      .select('class_id')
      .eq('student_id', profile.id)
      .maybeSingle();
    if (!membership) return { joined: false, className: null };
    const { data: cls } = await supabase
      .from('classes')
      .select('id, name')
      .eq('id', membership.class_id)
      .maybeSingle();
    return { joined: true, className: cls?.name ?? null };
  };
  const [{ data: certs }, { joined, className }, { data: ns }] = await Promise.all([
    certsPromise,
    loadClass(),
    supabase
      .from('notification_settings')
      .select('daily_enabled, daily_time, daily_message, idle_enabled, idle_days, idle_message')
      .eq('user_id', profile.id)
      .maybeSingle(),
  ]);
  const notification = ns
    ? { ...ns, daily_time: ns.daily_time.slice(0, 5) }
    : DEFAULT_NOTIFICATION_SETTINGS;

  return (
    <UnsavedChangesProvider>
    <main className="mx-auto flex w-full max-w-xl flex-col gap-8 pb-4">
      <LargeTitle title="設定" />
      <SettingsSection icon="🧑" title="プロフィール">
        <DisplayNameForm initial={profile.display_name} />
      </SettingsSection>
      <SettingsSection icon="📚" title="勉強">
        <CertificationList
          certs={(certs ?? []).map((c) => ({
            id: c.id,
            name: c.name,
            examDate: c.exam_date,
            ended: c.ended_at !== null,
          }))}
        />
        <WeeklyGoalForm initial={profile.weekly_goal_minutes} />
      </SettingsSection>
      <SettingsSection icon="🐱" title="ペット">
        <PetForm initialPet={profile.pet_id} initialMotion={profile.pet_motion} />
      </SettingsSection>
      <SettingsSection icon="👥" title="クラスとみんなの記録">
        <ClassSection joined={joined} className={className} />
        <ShareStudyTimeForm initial={profile.share_study_time} />
      </SettingsSection>
      <SettingsSection icon="🔔" title="通知">
        <NotificationSection initial={notification} />
      </SettingsSection>
      <SettingsSection icon="⚙️" title="アカウント">
        <ListGroup>
          <SignOutButton variant="row" />
          <DeleteAccountButton />
        </ListGroup>
      </SettingsSection>
    </main>
    </UnsavedChangesProvider>
  );
}
