'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createServerSupabase } from '@/lib/supabase/server';
import { validateStudyLog, validateUnitAdvance } from '@/lib/validation';

/** warning: 保存はできたが、一部（単元の状態など）を変えられなかったときの知らせ */
/** advanced: 記録と一緒に実際に進んだ単元の数（単元を選んだときだけ） */
export type ActionResult = { ok: true; warning?: string; advanced?: number } | { ok: false; error: string };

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
  // 進んだ単元は新しい記録のときだけ受け取る（記録と単元はつないで残さないので、直すときは使わない）
  const advance = id
    ? ({ ok: true, value: null } as const)
    : validateUnitAdvance({ unit_ids: field(formData, 'unit_ids'), unit_status: field(formData, 'unit_status') });
  if (!advance.ok) return { ok: false, error: advance.error };
  const { error } = id
    ? await supabase.from('study_logs').update(v.value).eq('id', id)
    : await supabase.from('study_logs').insert(v.value);
  if (error) return { ok: false, error: SAVE_ERROR };
  revalidatePath('/progress');
  revalidatePath('/home');
  if (advance.value) {
    const { data: advanced, error: unitsError } = await supabase.rpc('advance_cert_units', {
      p_cert: v.value.certification_id,
      p_ids: advance.value.ids,
      p_status: advance.value.status,
    });
    if (unitsError) return { ok: true, warning: '記録は保存しましたが、単元の状態を変えられませんでした' };
    revalidatePath(`/progress/units/${v.value.certification_id}`);
    return { ok: true, advanced: advanced ?? 0 };
  }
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
