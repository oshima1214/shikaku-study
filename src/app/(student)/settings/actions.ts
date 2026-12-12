'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { findTemplate } from '@/lib/coverage/templates';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { createServerSupabase } from '@/lib/supabase/server';
import { validateCertification, validateExamDate, validatePetSettings, validateWeeklyGoal } from '@/lib/validation';
import { todayJST } from '@/lib/date';

export type SettingsState = { error?: string; ok?: boolean };

async function requireUser() {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect('/login');
  return { supabase, user: auth.user };
}

function done(): SettingsState {
  revalidatePath('/settings');
  revalidatePath('/progress');
  revalidatePath('/schedule');
  return { ok: true };
}

export async function updateDisplayName(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const { supabase, user } = await requireUser();
  const name = String(formData.get('display_name') ?? '').trim();
  if (name.length === 0) return { error: '表示名を入れてください' };
  if ([...name].length > 50) return { error: '表示名は50文字までです' };
  const { error } = await supabase.from('profiles').update({ display_name: name }).eq('id', user.id);
  if (error) return { error: error.message };
  // 先生の画面の上の帯にも名前が出る
  revalidatePath('/teacher', 'layout');
  return done();
}

export async function updateWeeklyGoal(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const { supabase, user } = await requireUser();
  const v = validateWeeklyGoal(String(formData.get('weekly_goal_minutes') ?? ''));
  if (!v.ok) return { error: v.error };
  const { error } = await supabase.from('profiles').update({ weekly_goal_minutes: v.value }).eq('id', user.id);
  if (error) return { error: '目標を保存できませんでした' };
  revalidatePath('/');
  return done();
}

export async function updatePetSettings(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const { supabase, user } = await requireUser();
  const v = validatePetSettings({
    pet_id: String(formData.get('pet_id') ?? ''),
    pet_motion: String(formData.get('pet_motion') ?? ''),
  });
  if (!v.ok) return { error: v.error };
  const { error } = await supabase.from('profiles').update(v.value).eq('id', user.id);
  if (error) return { error: 'ペットを保存できませんでした' };
  revalidatePath('/home');
  return done();
}

export async function updateShareStudyTime(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const { supabase, user } = await requireUser();
  const v = String(formData.get('share') ?? '');
  if (v !== '1' && v !== '0') return { error: '公開するかどうかを選んでください' };
  const { error } = await supabase.from('profiles').update({ share_study_time: v === '1' }).eq('id', user.id);
  if (error) return { error: '保存できませんでした' };
  revalidatePath('/ranking');
  return done();
}

function readCertification(formData: FormData) {
  return validateCertification({
    name: String(formData.get('name') ?? ''),
    exam_date: String(formData.get('exam_date') ?? ''),
  });
}

export async function addCertification(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const { supabase } = await requireUser();
  // 範囲の一覧（任意）。資格名が空なら、選んだ一覧の名前を資格名にする
  const templateId = String(formData.get('template') ?? '');
  const template = templateId === '' ? undefined : findTemplate(templateId);
  if (templateId !== '' && !template) return { error: '一覧が見つかりません' };
  if (template && String(formData.get('name') ?? '').trim() === '') formData.set('name', template.name);
  const v = readCertification(formData);
  if (!v.ok) return { error: v.error };
  const { data, error } = await supabase.from('certifications').insert(v.value).select('id').single();
  if (error || !data) return { error: error?.message ?? '追加できませんでした。もう一度お試しください' };
  if (template) {
    const { error: unitsError } = await supabase.rpc('insert_cert_units', {
      p_cert: data.id,
      p_units: template.units,
      p_only_if_empty: true,
    });
    if (unitsError) {
      done();
      return { error: '資格は追加しましたが、範囲の一覧を入れられませんでした' };
    }
  }
  return done();
}

export async function updateCertification(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const { supabase } = await requireUser();
  const v = readCertification(formData);
  if (!v.ok) return { error: v.error };
  const id = String(formData.get('id') ?? '');
  const { error } = await supabase.from('certifications').update(v.value).eq('id', id);
  if (error) return { error: error.message };
  return done();
}

/** 予定の画面から試験日だけを決める・変える */
export async function setExamDate(certId: string, examDate: string): Promise<SettingsState> {
  const { supabase } = await requireUser();
  if (typeof certId !== 'string' || certId === '') return { error: '保存できませんでした' };
  const v = validateExamDate(String(examDate ?? ''), todayJST());
  if (!v.ok) return { error: v.error };
  const { data, error } = await supabase
    .from('certifications')
    .update({ exam_date: v.value })
    .eq('id', certId)
    .select('id');
  if (error || !data || data.length === 0) return { error: '保存できませんでした' };
  revalidatePath('/schedule');
  revalidatePath('/home');
  return done();
}

export async function endCertification(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const { supabase } = await requireUser();
  const id = String(formData.get('id') ?? '');
  const { error } = await supabase
    .from('certifications')
    .update({ ended_at: new Date().toISOString() })
    .eq('id', id);
  if (error) return { error: error.message };
  return done();
}

export async function deleteCertification(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const { supabase } = await requireUser();
  const id = String(formData.get('id') ?? '');
  const { error } = await supabase.from('certifications').delete().eq('id', id);
  if (error) return { error: error.message };
  return done();
}

export async function joinClass(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const { supabase } = await requireUser();
  const code = String(formData.get('code') ?? '').trim();
  if (code.length === 0) return { error: 'クラスコードを入れてください' };
  const { error } = await supabase.rpc('join_class', { p_code: code });
  if (error) return { error: error.message };
  return done();
}

export async function leaveClass(): Promise<SettingsState> {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('leave_class');
  if (error) return { error: error.message };
  return done();
}

export async function deleteAccount(): Promise<SettingsState> {
  const { supabase, user } = await requireUser();
  // 先生: ほかに担当のいない、終了していないクラスがあれば消さない（生徒は空が返る）
  const { data: sole, error: soleError } = await supabase.rpc('sole_open_classes');
  if (soleError) return { error: 'アカウントを消せませんでした' };
  if (sole && sole.length > 0) {
    const names = sole.map((c) => `「${c.name}」`).join('');
    return {
      error: `${names}にはほかの先生がいません。先にクラスを終了するか、ほかの先生を追加してから消してください`,
    };
  }
  const admin = createAdminSupabase();
  // 送ったファイルの持ち主が残っていると、ユーザーを消せない
  const { error: releaseError } = await admin.rpc('release_storage_ownership', { p_user: user.id });
  if (releaseError) return { error: 'アカウントを消せませんでした' };
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return { error: 'アカウントを消せませんでした' };
  await supabase.auth.signOut().catch(() => undefined);
  redirect('/login');
}
