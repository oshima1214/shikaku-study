'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { findTemplate } from '@/lib/coverage/templates';
import { createServerSupabase } from '@/lib/supabase/server';
import { validateUnit, validateUnitStatus } from '@/lib/validation';
import type { ActionResult } from '../actions';

const SAVE_ERROR = '保存できませんでした。もう一度お試しください';
// データベースが返す、そのまま見せてよい断りの文言
const KNOWN_ERRORS = ['単元はすでにあります', '単元は1つの資格に200までです'];

async function requireUser() {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect('/login');
  return supabase;
}

function fail(message: string | undefined, fallback = SAVE_ERROR): ActionResult {
  const known = KNOWN_ERRORS.find((k) => message?.includes(k));
  return { ok: false, error: known ?? fallback };
}

function refresh(certId?: string) {
  revalidatePath('/progress');
  if (certId) revalidatePath(`/progress/units/${certId}`);
  else revalidatePath('/progress/units/[certId]', 'page');
}

function readUnit(formData: FormData) {
  return validateUnit({
    section: String(formData.get('section') ?? ''),
    title: String(formData.get('title') ?? ''),
  });
}

export async function addUnit(certId: string, formData: FormData): Promise<ActionResult> {
  const supabase = await requireUser();
  const v = readUnit(formData);
  if (!v.ok) return { ok: false, error: v.error };
  const { error } = await supabase.rpc('insert_cert_units', {
    p_cert: certId,
    p_units: [v.value],
    p_only_if_empty: false,
  });
  if (error) return fail(error.message);
  refresh(certId);
  return { ok: true };
}

export async function updateUnit(id: string, formData: FormData): Promise<ActionResult> {
  const supabase = await requireUser();
  const v = readUnit(formData);
  if (!v.ok) return { ok: false, error: v.error };
  const { data, error } = await supabase.from('cert_units').update(v.value).eq('id', id).select('certification_id');
  if (error || !data || data.length === 0) return fail(error?.message);
  refresh(data[0].certification_id);
  return { ok: true };
}

export async function setUnitStatus(id: string, status: string): Promise<ActionResult> {
  const supabase = await requireUser();
  const v = validateUnitStatus(status);
  if (!v.ok) return { ok: false, error: v.error };
  const { data, error } = await supabase.from('cert_units').update({ status: v.value }).eq('id', id).select('certification_id');
  if (error || !data || data.length === 0) return fail(error?.message);
  refresh(data[0].certification_id);
  return { ok: true };
}

export async function deleteUnit(id: string): Promise<ActionResult> {
  const supabase = await requireUser();
  const { data, error } = await supabase.from('cert_units').delete().eq('id', id).select('certification_id');
  if (error || !data || data.length === 0) return fail(error?.message, '削除できませんでした。もう一度お試しください');
  refresh(data[0].certification_id);
  return { ok: true };
}

export async function applyTemplate(certId: string, templateId: string): Promise<ActionResult> {
  const supabase = await requireUser();
  const template = findTemplate(templateId);
  if (!template) return { ok: false, error: '一覧が見つかりません' };
  const { error } = await supabase.rpc('insert_cert_units', {
    p_cert: certId,
    p_units: template.units,
    p_only_if_empty: true,
  });
  if (error) return fail(error.message);
  refresh(certId);
  return { ok: true };
}
