'use client';

import { useEffect, type ReactNode } from 'react';

/**
 * チャット画面の枠。画面に固定し、スクロールするのは中のメッセージ一覧だけにする。
 * ふだんは上の帯（68px）とタブバー（84px）のあいだ、キーボードが出たら見えている範囲いっぱい（globals.css の .chat-shell）。
 */
export function ChatShell({ children }: { children: ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('chat-lock');
    return () => root.classList.remove('chat-lock');
  }, []);
  return <div className="chat-shell">{children}</div>;
}
