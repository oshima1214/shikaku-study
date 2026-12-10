import { describe, expect, it } from 'vitest';
import { isKeyboardOpen } from './keyboard';

describe('isKeyboardOpen', () => {
  it('入力欄を選んでいて、見えている高さが 150px 以上へったらキーボードが出ている', () => {
    expect(isKeyboardOpen({ innerHeight: 844, viewportHeight: 500, editableFocused: true })).toBe(true);
  });
  it('入力欄を選んでいなければ出ていない（ピンチで拡大したときなど）', () => {
    expect(isKeyboardOpen({ innerHeight: 844, viewportHeight: 500, editableFocused: false })).toBe(false);
  });
  it('へった高さが小さいとき（アドレスバーの出し入れ）は出ていない', () => {
    expect(isKeyboardOpen({ innerHeight: 844, viewportHeight: 780, editableFocused: true })).toBe(false);
  });
  it('ちょうど 150px へったら出ている', () => {
    expect(isKeyboardOpen({ innerHeight: 844, viewportHeight: 694, editableFocused: true })).toBe(true);
  });
});
