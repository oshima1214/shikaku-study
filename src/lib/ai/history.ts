import type { AiTurn } from './provider';

export function trimHistory(turns: AiTurn[], max = 20): AiTurn[] {
  const recent = turns.slice(-max);
  const first = recent.findIndex((t) => t.role === 'user');
  return first === -1 ? [] : recent.slice(first);
}
