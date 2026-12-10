import { describe, expect, it } from 'vitest';
import { buildPayload } from '../../../supabase/functions/send-notifications/payload';

describe('buildPayload', () => {
  it('idle の通知を作る', () => {
    expect(buildPayload('idle', 'x')).toEqual({ title: '資格学習', body: 'x', url: '/progress' });
  });
  it('daily も同じ形になる', () => {
    expect(buildPayload('daily', '今日の勉強を記録しよう')).toEqual({
      title: '資格学習',
      body: '今日の勉強を記録しよう',
      url: '/progress',
    });
  });
});
