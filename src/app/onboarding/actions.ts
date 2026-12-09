'use server';

import { redirect } from 'next/navigation';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { createServerSupabase } from '@/lib/supabase/server';
import { verifyInviteCode } from '@/lib/invite';

export async function startAsStudent(): Promise<void> {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect('/login');
  const { error } = await supabase.rpc('set_role_student');
  if (error) throw new Error('ロールを設定できませんでした');
  redirect('/');
}

export type TeacherState = { error?: string };

export async function startAsTeacher(_prev: TeacherState, formData: FormData): Promise<TeacherState> {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect('/login');

  const code = String(formData.get('code') ?? '');
  if (!verifyInviteCode(code, process.env.TEACHER_INVITE_CODE)) {
    return { error: '招待コードが違います' };
  }
  const admin = createAdminSupabase();
  const { error } = await admin
    .from('profiles')
    .update({ role: 'teacher' })
    .eq('id', auth.user.id)
    .is('role', null);
  if (error) return { error: 'ロールを設定できませんでした' };
  redirect('/');
}
