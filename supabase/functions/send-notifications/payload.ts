// Deno でも Node（vitest）でも動く素の TypeScript。public/sw.js が読む形に合わせる
export type NotificationKind = 'daily' | 'idle';

export function buildPayload(
  _kind: NotificationKind,
  body: string,
): { title: '資格学習'; body: string; url: '/progress' } {
  return { title: '資格学習', body, url: '/progress' };
}
