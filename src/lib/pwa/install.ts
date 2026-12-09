export type InstallState = 'unsupported' | 'ios-needs-install' | 'denied' | 'default' | 'granted';

// iPhone/iPad はホーム画面に追加したアプリからだけ通知が届く。
// iPadOS の Mac 偽装 UA は見分けない簡易版。
export function installState(input: {
  userAgent: string;
  standalone: boolean;
  hasPush: boolean;
  permission: 'default' | 'denied' | 'granted' | null;
}): InstallState {
  if (/iPhone|iPad|iPod/.test(input.userAgent) && !input.standalone) return 'ios-needs-install';
  if (!input.hasPush) return 'unsupported';
  return input.permission ?? 'default';
}
