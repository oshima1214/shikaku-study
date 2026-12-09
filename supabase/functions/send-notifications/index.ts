// 数分おきに pg_cron から呼ばれ、時刻になった生徒へ Web Push を送る（Deno）
import { createClient } from 'npm:@supabase/supabase-js@2';
// アプリ側（package.json）と同じ web-push 4。4 は default export がないので名前空間で読む
import * as webpush from 'npm:web-push@4';
import { buildPayload } from '../_shared/payload.ts';

type Due = { user_id: string; kind: 'daily' | 'idle'; body: string };
type Sub = { id: string; endpoint: string; p256dh: string; auth: string };

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

// 長さが違っても同じ時間で比べられるよう、SHA-256 にしてから全バイトを突き合わせる
async function safeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const x = new Uint8Array(ha);
  const y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

const errorName = (e: unknown) => (e instanceof Error ? e.name : typeof e);

Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET');
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!secret || !(await safeEqual(token, secret))) return json({ error: 'unauthorized' }, 401);

  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const pub = Deno.env.get('VAPID_PUBLIC_KEY');
  const priv = Deno.env.get('VAPID_PRIVATE_KEY');
  const subject = Deno.env.get('VAPID_SUBJECT');
  if (!url || !key || !pub || !priv || !subject) return json({ error: 'not configured' }, 500);

  try {
    webpush.setVapidDetails(subject, pub, priv);
  } catch (e) {
    console.error('invalid vapid keys', { error: errorName(e) });
    return json({ error: 'invalid vapid keys' }, 500);
  }

  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const now = new Date().toISOString();

  const { data: due, error } = await supabase.rpc('due_notifications', { p_now: now });
  if (error) return json({ error: 'due_notifications failed' }, 500);

  let sent = 0;
  let skipped = 0;
  let removed = 0;

  for (const item of (due ?? []) as Due[]) {
    try {
      // 送る前に記録して、実行が重なっても 1 日 1 通にする
      const { data: ok, error: markError } = await supabase.rpc('mark_notified', {
        p_user: item.user_id,
        p_now: now,
      });
      if (markError || ok !== true) {
        skipped++;
        continue;
      }
      const { data: subs, error: subsError } = await supabase.rpc('subscriptions_for', {
        p_user: item.user_id,
      });
      if (subsError) {
        skipped++;
        continue;
      }
      const payload = JSON.stringify(buildPayload(item.kind, item.body));
      let delivered = false;
      for (const s of (subs ?? []) as Sub[]) {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            payload,
            { TTL: 3600, timeout: 10000 },
          );
          delivered = true;
        } catch (e) {
          const status = (e as { statusCode?: number } | null)?.statusCode;
          // 宛先・鍵・本文は出さない
          console.error('send failed', { user_id: item.user_id, statusCode: status ?? null, error: errorName(e) });
          if (status === 404 || status === 410) {
            await supabase.rpc('delete_subscription', { p_id: s.id });
            removed++;
          }
        }
      }
      if (delivered) sent++;
      else skipped++;
    } catch (e) {
      console.error('user failed', { user_id: item.user_id, error: errorName(e) });
      skipped++; // 1 人の失敗で全体を止めない
    }
  }

  return json({ sent, skipped, removed });
});
