'use client';

import { useState, useSyncExternalStore } from 'react';
import { Icon } from '@/components/ui/Icon';
import { detectInstallState } from '@/lib/pwa/detect';
import { IOS_ADD_TO_HOME_STEPS } from '@/lib/pwa/install';

const DISMISSED_KEY = 'pwa-install-banner-dismissed';

const subscribeNever = () => () => {};

function shouldShow(): boolean {
  try {
    if (localStorage.getItem(DISMISSED_KEY) === '1') return false;
  } catch {
    // localStorage が使えないときは毎回出す
  }
  return detectInstallState() === 'ios-needs-install';
}

/** iPhone でホーム画面から開いていない人に、ホーム画面に追加する手順を出す（閉じたら出さない） */
export function InstallBanner() {
  // 端末の状態は画面を開いたとき（クライアントだけ）に読む。サーバー側の描画では出さない
  const show = useSyncExternalStore(subscribeNever, shouldShow, () => false);
  const [dismissed, setDismissed] = useState(false);
  if (!show || dismissed) return null;

  const close = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      // 保存できなくても、この画面では閉じる
    }
  };

  return (
    <section className="mx-4 flex items-start gap-2 rounded-card bg-card py-3 pl-4 pr-1 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <div className="flex min-w-0 flex-1 flex-col gap-1 py-1">
        <p className="text-base font-semibold text-ink">iPhone では、ホーム画面に追加すると通知が届きます</p>
        <p className="text-sm text-secondary">{IOS_ADD_TO_HOME_STEPS}</p>
      </div>
      <button
        type="button"
        aria-label="閉じる"
        onClick={close}
        className="press flex size-11 shrink-0 items-center justify-center rounded-full text-secondary"
      >
        <Icon name="close" size={20} />
      </button>
    </section>
  );
}
