'use client';

import { useEffect } from 'react';
import { isEditable, isKeyboardOpen } from '@/lib/viewport/keyboard';

/**
 * 見えている範囲（visualViewport）の高さと上端を CSS 変数 --vvh / --vvt に入れ、
 * キーボードが出ているあいだは <html data-keyboard="open"> にする。
 * チャット画面の枠とタブバーがこれを見て、キーボードの上に収まる・隠れる。
 */
export function ViewportVars() {
  useEffect(() => {
    const root = document.documentElement;
    const vv = window.visualViewport;
    const update = () => {
      const height = vv?.height ?? window.innerHeight;
      const top = vv?.offsetTop ?? 0;
      root.style.setProperty('--vvh', `${Math.round(height)}px`);
      root.style.setProperty('--vvt', `${Math.round(top)}px`);
      const open = isKeyboardOpen({
        innerHeight: window.innerHeight,
        viewportHeight: height,
        editableFocused: isEditable(document.activeElement),
      });
      if (open) root.dataset.keyboard = 'open';
      else delete root.dataset.keyboard;
    };
    update();
    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    // キーボードが閉じても resize が来ない端末があるので、選択が外れたときも見直す
    const onFocusChange = () => setTimeout(update, 50);
    document.addEventListener('focusin', onFocusChange);
    document.addEventListener('focusout', onFocusChange);
    return () => {
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      document.removeEventListener('focusin', onFocusChange);
      document.removeEventListener('focusout', onFocusChange);
    };
  }, []);
  return null;
}
