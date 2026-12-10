import { describe, expect, it } from 'vitest';
import { isKeyboardOpen } from './keyboard';

describe('isKeyboardOpen', () => {
  it('スマホ（指で操作する端末）で入力欄を選んでいたらキーボードが出ている', () => {
    expect(isKeyboardOpen({ editableFocused: true, coarsePointer: true })).toBe(true);
  });
  it('入力欄を選んでいなければ出ていない', () => {
    expect(isKeyboardOpen({ editableFocused: false, coarsePointer: true })).toBe(false);
  });
  it('パソコン（マウスで操作する端末）では、入力欄を選んでもキーボードは出ない扱い', () => {
    expect(isKeyboardOpen({ editableFocused: true, coarsePointer: false })).toBe(false);
  });
});
