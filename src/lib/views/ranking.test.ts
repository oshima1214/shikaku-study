import { describe, expect, it } from 'vitest';
import { barPercent, growthLabel, parseRanking, podiumOrder, weekLabel, type RankingEntry } from './ranking';

const ok = {
  joined: true,
  week_start: '2026-12-07',
  week_end: '2026-12-13',
  entries: [
    { rank: 1, display_name: 'さくら', minutes: 380, is_me: false, pet_id: 'cat-2' },
    { rank: 2, display_name: 'あなた', minutes: 220, is_me: true, pet_id: 'cat-5' },
  ],
  hidden_count: 3,
  my_minutes: 220,
  my_last_week_minutes: 140,
};

describe('parseRanking', () => {
  it('関数の結果を型つきにする', () => {
    expect(parseRanking(ok)).toEqual({
      joined: true,
      weekStart: '2026-12-07',
      weekEnd: '2026-12-13',
      entries: [
        { rank: 1, name: 'さくら', minutes: 380, isMe: false, petId: 'cat-2' },
        { rank: 2, name: 'あなた', minutes: 220, isMe: true, petId: 'cat-5' },
      ],
      hiddenCount: 3,
      myMinutes: 220,
      myLastWeekMinutes: 140,
    });
  });
  it('形がおかしければ null', () => {
    for (const bad of [null, 1, 'x', {}, { ...ok, entries: 'x' }, { ...ok, entries: [{ rank: '1' }] }, { ...ok, hidden_count: -1 }, { ...ok, my_last_week_minutes: undefined }, { ...ok, entries: [{ ...ok.entries[0], pet_id: 1 }] }]) {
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

describe('podiumOrder', () => {
  const e = (rank: number, name: string): RankingEntry => ({ rank, name, minutes: 100 - rank, isMe: false, petId: 'cat-1' });
  it('上位3人を 2位・1位・3位 の並びで。足りなければいる人だけ', () => {
    expect(podiumOrder([e(1, 'a')]).map((p) => [p.place, p.entry.name])).toEqual([[1, 'a']]);
    expect(podiumOrder([e(1, 'a'), e(2, 'b')]).map((p) => [p.place, p.entry.name])).toEqual([[2, 'b'], [1, 'a']]);
    expect(podiumOrder([e(1, 'a'), e(2, 'b'), e(3, 'c'), e(4, 'd')]).map((p) => [p.place, p.entry.name])).toEqual([
      [2, 'b'],
      [1, 'a'],
      [3, 'c'],
    ]);
  });
  it('同率は同じ順位の色', () => {
    expect(podiumOrder([e(1, 'a'), e(1, 'b'), e(3, 'c')]).map((p) => p.place)).toEqual([1, 1, 3]);
  });
});

describe('growthLabel', () => {
  it('先週との差', () => {
    expect(growthLabel(220, 140)).toBe('先週より +1時間20分');
    expect(growthLabel(100, 130)).toBe('先週より -30分');
    expect(growthLabel(0, 0)).toBeNull();
    expect(growthLabel(60, 60)).toBe('先週と同じ');
  });
});
