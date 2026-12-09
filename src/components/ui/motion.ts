import type { CSSProperties } from 'react';

/** 並んだ要素を順番に出すための animation-delay（最大 400ms） */
export function stagger(index: number, stepMs = 50): CSSProperties {
  return { animationDelay: `${Math.min(index * stepMs, 400)}ms` };
}
