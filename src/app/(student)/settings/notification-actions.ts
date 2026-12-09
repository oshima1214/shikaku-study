'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createServerSupabase } from '@/lib/supabase/server';
import { sendPush, VapidNotConfiguredError } from '@/lib/notifications/push.server';
import { validateNotificationSettings } from '@/lib/notifications/validation';

export type NotificationResult = { ok: true } | { ok: false; error: string };

const NOT_CONFIGURED = '通知の設定がまだ終わっていません（管理者に連絡してください）';

async function requireUser() {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect('/login');
  return { supabase, user: auth.user };
}

export async function saveNotificationSettings(input: unknown): Promise<NotificationResult> {
  const { supabase, user } = await requireUser();
  const v = validateNotificationSettings(input);
  if (!v.ok) return v;
  try {
    // upsert（ON CONFLICT DO UPDATE）は user_id も SET に入り、user_id の UPDATE 権限がないため断られる。
    // そこで「行がなければ作る（DO NOTHING）」と「本人の行を書き換える」の 2 回に分ける
    const { error: insertError } = await supabase
      .from('notification_settings')
      .upsert({ user_id: user.id, ...v.value }, { onConflict: 'user_id', ignoreDuplicates: true });
    if (insertError) return { ok: false, error: '設定を保存できませんでした' };
    const { error } = await supabase.from('notification_settings').update(v.value).eq('user_id', user.id);
    if (error) return { ok: false, error: '設定を保存できませんでした' };
  } catch {
    return { ok: false, error: '設定を保存できませんでした' };
  }
  revalidatePath('/settings');
  return { ok: true };
}

export async function saveSubscription(sub: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}): Promise<NotificationResult> {
  const { supabase } = await requireUser();
  const endpoint = sub?.endpoint;
  const p256dh = sub?.keys?.p256dh;
  const auth = sub?.keys?.auth;
  if (
    typeof endpoint !== 'string' || !endpoint.startsWith('https://') || endpoint.length > 1000 ||
    typeof p256dh !== 'string' || p256dh.length < 1 || p256dh.length > 200 ||
    typeof auth !== 'string' || auth.length < 1 || auth.length > 200
  ) {
    return { ok: false, error: 'この端末の通知を登録できませんでした' };
  }
  try {
    const { error } = await supabase.rpc('save_push_subscription', {
      p_endpoint: endpoint,
      p_p256dh: p256dh,
      p_auth: auth,
    });
    if (error) return { ok: false, error: 'この端末の通知を登録できませんでした' };
  } catch {
    return { ok: false, error: 'この端末の通知を登録できませんでした' };
  }
  return { ok: true };
}

export async function removeSubscription(endpoint: string): Promise<NotificationResult> {
  const { supabase } = await requireUser();
  if (typeof endpoint !== 'string' || endpoint.length === 0) return { ok: false, error: '通知を解除できませんでした' };
  try {
    const { error } = await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint);
    if (error) return { ok: false, error: '通知を解除できませんでした' };
  } catch {
    return { ok: false, error: '通知を解除できませんでした' };
  }
  return { ok: true };
}

/** この endpoint が本人の購読として保存されているか（RLS で本人の行だけ見える） */
export async function hasSubscription(endpoint: string): Promise<boolean> {
  const { supabase } = await requireUser();
  if (typeof endpoint !== 'string' || endpoint.length === 0) return false;
  try {
    const { data, error } = await supabase
      .from('push_subscriptions')
      .select('id')
      .eq('endpoint', endpoint)
      .maybeSingle();
    return !error && data !== null;
  } catch {
    return false;
  }
}

export async function sendTestNotification(): Promise<NotificationResult> {
  const { supabase } = await requireUser();
  const failed: NotificationResult = { ok: false, error: 'テスト通知を送れませんでした' };
  try {
    const { data: subs, error } = await supabase
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth');
    if (error) return failed;
    if (!subs || subs.length === 0) return { ok: false, error: 'この端末の通知がオンになっていません' };
    let sent = 0;
    const dead: string[] = [];
    let notConfigured = false;
    for (const s of subs) {
      try {
        await sendPush(s, { title: '資格学習', body: 'テスト通知です。通知は届いています', url: '/progress' });
        sent += 1;
      } catch (e) {
        if (e instanceof VapidNotConfiguredError) {
          notConfigured = true;
          break;
        }
        const code = (e as { statusCode?: number } | null)?.statusCode;
        if (code === 404 || code === 410) dead.push(s.id);
      }
    }
    if (notConfigured) return { ok: false, error: NOT_CONFIGURED };
    if (dead.length > 0) {
      await supabase.from('push_subscriptions').delete().in('id', dead);
      revalidatePath('/settings');
    }
    return sent > 0 ? { ok: true } : failed;
  } catch {
    return failed;
  }
}
