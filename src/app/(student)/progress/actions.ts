'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createServerSupabase } from '@/lib/supabase/server';
import { validateStudyLog } from '@/lib/validation';

export type LogState = { error?: string };

const SAVE_ERROR = '保存できませんでした。もう一度お試しください';

async function requireUser() {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect('/login');
  return { supabase, user: auth.user };
}

function field(formData: FormData, key: string): string {
  return String(formData.get(key) ?? '');
}

export async function saveStudyLog(_prev: LogState, formData: FormData): Promise<LogState> {
  const { supabase } = await requireUser();
  const v = validateStudyLog({
    certification_id: field(formData, 'certification_id'),
    studied_on: field(formData, 'studied_on'),
    minutes: field(formData, 'minutes'),
    memo: field(formData, 'memo'),
    score: field(formData, 'score'),
    max_score: field(formData, 'max_score'),
  });
  if (!v.ok) return { error: v.error };
  const id = field(formData, 'id');
  const { error } = id
    ? await supabase.from('study_logs').update(v.value).eq('id', id)
    : await supabase.from('study_logs').insert(v.value);
  if (error) return { error: SAVE_ERROR };
  revalidatePath('/progress');
  redirect('/progress');
}

export async function deleteStudyLog(_prev: LogState, formData: FormData): Promise<LogState> {
  const { supabase } = await requireUser();
  const id = field(formData, 'id');
  if (!id) return { error: SAVE_ERROR };
  const { error } = await supabase.from('study_logs').delete().eq('id', id);
  if (error) return { error: '削除できませんでした。もう一度お試しください' };
  revalidatePath('/progress');
  redirect('/progress');
}
