import { installState, type InstallState } from './install';

/** ブラウザの中でだけ呼ぶ。この端末で通知が使えるかを調べる */
export function detectInstallState(): InstallState {
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;
  const hasPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  return installState({
    userAgent: navigator.userAgent,
    standalone,
    hasPush,
    permission: hasPush ? Notification.permission : null,
  });
}
