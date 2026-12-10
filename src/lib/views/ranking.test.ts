import { describe, expect, it } from 'vitest';
import { barPercent, parseRanking, weekLabel } from './ranking';

const ok = {
  joined: true,
  week_start: '2026-12-07',
  week_end: '2026-12-13',
  entries: [
    { rank: 1, display_name: 'さくら', minutes: 380, is_me: false },
    { rank: 2, display_name: 'あなた', minutes: 220, is_me: true },
  ],
  hidden_count: 3,
  my_minutes: 220,
};

describe('parseRanking', () => {
  it('関数の結果を型つきにする', () => {
    expect(parseRanking(ok)).toEqual({
      joined: true,
      weekStart: '2026-12-07',
      weekEnd: '2026-12-13',
      entries: [
        { rank: 1, name: 'さくら', minutes: 380, isMe: false },
        { rank: 2, name: 'あなた', minutes: 220, isMe: true },
      ],
      hiddenCount: 3,
      myMinutes: 220,
    });
  });
  it('形がおかしければ null', () => {
    for (const bad of [null, 1, 'x', {}, { ...ok, entries: 'x' }, { ...ok, entries: [{ rank: '1' }] }, { ...ok, hidden_count: -1 }]) {
      expect(parseRanking(bad)).toBeNull();
    }
  });
});

describe('weekLabel', () => {
  it('月/日〜月/日', () => {
    expect(weekLabel('2026-12-07', '2026-12-13')).toBe('12/7〜12/13');
    expect(weekLabel('2026-12-28', '2027-01-03')).toBe('12/28〜1/3');
  });
});

describe('barPercent', () => {
  it('1位の時間を100として比べる', () => {
    expect(barPercent(380, 380)).toBe(100);
    expect(barPercent(190, 380)).toBe(50);
    expect(barPercent(0, 380)).toBe(0);
  });
  it('全員0分なら0、少しでも勉強していれば見えるように最低2', () => {
    expect(barPercent(0, 0)).toBe(0);
    expect(barPercent(1, 1000)).toBe(2);
  });
});
