'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createServerSupabase } from '@/lib/supabase/server';
import { computeMove } from '@/lib/views/student';
import { validatePlanItem } from '@/lib/validation';

export type ActionResult = { ok: true } | { ok: false; error: string };

const SAVE_ERROR = '保存できませんでした。もう一度お試しください';
const DELETE_ERROR = '削除できませんでした。もう一度お試しください';

async function requireUser() {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect('/login');
  return { supabase, user: auth.user };
}

/** 引数は信用しない: 文字列で、uuid らしい形のときだけ通す */
function isId(v: unknown): v is string {
  return typeof v === 'string' && /^[0-9a-fA-F-]{8,64}$/.test(v);
}

function str(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

export async function addPlanItem(certificationId: string, dueOn: string, title: string): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (!isId(certificationId)) return { ok: false, error: SAVE_ERROR };
  const v = validatePlanItem({ certification_id: certificationId, due_on: str(dueOn), title: str(title) });
  if (!v.ok) return { ok: false, error: v.error };
  const { data: last, error: readError } = await supabase
    .from('plan_items')
    .select('position')
    .eq('certification_id', v.value.certification_id)
    .order('position', { ascending: false })
    .limit(1);
  if (readError) return { ok: false, error: SAVE_ERROR };
  const position = last && last.length > 0 ? last[0].position + 1 : 0;
  const { error } = await supabase.from('plan_items').insert({ ...v.value, position });
  if (error) return { ok: false, error: SAVE_ERROR };
  revalidatePath('/schedule');
  return { ok: true };
}

export async function updatePlanItem(
  id: string,
  certificationId: string,
  dueOn: string,
  title: string,
): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (!isId(id) || !isId(certificationId)) return { ok: false, error: SAVE_ERROR };
  const v = validatePlanItem({ certification_id: certificationId, due_on: str(dueOn), title: str(title) });
  if (!v.ok) return { ok: false, error: v.error };
  const { error } = await supabase
    .from('plan_items')
    .update({ due_on: v.value.due_on, title: v.value.title })
    .eq('id', id);
  if (error) return { ok: false, error: SAVE_ERROR };
  revalidatePath('/schedule');
  return { ok: true };
}

export async function deletePlanItem(id: string): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (!isId(id)) return { ok: false, error: DELETE_ERROR };
  const { error } = await supabase.from('plan_items').delete().eq('id', id);
  if (error) return { ok: false, error: DELETE_ERROR };
  revalidatePath('/schedule');
  return { ok: true };
}

/** done=true でチェック（done_at = now）、false で外す（null） */
export async function togglePlanItem(id: string, done: boolean): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (!isId(id) || typeof done !== 'boolean') return { ok: false, error: SAVE_ERROR };
  const done_at = done ? new Date().toISOString() : null;
  const { error } = await supabase.from('plan_items').update({ done_at }).eq('id', id);
  if (error) return { ok: false, error: SAVE_ERROR };
  revalidatePath('/schedule');
  return { ok: true };
}

/** 表示順（position → due_on）で隣と position を入れ替える。同じ position があれば先に 0..n-1 に振り直す */
export async function movePlanItem(id: string, certificationId: string, dir: 'up' | 'down'): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (!isId(id) || !isId(certificationId) || (dir !== 'up' && dir !== 'down')) {
    return { ok: false, error: SAVE_ERROR };
  }
  const { data, error: readError } = await supabase
    .from('plan_items')
    .select('id, due_on, position')
    .eq('certification_id', certificationId);
  if (readError || !data) return { ok: false, error: SAVE_ERROR };

  const changed = computeMove(data, id, dir);
  const results = await Promise.all(
    changed.map((x) => supabase.from('plan_items').update({ position: x.position }).eq('id', x.id)),
  );
  if (results.some((r) => r.error)) return { ok: false, error: SAVE_ERROR };
  revalidatePath('/schedule');
  return { ok: true };
}
