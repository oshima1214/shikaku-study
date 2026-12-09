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

/** iPhone でホーム画面に追加する手順（設定の通知欄と進捗のお知らせで同じ言い方にする） */
export const IOS_ADD_TO_HOME_STEPS = '共有ボタン →「ホーム画面に追加」';
