import { redirect } from 'next/navigation';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { LargeTitle } from '@/components/ui/LargeTitle';
import { ListGroup } from '@/components/ui/ListGroup';
import { signOut } from '@/lib/auth/actions';
import {
  CertificationList,
  DeleteAccountButton,
  DisplayNameForm,
  JoinClassForm,
  LeaveClassButton,
  WeeklyGoalForm,
} from './forms';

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

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <LargeTitle title="設定" />
      <DisplayNameForm initial={profile.display_name} />
      <WeeklyGoalForm initial={profile.weekly_goal_minutes} />
      <CertificationList
        certs={(certs ?? []).map((c) => ({
          id: c.id,
          name: c.name,
          examDate: c.exam_date,
          ended: c.ended_at !== null,
        }))}
      />
      <ListGroup title="クラス">
        {membership ? (
          <>
            <div className="min-h-11 truncate px-4 py-2.5 text-base">
              {className ?? '（クラス名を表示できません）'}
            </div>
            <LeaveClassButton />
          </>
        ) : (
          <JoinClassForm />
        )}
      </ListGroup>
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
