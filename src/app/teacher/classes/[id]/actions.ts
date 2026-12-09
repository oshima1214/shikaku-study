'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';

export type ClassActionState = { error?: string; ok?: boolean };

async function requireTeacher() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login');
  if (profile.role !== 'teacher') redirect('/');
  return { supabase: await createServerSupabase() };
}

export async function removeStudent(_prev: ClassActionState, formData: FormData): Promise<ClassActionState> {
  const { supabase } = await requireTeacher();
  const classId = String(formData.get('class_id') ?? '');
  const studentId = String(formData.get('student_id') ?? '');
  const { error } = await supabase.rpc('remove_student', { p_class: classId, p_student: studentId });
  if (error) return { error: error.message };
  revalidatePath(`/teacher/classes/${classId}`);
  return { ok: true };
}

export async function closeClass(_prev: ClassActionState, formData: FormData): Promise<ClassActionState> {
  const { supabase } = await requireTeacher();
  const classId = String(formData.get('class_id') ?? '');
  const { error } = await supabase.rpc('close_class', { p_class: classId });
  if (error) return { error: error.message };
  revalidatePath('/teacher');
  revalidatePath(`/teacher/classes/${classId}`);
  return { ok: true };
}
