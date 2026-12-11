'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getAiProvider } from '@/lib/ai/index.server';
import { AiError } from '@/lib/ai/provider';
import { dailyLimit } from '@/lib/ai/validation';
import { todayJST } from '@/lib/date';
import { dailyMinutes, expandBlocks, parseBlocks, scheduleWindow, type PlanUnit } from '@/lib/schedule/plan';
import { buildScheduleRequest, SCHEDULE_SYSTEM_PROMPT } from '@/lib/schedule/prompt';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';

export type ScheduleActionResult = { ok: true } | { ok: false; error: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAVE_ERROR = '保存できませんでした。もう一度お試しください';
const LIMIT_ERROR = '今日はここまで。また明日';
const BUSY_ERROR = 'いまは AI が混み合っています。少し時間をおいてからもう一度試してね';
const RETRY_ERROR = 'うまく組めませんでした。もう一度押してください';

async function requireStudent() {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect('/login');
  const profile = await getCurrentProfile();
  return { supabase, user: auth.user, profile };
}

async function refund(userId: string) {
  try {
    const { error } = await createAdminSupabase().rpc('refund_ai_quota', { p_student: userId });
    if (error) console.error('AI の回数を戻せませんでした', error);
  } catch (e) {
    console.error('AI の回数を戻せませんでした', e);
  }
}

/** AI にスケジュールを組んでもらう（組み直しも同じ）。AI の回数を1つ使い、失敗したら戻す */
export async function generateSchedule(certId: string): Promise<ScheduleActionResult> {
  const { supabase, user, profile } = await requireStudent();
  if (profile?.role !== 'student' || typeof certId !== 'string' || !UUID_RE.test(certId)) {
    return { ok: false, error: SAVE_ERROR };
  }
  const today = todayJST();

  const [{ data: cert }, { data: units }, { data: activeWithExam }, { data: kept }] = await Promise.all([
    supabase.from('certifications').select('id, name, exam_date, ended_at').eq('id', certId).eq('student_id', user.id).maybeSingle(),
    supabase.from('cert_units').select('id, section, title, status, position').eq('certification_id', certId).order('position'),
    supabase.from('certifications').select('id').eq('student_id', user.id).is('ended_at', null).not('exam_date', 'is', null),
    // 今日以降のチェック済みのやること（組み直しても残る）
    supabase
      .from('schedule_tasks')
      .select('due_on, unit_id, kind')
      .eq('certification_id', certId)
      .gte('due_on', today)
      .not('done_at', 'is', null),
  ]);
  if (!cert || cert.ended_at !== null) return { ok: false, error: SAVE_ERROR };
  const window = cert.exam_date ? scheduleWindow(today, cert.exam_date) : null;
  if (!cert.exam_date || !window) return { ok: false, error: '試験日を決めると、AI がスケジュールを組みます' };
  const planUnits: PlanUnit[] = (units ?? []).map((u) => ({ id: u.id, section: u.section, title: u.title, status: u.status }));
  if (planUnits.length === 0) return { ok: false, error: '先に範囲の一覧を作ろう' };

  const { error: quotaError } = await supabase.rpc('consume_ai_quota', { p_limit: dailyLimit(process.env.AI_DAILY_LIMIT) });
  if (quotaError) {
    return { ok: false, error: quotaError.message.includes(LIMIT_ERROR) ? LIMIT_ERROR : SAVE_ERROR };
  }

  // ここから先の失敗は、回数を戻して返す
  const fail = async (error: string): Promise<ScheduleActionResult> => {
    await refund(user.id);
    return { ok: false, error };
  };

  let text: string;
  try {
    const request = buildScheduleRequest({
      certName: cert.name,
      today,
      examDate: cert.exam_date,
      planUntil: window.to,
      minutesPerDay: dailyMinutes(profile.weekly_goal_minutes, (activeWithExam ?? []).length),
      units: planUnits,
    });
    text = await getAiProvider().generate([{ role: 'user', text: request }], SCHEDULE_SYSTEM_PROMPT, {
      json: true,
      maxOutputTokens: 8192,
    });
  } catch (e) {
    console.error('スケジュールを AI に頼めませんでした', e);
    return fail(e instanceof AiError && e.kind === 'busy' ? BUSY_ERROR : RETRY_ERROR);
  }

  const blocks = parseBlocks(text, planUnits.length, window);
  const tasks = blocks ? expandBlocks(blocks, planUnits, kept ?? []) : null;
  // 新しいやることが1つもない答えでは、今日以降の予定を消すだけになるので保存しない
  if (!tasks || tasks.length === 0) return fail(RETRY_ERROR);

  const { error } = await supabase.rpc('replace_schedule_tasks', {
    p_cert: certId,
    p_exam_date: cert.exam_date,
    p_tasks: tasks,
  });
  if (error) return fail(SAVE_ERROR);

  revalidatePath('/schedule');
  revalidatePath('/progress');
  revalidatePath('/home');
  return { ok: true };
}

/** やることのチェックを付ける・外す。付けたら単元も進む（データベースの関数が行う） */
export async function toggleScheduleTask(taskId: string, done: boolean): Promise<ScheduleActionResult> {
  const { supabase } = await requireStudent();
  if (typeof taskId !== 'string' || !UUID_RE.test(taskId) || typeof done !== 'boolean') {
    return { ok: false, error: SAVE_ERROR };
  }
  const { error } = await supabase.rpc('set_schedule_task_done', { p_task: taskId, p_done: done });
  if (error) return { ok: false, error: SAVE_ERROR };
  revalidatePath('/schedule');
  revalidatePath('/progress');
  return { ok: true };
}
