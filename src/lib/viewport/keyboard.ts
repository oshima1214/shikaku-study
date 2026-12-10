/**
 * 画面の下に出るソフトウェアキーボードが出ているとみなすか。
 * 画面の高さの変化では判定しない（iOS は版によって高さの扱いが違い、当てにならない）。
 * 指で操作する端末で、文字を入れる欄を選んでいる間は出ているものとする。
 */
export function isKeyboardOpen(input: { editableFocused: boolean; coarsePointer: boolean }): boolean {
  return input.editableFocused && input.coarsePointer;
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
