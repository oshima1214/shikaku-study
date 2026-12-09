import { describe, expect, it } from 'vitest';
import { fitWithin, shouldShrink } from './image';

describe('fitWithin', () => {
  it('長辺を max に合わせる', () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(1000, 3000, 1600)).toEqual({ width: 533, height: 1600 });
  });
  it('小さければそのまま', () => {
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });
});

describe('shouldShrink', () => {
  it('jpeg/png/webp だけ縮小する', () => {
    expect(shouldShrink('image/jpeg')).toBe(true);
    expect(shouldShrink('image/png')).toBe(true);
    expect(shouldShrink('image/webp')).toBe(true);
    expect(shouldShrink('image/gif')).toBe(false);
    expect(shouldShrink('application/pdf')).toBe(false);
  });
});
