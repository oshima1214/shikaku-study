'use client';

import { useEffect } from 'react';
import { isEditable, isKeyboardOpen } from '@/lib/viewport/keyboard';

/**
 * 見えている範囲（visualViewport）の高さと上端を CSS 変数 --vvh / --vvt に入れ、
 * スマホで入力欄を選んでいる間は <html data-keyboard="open"> にする。
 * チャット画面の枠・上の帯・タブバーがこれを見て、キーボードの上に収まる・隠れる。
 */
export function ViewportVars() {
  useEffect(() => {
    const root = document.documentElement;
    const vv = window.visualViewport;
    const coarse = window.matchMedia('(pointer: coarse)');
    const update = () => {
      root.style.setProperty('--vvh', `${Math.round(vv?.height ?? window.innerHeight)}px`);
      root.style.setProperty('--vvt', `${Math.round(vv?.offsetTop ?? 0)}px`);
      const open = isKeyboardOpen({ editableFocused: isEditable(document.activeElement), coarsePointer: coarse.matches });
      if (open) root.dataset.keyboard = 'open';
      else delete root.dataset.keyboard;
    };
    update();
    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    const onFocusIn = () => update();
    const onFocusOut = () => {
      // 次の欄へ移るときは focusout のあとすぐ focusin が来るので、少し待ってから見直す
      setTimeout(() => {
        update();
        // iPhone はキーボードを出すときにページ全体をずらす。チャット画面ではキーボードを閉じたら元に戻す
        if (!root.dataset.keyboard && root.classList.contains('chat-lock')) window.scrollTo(0, 0);
      }, 60);
    };
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);
  return null;
}
