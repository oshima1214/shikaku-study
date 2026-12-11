import { describe, expect, it } from 'vitest';
import { dailyMinutes, expandBlocks, KIND_LABELS, parseBlocks, scheduleWindow, type PlanUnit } from './plan';
import { buildScheduleRequest } from './prompt';

const units: PlanUnit[] = [
  { id: 'u1', section: 'テクノロジ系', title: 'データベース', status: 1 },
  { id: 'u2', section: null, title: 'ネットワーク', status: 0 },
];
const win = { from: '2026-12-11', to: '2026-12-20' };

describe('dailyMinutes', () => {
  it('週の目標を7日と資格の数で割る（最低10分）', () => {
    expect(dailyMinutes(300, 1)).toBe(43);
    expect(dailyMinutes(300, 3)).toBe(14);
    expect(dailyMinutes(30, 5)).toBe(10);
    expect(dailyMinutes(300, 0)).toBe(43);
  });
});

describe('scheduleWindow', () => {
  it('今日から試験日の前日まで。組めなければ null', () => {
    expect(scheduleWindow('2026-12-11', '2026-12-12')).toEqual({ from: '2026-12-11', to: '2026-12-11' });
    expect(scheduleWindow('2026-12-11', '2026-12-11')).toBeNull();
    expect(scheduleWindow('2026-12-11', '2026-12-01')).toBeNull();
    expect(scheduleWindow('2026-12-11', '2027-01-22')).toEqual({ from: '2026-12-11', to: '2027-01-21' });
  });
});

describe('parseBlocks', () => {
  const body = '{"blocks":[{"unit":1,"kind":"read","from":"2026-12-11","to":"2026-12-13"},{"unit":2,"kind":"practice","from":"2026-12-12","to":"2026-12-12"}]}';
  const want = [
    { unit: 1, kind: 'read', from: '2026-12-11', to: '2026-12-13' },
    { unit: 2, kind: 'practice', from: '2026-12-12', to: '2026-12-12' },
  ];
  it('素の JSON・```json で囲んだもの・前後に文があるものを読む', () => {
    expect(parseBlocks(body, 2, win)).toEqual(want);
    expect(parseBlocks('```json\n' + body + '\n```', 2, win)).toEqual(want);
    expect(parseBlocks('こちらです。\n' + body + '\nがんばって！', 2, win)).toEqual(want);
  });
  it('おかしな答えは null', () => {
    const one = (b: object) => JSON.stringify({ blocks: [b] });
    const ok = { unit: 1, kind: 'read', from: '2026-12-11', to: '2026-12-11' };
    for (const bad of [
      'ちょっと待ってね',
      '{"blocks":[]}',
      '{"plan":[]}',
      one({ ...ok, unit: 0 }),
      one({ ...ok, unit: 3 }),
      one({ ...ok, unit: 1.5 }),
      one({ ...ok, kind: 'sleep' }),
      one({ ...ok, from: '2026-12-13', to: '2026-12-12' }),
      one({ ...ok, from: '2026-12-10' }),
      one({ ...ok, to: '2026-12-21' }),
      one({ ...ok, from: '12/11' }),
    ]) {
      expect(parseBlocks(bad, 2, win)).toBeNull();
    }
  });
});

describe('expandBlocks', () => {
  it('ブロックを日ごとのやることに分ける', () => {
    const tasks = expandBlocks(
      [
        { unit: 1, kind: 'read', from: '2026-12-11', to: '2026-12-13' },
        { unit: 2, kind: 'practice', from: '2026-12-12', to: '2026-12-12' },
        { unit: 1, kind: 'read', from: '2026-12-12', to: '2026-12-12' },
      ],
      units,
      [],
    );
    expect(tasks).toEqual([
      { unit_id: 'u1', due_on: '2026-12-11', kind: 'read', title: 'データベース：テキストを読む', position: 0 },
      { unit_id: 'u1', due_on: '2026-12-12', kind: 'read', title: 'データベース：テキストを読む', position: 0 },
      { unit_id: 'u2', due_on: '2026-12-12', kind: 'practice', title: 'ネットワーク：問題を解く', position: 1 },
      { unit_id: 'u1', due_on: '2026-12-13', kind: 'read', title: 'データベース：テキストを読む', position: 0 },
    ]);
  });
  it('残したチェック済みと同じものは入れず、1日の数に数える', () => {
    const kept = [{ due_on: '2026-12-11', unit_id: 'u1', kind: 'read' }];
    expect(expandBlocks([{ unit: 1, kind: 'read', from: '2026-12-11', to: '2026-12-11' }], units, kept)).toEqual([]);
    const many = [1, 2].flatMap((u) => (['practice', 'review'] as const).map((kind) => ({ unit: u, kind, from: '2026-12-11', to: '2026-12-11' })));
    expect(expandBlocks(many, units, [])?.length).toBe(4);
    // チェック済みと合わせて4つを超える分は、その日には入れない（答え全体は断らない）
    const withKept = expandBlocks(many, units, kept);
    expect(withKept?.length).toBe(3);
    expect(withKept?.every((t) => t.due_on === '2026-12-11')).toBe(true);
  });
  it('文言', () => {
    expect(KIND_LABELS).toEqual({ read: 'テキストを読む', practice: '問題を解く', review: '復習する' });
  });
});

describe('scheduleWindow の上限', () => {
  it('試験日が半年より先でも、組むのは今日から180日分まで', () => {
    expect(scheduleWindow('2026-12-11', '2028-01-01')).toEqual({ from: '2026-12-11', to: '2027-06-08' });
  });
});

describe('buildScheduleRequest', () => {
  it('資格名・日付・1日の分・番号つきの単元と状態が入る', () => {
    const text = buildScheduleRequest({ certName: '基本情報技術者', today: '2026-12-11', examDate: '2027-01-22', planUntil: '2027-01-21', minutesPerDay: 43, units });
    for (const part of ['基本情報技術者', '2026-12-11', '2027-01-22', '2027-01-21 までの日付で組んでください', '43分', '1. [テクノロジ系] データベース（読んだ）', '2. ネットワーク（未着手）']) {
      expect(text).toContain(part);
    }
  });
});
