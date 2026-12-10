/** 画面の下に出るソフトウェアキーボードが出ているか。入力欄を選んでいて、見えている高さが 150px 以上へったとき */
export function isKeyboardOpen(input: { innerHeight: number; viewportHeight: number; editableFocused: boolean }): boolean {
  if (!input.editableFocused) return false;
  return input.innerHeight - input.viewportHeight >= 150;
}

/** 文字を入れる要素か（キーボードが出るもの） */
export function isEditable(el: Element | null): boolean {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled;
  if (el instanceof HTMLInputElement) {
    const noKeyboard = ['button', 'checkbox', 'radio', 'submit', 'reset', 'file', 'range', 'color', 'hidden', 'image'];
    return !noKeyboard.includes(el.type) && !el.readOnly && !el.disabled;
  }
  return (el as HTMLElement).isContentEditable === true;
}
