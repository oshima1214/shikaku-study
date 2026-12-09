import 'server-only';
import * as webpush from 'web-push';

export type PushSubscriptionInput = { endpoint: string; p256dh: string; auth: string };
export type PushPayload = { title: string; body: string; url: string };

export class VapidNotConfiguredError extends Error {}

let configured = false;
function configure() {
  if (configured) return;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!pub || !priv || !subject) throw new VapidNotConfiguredError();
  webpush.setVapidDetails(subject, pub, priv);
  configured = true;
}

/** 1つの購読に送る。鍵がなければ VapidNotConfiguredError。送れなければ web-push のエラー（statusCode つき）を投げる */
export async function sendPush(sub: PushSubscriptionInput, payload: PushPayload): Promise<void> {
  try {
    configure();
  } catch (e) {
    if (e instanceof VapidNotConfiguredError) throw e;
    throw new VapidNotConfiguredError(); // 鍵の形が間違っているときも同じ扱い
  }
  await webpush.sendNotification(
    { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
    JSON.stringify(payload),
    { TTL: 3600, timeout: 10000 },
  );
}
