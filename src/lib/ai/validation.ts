export const MAX_QUESTION_LENGTH = 2000;

export function validateQuestion(
  input: unknown,
): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof input !== 'string') return { ok: false, error: '質問を入れてください' };
  const value = input.trim();
  if (value === '') return { ok: false, error: '質問を入れてください' };
  if ([...value].length > MAX_QUESTION_LENGTH) {
    return { ok: false, error: `質問は${MAX_QUESTION_LENGTH}文字までです` };
  }
  return { ok: true, value };
}

const TITLE_LENGTH = 20;

export function titleFrom(question: string): string {
  const chars = [...question.replace(/[\r\n]+/g, ' ').trim()];
  return chars.length > TITLE_LENGTH ? chars.slice(0, TITLE_LENGTH).join('') + '…' : chars.join('');
}

export function dailyLimit(env?: string): number {
  if (env === undefined || !/^\d+$/.test(env.trim())) return 20;
  const n = Number(env.trim());
  return n >= 1 && n <= 1000 ? n : 20;
}
