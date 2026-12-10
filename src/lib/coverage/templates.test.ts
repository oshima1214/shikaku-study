import { describe, expect, it } from 'vitest';
import { validateUnit } from '../validation';
import { findTemplate, UNIT_TEMPLATES } from './templates';

describe('UNIT_TEMPLATES', () => {
  it('4つの資格の名前と単元数', () => {
    expect(UNIT_TEMPLATES.map((t) => [t.id, t.name, t.units.length])).toEqual([
      ['ip', 'ITパスポート', 23],
      ['boki3', '簿記3級', 21],
      ['fe', '基本情報技術者', 25],
      ['ap', '応用情報技術者', 34],
    ]);
  });
  it('すべての単元が入力の決まりを通る', () => {
    for (const t of UNIT_TEMPLATES) {
      for (const u of t.units) expect(validateUnit(u).ok).toBe(true);
    }
  });
  it('1つの一覧の中で 区分と単元名の組が重ならない', () => {
    for (const t of UNIT_TEMPLATES) {
      const keys = t.units.map((u) => `${u.section}/${u.title}`);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
  it('findTemplate は id で探し、知らない id は undefined', () => {
    expect(findTemplate('fe')?.name).toBe('基本情報技術者');
    expect(findTemplate('x')).toBeUndefined();
  });
});
