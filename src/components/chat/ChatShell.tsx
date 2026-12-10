'use client';

import { useEffect, type ReactNode } from 'react';

/**
 * チャット画面の枠。見えている範囲に固定し、スクロールするのは中のメッセージ一覧だけにする。
 * 上の帯（68px、レイアウトの .app-header）のすぐ下から、タブバー（84px）のすぐ上まで。
 * キーボードが出ている間はタブバーが隠れ、枠はキーボードのすぐ上まで伸びる（globals.css）。
 */
export function ChatShell({ children }: { children: ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('chat-lock');
    window.scrollTo(0, 0);
    // 一覧（data-chat-scroll）・入力欄・下から出る画面の中のほかを指で動かしても、ページ全体がずれないようにする。
    // iPhone は overflow: hidden でもページを動かすことがあるため
    const onTouchMove = (e: TouchEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      if (el?.closest('[data-chat-scroll], textarea, [role="dialog"]')) return;
      e.preventDefault();
    };
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      root.classList.remove('chat-lock');
      document.removeEventListener('touchmove', onTouchMove);
    };
  }, []);
  return <div className="chat-shell">{children}</div>;
}
