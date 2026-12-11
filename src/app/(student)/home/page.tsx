import { redirect } from 'next/navigation';
import { HomeTimer } from '@/components/home/HomeTimer';
import { todayJST } from '@/lib/date';
import { findPet } from '@/lib/pets';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { buildProgressView } from '@/lib/views/student';

export default async function HomePage() {
  const supabase = await createServerSupabase();
  // 互いに関係のない問い合わせなので、同時に投げる。記録の画面に出す資格と単元だけを読む
  const today = todayJST();
  const [profile, { data: certs }, { data: units }, { data: todayLogs }] = await Promise.all([
    getCurrentProfile(),
    supabase.from('certifications').select('id, student_id, name, exam_date, ended_at, created_at').order('created_at'),
    supabase
      .from('cert_units')
      .select('id, student_id, certification_id, section, title, status, position, created_at, updated_at')
      .order('position'),
    supabase.from('study_logs').select('minutes').eq('studied_on', today),
  ]);
  if (!profile) redirect('/login');
  const model = buildProgressView(certs ?? [], [], [], units ?? [], today);
  return (
    <main className="mx-auto w-full max-w-xl">
      <HomeTimer
        userId={profile.id}
        pet={findPet(profile.pet_id)}
        motion={profile.pet_motion}
        certs={model.certs.map((c) => ({ id: c.id, name: c.name, units: c.units }))}
        today={today}
        todayMinutes={(todayLogs ?? []).reduce((sum, l) => sum + l.minutes, 0)}
      />
    </main>
  );
}
