'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { validateClassName } from '@/lib/validation';

export type TeacherState = { error?: string; ok?: boolean };

async function requireTeacher() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login');
  if (profile.role !== 'teacher') redirect('/');
  return { supabase: await createServerSupabase() };
}

export async function createClass(_prev: TeacherState, formData: FormData): Promise<TeacherState> {
  const { supabase } = await requireTeacher();
  const v = validateClassName(String(formData.get('name') ?? ''));
  if (!v.ok) return { error: v.error };
  const { data, error } = await supabase.rpc('create_class', { p_name: v.value });
  if (error) return { error: error.message };
  revalidatePath('/teacher');
  redirect(`/teacher/classes/${data.id}`);
}

export async function joinClassAsTeacher(_prev: TeacherState, formData: FormData): Promise<TeacherState> {
  const { supabase } = await requireTeacher();
  const code = String(formData.get('code') ?? '').trim();
  if (code.length === 0) return { error: '先生用コードを入れてください' };
  const { data: classId, error } = await supabase.rpc('join_class_as_teacher', { p_code: code });
  if (error) return { error: error.message };
  revalidatePath('/teacher');
  redirect(`/teacher/classes/${classId}`);
}
