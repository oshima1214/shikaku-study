import { describe, expect, it } from 'vitest';
import { toChatItems, withDownloadName, type ChatMessageRow } from './view';

const row = (o: Partial<ChatMessageRow>): ChatMessageRow => ({
  id: 'm', class_id: 'c', sender_id: 'u2', sender_name: '太郎', sender_is_teacher: false,
  body: 'hi', attachment_path: null, attachment_name: null, attachment_size: null,
  attachment_type: null, attachment_deleted_at: null, created_at: '2026-12-10T03:00:00Z', ...o,
});
const TODAY = '2026-12-10';

describe('toChatItems', () => {
  it('退会したユーザーと自分の判定', () => {
    const [a, b] = toChatItems([row({ id: 'a', sender_id: null }), row({ id: 'b', sender_id: 'me', created_at: '2026-12-10T04:00:00Z' })], 'me', TODAY);
    expect(a.senderLabel).toBe('退会したユーザー');
    expect(a.mine).toBe(false);
    expect(b.senderLabel).toBe('太郎');
    expect(b.mine).toBe(true);
  });
  it('今日は HH:mm、昨日は M/D HH:mm（日本時間）', () => {
    const items = toChatItems([row({ id: 'a', created_at: '2026-12-10T03:05:00Z' }), row({ id: 'b', created_at: '2026-12-09T03:05:00Z' })], 'me', TODAY);
    expect(items.map((i) => [i.id, i.time])).toEqual([['b', '12/9 12:05'], ['a', '12:05']]);
  });
  it('日本時間の日付境界', () => {
    expect(toChatItems([row({ created_at: '2026-12-09T15:30:00Z' })], 'me', TODAY)[0].time).toBe('00:30');
    expect(toChatItems([row({ created_at: '2026-12-09T14:59:00Z' })], 'me', TODAY)[0].time).toBe('12/9 23:59');
  });
  it('古い順に並ぶ', () => {
    const items = toChatItems([row({ id: 'late', created_at: '2026-12-10T05:00:00Z' }), row({ id: 'early', created_at: '2026-12-10T01:00:00Z' })], 'me', TODAY);
    expect(items.map((i) => i.id)).toEqual(['early', 'late']);
  });
  it('添付の種類', () => {
    const att = { attachment_path: 'c/x', attachment_name: 'x.png', attachment_size: 2048, attachment_type: 'image/png' };
    const [img, file, del, none] = toChatItems([
      row({ id: '1', ...att, created_at: '2026-12-10T01:00:00Z' }),
      row({ id: '2', ...att, attachment_type: 'application/pdf', created_at: '2026-12-10T02:00:00Z' }),
      row({ id: '3', ...att, attachment_deleted_at: '2026-12-10T00:00:00Z', created_at: '2026-12-10T03:00:00Z' }),
      row({ id: '4', created_at: '2026-12-10T04:00:00Z' }),
    ], 'me', TODAY);
    expect(img.attachment).toEqual({ kind: 'image', path: 'c/x', name: 'x.png', sizeLabel: '2.0 KB' });
    expect(file.attachment?.kind).toBe('file');
    expect(del.attachment?.kind).toBe('deleted');
    expect(none.attachment).toBeNull();
  });
});

describe('withDownloadName', () => {
  it('すでにクエリがあるときは & でつなぐ', () => {
    expect(withDownloadName('https://x.supabase.co/s?token=abc', 'a.pdf')).toBe(
      'https://x.supabase.co/s?token=abc&download=a.pdf',
    );
  });
  it('クエリがないときは ? でつなぐ', () => {
    expect(withDownloadName('https://x.supabase.co/s', 'a.pdf')).toBe('https://x.supabase.co/s?download=a.pdf');
  });
  it('日本語や空白・記号をエンコードする', () => {
    expect(withDownloadName('https://x/s?token=t', '過去問 解説.pdf')).toBe(
      `https://x/s?token=t&download=${encodeURIComponent('過去問 解説.pdf')}`,
    );
    expect(withDownloadName('https://x/s?token=t', 'a&b=c.pdf')).toContain('download=a%26b%3Dc.pdf');
  });
});
