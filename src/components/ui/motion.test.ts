import { describe, expect, it } from 'vitest';
import { stagger } from './motion';

describe('stagger', () => {
  it('順番に応じた遅れを返す', () => {
    expect(stagger(0)).toEqual({ animationDelay: '0ms' });
    expect(stagger(3)).toEqual({ animationDelay: '150ms' });
    expect(stagger(20)).toEqual({ animationDelay: '400ms' });
    expect(stagger(2, 80)).toEqual({ animationDelay: '160ms' });
  });
});
