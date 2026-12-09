import { redirect } from 'next/navigation';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import {
  AddCertificationForm,
  CertificationItem,
  DeleteAccountButton,
  DisplayNameForm,
  JoinClassForm,
  LeaveClassButton,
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
    <main className="flex flex-col gap-8 px-4 pb-8">
      <h1 className="text-xl font-bold">設定</h1>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">表示名</h2>
        <DisplayNameForm initial={profile.display_name} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">資格</h2>
        <ul className="flex flex-col gap-3">
          {(certs ?? []).map((c) => (
            <CertificationItem
              key={c.id}
              id={c.id}
              name={c.name}
              examDate={c.exam_date}
              ended={c.ended_at !== null}
            />
          ))}
        </ul>
        <AddCertificationForm />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">クラス</h2>
        {membership ? (
          <>
            <p className="break-words">{className ?? '（クラス名を表示できません）'}</p>
            <LeaveClassButton />
          </>
        ) : (
          <JoinClassForm />
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">アカウント</h2>
        <DeleteAccountButton />
      </section>
    </main>
  );
}
