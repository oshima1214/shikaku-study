import { describe, expect, it } from 'vitest';
import type { Certification, StudyLog } from './student';
import { avatarColor, buildStudentRows, initialOf, needsAttention, type ClassStudent, type StudentRow } from './teacher';

const today = '2026-12-09'; // 水曜

const stu = (id: string, display_name = id): ClassStudent => ({ id, display_name, account_name: `${id}-acc` });
const cert = (o: Partial<Certification> & { id: string; student_id: string }): Certification => ({
  name: o.id,
  exam_date: null,
  ended_at: null,
  created_at: '2026-01-01T00:00:00Z',
  ...o,
});
const log = (o: Partial<StudyLog> & { id: string; student_id: string; studied_on: string }): StudyLog => ({
  certification_id: 'c',
  minutes: 30,
  memo: null,
  score: null,
  max_score: null,
  created_at: '2026-01-01T00:00:00Z',
  ...o,
});
describe('buildStudentRows', () => {
  it('表示名の localeCompare(ja) 順に並ぶ', () => {
    const students = [stu('1', '佐藤'), stu('2', '鈴木'), stu('3', '青木')];
    const rows = buildStudentRows(students, [], [], {}, today);
    const expected = ['佐藤', '鈴木', '青木'].sort((a, b) => a.localeCompare(b, 'ja'));
    expect(rows.map((r) => r.displayName)).toEqual(expected);
  });

  it('記録なしの生徒は lastLoggedOn null・stale', () => {
    const [r] = buildStudentRows([stu('a')], [], [], {}, today);
    expect(r).toMatchObject({
      id: 'a',
      accountName: 'a-acc',
      lastLoggedOn: null,
      daysSinceLast: null,
      stale: true,
      weekMinutes: 0,
      latestScore: null,
      overdueCount: 0,
      certNames: [],
    });
  });

  it('最後の記録が12日前なら daysSinceLast 12・stale', () => {
    const logs = [
      log({ id: 'l1', student_id: 'a', studied_on: '2026-11-27' }),
      log({ id: 'l0', student_id: 'a', studied_on: '2026-11-01' }),
    ];
    const [r] = buildStudentRows([stu('a')], [], logs, {}, today);
    expect(r.lastLoggedOn).toBe('2026-11-27');
    expect(r.daysSinceLast).toBe(12);
    expect(r.stale).toBe(true);
  });

  it('今日記録があれば stale でない。今週の分・最新点数を出す。他の生徒の記録は混ざらない', () => {
    const logs = [
      log({ id: 'l1', student_id: 'a', studied_on: today, minutes: 45, score: 8, max_score: 10 }),
      log({ id: 'l2', student_id: 'a', studied_on: '2026-12-07', minutes: 15, score: 5, max_score: 10 }),
      log({ id: 'l3', student_id: 'b', studied_on: today, minutes: 99 }),
    ];
    const [r] = buildStudentRows([stu('a')], [], logs, {}, today);
    expect(r.weekMinutes).toBe(60);
    expect(r.latestScore).toBe(80);
    expect(r.daysSinceLast).toBe(0);
    expect(r.stale).toBe(false);
  });

  it('終了した資格は certNames に入らない', () => {
    const certs = [
      cert({ id: 'c1', student_id: 'a', name: '基本情報' }),
      cert({ id: 'c2', student_id: 'a', name: '簿記', ended_at: '2026-10-01T00:00:00Z' }),
      cert({ id: 'c3', student_id: 'b', name: '別の人' }),
    ];
    const [r] = buildStudentRows([stu('a')], certs, [], {}, today);
    expect(r.certNames).toEqual(['基本情報']);
  });

  it('overdueCount はデータベースが数えた生徒ごとの数を使い、なければ 0', () => {
    const [r, r2] = buildStudentRows([stu('a'), stu('b')], [], [], { a: 3 }, today);
    expect(r.overdueCount).toBe(3);
    expect(r2.overdueCount).toBe(0);
  });
});

describe('avatarColor / initialOf', () => {
  const palette = ['#0066CC', '#1E7E34', '#C4170C', '#7A4D00', '#5B3FB8', '#0E6E73'];
  const lum = (hex: string) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };

  it('is deterministic and from the palette', () => {
    expect(avatarColor('山田')).toBe(avatarColor('山田'));
    for (const n of ['', 'a', '山田太郎', 'Zed', '😀']) expect(palette).toContain(avatarColor(n));
  });
  it('uses several colors across names', () => {
    const set = new Set(['あ', 'い', 'う', 'え', 'お', 'か', 'き', 'く', 'Ann', 'Bob'].map(avatarColor));
    expect(set.size).toBeGreaterThan(2);
  });
  it('white text has contrast >= 4.5 on every color', () => {
    for (const c of palette) expect(1.05 / (lum(c) + 0.05)).toBeGreaterThanOrEqual(4.5);
  });
  it('initialOf takes the first character, ？ for empty', () => {
    expect(initialOf('山田')).toBe('山');
    expect(initialOf('  ')).toBe('？');
    expect(initialOf('')).toBe('？');
    expect(initialOf('😀x')).toBe('😀');
  });
});

describe('needsAttention', () => {
  const row = (o: Partial<StudentRow> & { id: string }): StudentRow => ({
    displayName: o.id,
    accountName: '',
    certNames: [],
    weekMinutes: 0,
    latestScore: null,
    lastLoggedOn: '2026-12-09',
    daysSinceLast: 0,
    stale: false,
    overdueCount: 0,
    ...o,
  });
  it('7日以上記録がない・遅れがある生徒を、理由つきで。記録がない人は「まだ記録なし」', () => {
    const rows = [
      row({ id: 'ok' }),
      row({ id: 'stale', stale: true, daysSinceLast: 12 }),
      row({ id: 'late', overdueCount: 3 }),
      row({ id: 'both', stale: true, daysSinceLast: 8, overdueCount: 1 }),
      row({ id: 'never', stale: true, daysSinceLast: null, lastLoggedOn: null }),
    ];
    expect(needsAttention(rows).map((r) => [r.row.id, r.reasons])).toEqual([
      ['stale', ['12日記録なし']],
      ['late', ['遅れ 3']],
      ['both', ['8日記録なし', '遅れ 1']],
      ['never', ['まだ記録なし']],
    ]);
  });
});
