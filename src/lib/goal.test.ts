import { describe, expect, it } from 'vitest';
import { goalOptions } from './goal';

describe('goalOptions', () => {
  const o = goalOptions();
  it('30分から50時間まで100個', () => {
    expect(o).toHaveLength(100);
    expect(o[0]).toEqual({ value: 30, label: '30分' });
    expect(o[o.length - 1]).toEqual({ value: 3000, label: '50時間' });
  });
  it('ラベルの形', () => {
    expect(o).toContainEqual({ value: 60, label: '1時間' });
    expect(o).toContainEqual({ value: 300, label: '5時間' });
    expect(o).toContainEqual({ value: 330, label: '5時間30分' });
  });
});
