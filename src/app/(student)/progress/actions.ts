'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createServerSupabase } from '@/lib/supabase/server';
import { validateStudyLog } from '@/lib/validation';

export type ActionResult = { ok: true } | { ok: false; error: string };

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

export async function saveStudyLog(formData: FormData): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const v = validateStudyLog({
    certification_id: field(formData, 'certification_id'),
    studied_on: field(formData, 'studied_on'),
    minutes: field(formData, 'minutes'),
    memo: field(formData, 'memo'),
    score: field(formData, 'score'),
    max_score: field(formData, 'max_score'),
  });
  if (!v.ok) return { ok: false, error: v.error };
  const id = field(formData, 'id');
  const { error } = id
    ? await supabase.from('study_logs').update(v.value).eq('id', id)
    : await supabase.from('study_logs').insert(v.value);
  if (error) return { ok: false, error: SAVE_ERROR };
  revalidatePath('/progress');
  return { ok: true };
}

export async function deleteStudyLog(id: string): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (!id) return { ok: false, error: SAVE_ERROR };
  const { error } = await supabase.from('study_logs').delete().eq('id', id);
  if (error) return { ok: false, error: '削除できませんでした。もう一度お試しください' };
  revalidatePath('/progress');
  return { ok: true };
}
