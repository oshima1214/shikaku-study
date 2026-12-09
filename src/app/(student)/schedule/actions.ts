'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createServerSupabase } from '@/lib/supabase/server';
import { validatePlanItem } from '@/lib/validation';

export type PlanState = { error?: string; ok?: number };

const SAVE_ERROR = '保存できませんでした。もう一度お試しください';
const DELETE_ERROR = '削除できませんでした。もう一度お試しください';

async function requireUser() {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect('/login');
  return { supabase, user: auth.user };
}

function field(formData: FormData, key: string): string {
  return String(formData.get(key) ?? '');
}

export async function addPlanItem(_prev: PlanState, formData: FormData): Promise<PlanState> {
  const { supabase } = await requireUser();
  const v = validatePlanItem({
    certification_id: field(formData, 'certification_id'),
    due_on: field(formData, 'due_on'),
    title: field(formData, 'title'),
  });
  if (!v.ok) return { error: v.error };
  const { data: last, error: readError } = await supabase
    .from('plan_items')
    .select('position')
    .eq('certification_id', v.value.certification_id)
    .order('position', { ascending: false })
    .limit(1);
  if (readError) return { error: SAVE_ERROR };
  const position = last && last.length > 0 ? last[0].position + 1 : 0;
  const { error } = await supabase.from('plan_items').insert({ ...v.value, position });
  if (error) return { error: SAVE_ERROR };
  revalidatePath('/schedule');
  return { ok: Date.now() };
}

export async function updatePlanItem(_prev: PlanState, formData: FormData): Promise<PlanState> {
  const { supabase } = await requireUser();
  const id = field(formData, 'id');
  const v = validatePlanItem({
    certification_id: field(formData, 'certification_id'),
    due_on: field(formData, 'due_on'),
    title: field(formData, 'title'),
  });
  if (!id) return { error: SAVE_ERROR };
  if (!v.ok) return { error: v.error };
  const { error } = await supabase
    .from('plan_items')
    .update({ due_on: v.value.due_on, title: v.value.title })
    .eq('id', id);
  if (error) return { error: SAVE_ERROR };
  revalidatePath('/schedule');
  return { ok: Date.now() };
}

export async function deletePlanItem(_prev: PlanState, formData: FormData): Promise<PlanState> {
  const { supabase } = await requireUser();
  const id = field(formData, 'id');
  if (!id) return { error: DELETE_ERROR };
  const { error } = await supabase.from('plan_items').delete().eq('id', id);
  if (error) return { error: DELETE_ERROR };
  revalidatePath('/schedule');
  return {};
}

/** done=1 でチェック（done_at = now）、それ以外で外す（null） */
export async function togglePlanItem(_prev: PlanState, formData: FormData): Promise<PlanState> {
  const { supabase } = await requireUser();
  const id = field(formData, 'id');
  if (!id) return { error: SAVE_ERROR };
  const done_at = field(formData, 'done') === '1' ? new Date().toISOString() : null;
  const { error } = await supabase.from('plan_items').update({ done_at }).eq('id', id);
  if (error) return { error: SAVE_ERROR };
  revalidatePath('/schedule');
  return {};
}

/** 表示順（position → due_on）で隣と position を入れ替える。同じ position があれば先に 0..n-1 に振り直す */
export async function movePlanItem(_prev: PlanState, formData: FormData): Promise<PlanState> {
  const { supabase } = await requireUser();
  const id = field(formData, 'id');
  const dir = field(formData, 'dir');
  const certId = field(formData, 'certification_id');
  if (!id || !certId || (dir !== 'up' && dir !== 'down')) return { error: SAVE_ERROR };

  const { data, error: readError } = await supabase
    .from('plan_items')
    .select('id, due_on, position')
    .eq('certification_id', certId);
  if (readError || !data) return { error: SAVE_ERROR };

  const list = data
    .slice()
    .sort((a, b) =>
      a.position !== b.position
        ? a.position - b.position
        : a.due_on === b.due_on ? 0 : a.due_on < b.due_on ? -1 : 1,
    );
  const idx = list.findIndex((i) => i.id === id);
  const other = dir === 'up' ? idx - 1 : idx + 1;
  if (idx < 0 || other < 0 || other >= list.length) return {};

  const hasTie = list.some((i, n) => n > 0 && i.position === list[n - 1].position);
  const pos = list.map((i, n) => (hasTie ? n : i.position));
  [pos[idx], pos[other]] = [pos[other], pos[idx]];

  const changed = list
    .map((i, n) => ({ id: i.id, position: pos[n], old: i.position }))
    .filter((x) => x.position !== x.old);
  const results = await Promise.all(
    changed.map((x) => supabase.from('plan_items').update({ position: x.position }).eq('id', x.id)),
  );
  if (results.some((r) => r.error)) return { error: SAVE_ERROR };
  revalidatePath('/schedule');
  return {};
}
