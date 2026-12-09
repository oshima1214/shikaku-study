// 通知を受け取るためのサービスワーカー（キャッシュはしない）
const DEFAULT_URL = '/progress';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

// 同じ origin の URL だけ通す。それ以外・壊れた値は /progress
function safeUrl(url) {
  try {
    const u = new URL(typeof url === 'string' ? url : DEFAULT_URL, self.location.origin);
    return u.origin === self.location.origin ? u.href : new URL(DEFAULT_URL, self.location.origin).href;
  } catch {
    return new URL(DEFAULT_URL, self.location.origin).href;
  }
}

function parsePayload(event) {
  let data = null;
  try {
    data = event.data ? event.data.json() : null;
  } catch {
    data = null;
  }
  const obj = data && typeof data === 'object' ? data : {};
  return {
    title: typeof obj.title === 'string' && obj.title ? obj.title : '資格学習',
    body: typeof obj.body === 'string' && obj.body ? obj.body : '新しいお知らせがあります',
    url: safeUrl(obj.url),
  };
}

self.addEventListener('push', (event) => {
  const { title, body, url } = parsePayload(event);
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icons/192',
      badge: '/icons/192',
      data: { url },
    }),
  );
});

// pushsubscriptionchange（購読が入れ替わったとき）は扱わない。サービスワーカーからはログインなしで
// サーバーに保存できないため。設定画面を開いたとき、この端末の購読がサーバーになければ静かに保存し直す。

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = safeUrl(event.notification.data && event.notification.data.url);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (list) => {
      const same = list.filter((c) => new URL(c.url).origin === self.location.origin);
      const client =
        same.find((c) => c.focused) || same.find((c) => c.visibilityState === 'visible') || same[0];
      if (!client) return self.clients.openWindow(target);
      try {
        await client.focus();
        if (!('navigate' in client)) return self.clients.openWindow(target);
        await client.navigate(target);
      } catch {
        return self.clients.openWindow(target);
      }
      return undefined;
    }),
  );
});
