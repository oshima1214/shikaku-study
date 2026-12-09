import { redirect } from 'next/navigation';
import { getCurrentProfile } from '@/lib/supabase/server';

export default async function Home() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login');
  if (profile.role === null) redirect('/onboarding');
  redirect(profile.role === 'teacher' ? '/teacher' : '/progress');
}
