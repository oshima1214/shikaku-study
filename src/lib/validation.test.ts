import { describe, expect, it } from 'vitest';
import {
  validateCertification,
  validateClassName,
  validateExamDate,
  validatePetSettings,
  validatePlanItem,
  validateStudyLog,
  validateUnit,
  validateUnitAdvance,
  validateUnitStatus,
  validateWeeklyGoal,
} from './validation';

describe('validateCertification', () => {
  it('正常: 前後の空白を除く', () => {
    expect(validateCertification({ name: '  基本情報  ', exam_date: '2027-04-18' })).toEqual({
      ok: true,
      value: { name: '基本情報', exam_date: '2027-04-18' },
    });
  });
  it('試験日が空なら null', () => {
    expect(validateCertification({ name: '簿記', exam_date: '' })).toEqual({
      ok: true,
      value: { name: '簿記', exam_date: null },
    });
  });
  it('名前が空・空白だけならエラー', () => {
    const msg = { ok: false, error: '資格名を入れてください' };
    expect(validateCertification({ name: '', exam_date: '' })).toEqual(msg);
    expect(validateCertification({ name: '   ', exam_date: '' })).toEqual(msg);
  });
  it('100文字は可、101文字はエラー', () => {
    expect(validateCertification({ name: 'あ'.repeat(100), exam_date: '' }).ok).toBe(true);
    expect(validateCertification({ name: 'あ'.repeat(101), exam_date: '' })).toEqual({
      ok: false,
      error: '資格名は100文字までです',
    });
  });
});

describe('validateStudyLog', () => {
  const base = {
    certification_id: 'c1',
    studied_on: '2026-12-08',
    minutes: '60',
    memo: '',
    score: '',
    max_score: '',
  };
  const minutesErr = { ok: false, error: '勉強時間は1〜1440分で入れてください' };
  it('時間が範囲外・数字でないならエラー', () => {
    expect(validateStudyLog({ ...base, minutes: '0' })).toEqual(minutesErr);
    expect(validateStudyLog({ ...base, minutes: '1441' })).toEqual(minutesErr);
    expect(validateStudyLog({ ...base, minutes: 'abc' })).toEqual(minutesErr);
    expect(validateStudyLog({ ...base, minutes: '1.5' })).toEqual(minutesErr);
  });
  it('得点だけ・満点だけはエラー', () => {
    const msg = { ok: false, error: '得点と満点は両方入れてください' };
    expect(validateStudyLog({ ...base, score: '80', max_score: '' })).toEqual(msg);
    expect(validateStudyLog({ ...base, score: '', max_score: '100' })).toEqual(msg);
  });
  it('得点が満点を超えるとエラー', () => {
    expect(validateStudyLog({ ...base, score: '101', max_score: '100' })).toEqual({
      ok: false,
      error: '得点は0から満点までで入れてください',
    });
    expect(validateStudyLog({ ...base, score: '-1', max_score: '100' })).toEqual({
      ok: false,
      error: '得点は0から満点までで入れてください',
    });
  });
  it('満点が0以下ならエラー', () => {
    expect(validateStudyLog({ ...base, score: '0', max_score: '0' })).toEqual({
      ok: false,
      error: '満点は1以上で入れてください',
    });
  });
  it('メモは200文字まで', () => {
    expect(validateStudyLog({ ...base, memo: 'あ'.repeat(201) })).toEqual({
      ok: false,
      error: 'メモは200文字までです',
    });
    expect(validateStudyLog({ ...base, memo: 'あ'.repeat(200) }).ok).toBe(true);
  });
  it('正常値', () => {
    expect(
      validateStudyLog({ ...base, memo: ' 過去問 ', score: '72', max_score: '100' }),
    ).toEqual({
      ok: true,
      value: {
        certification_id: 'c1',
        studied_on: '2026-12-08',
        minutes: 60,
        memo: '過去問',
        score: 72,
        max_score: 100,
      },
    });
  });
  it('点数・メモなしは null', () => {
    expect(validateStudyLog(base)).toEqual({
      ok: true,
      value: {
        certification_id: 'c1',
        studied_on: '2026-12-08',
        minutes: 60,
        memo: null,
        score: null,
        max_score: null,
      },
    });
  });
});

describe('validatePlanItem', () => {
  const base = { certification_id: 'c1', due_on: '2026-12-20', title: '過去問 第1章' };
  it('正常: 空白を除く', () => {
    expect(validatePlanItem({ ...base, title: '  過去問  ' })).toEqual({
      ok: true,
      value: { certification_id: 'c1', due_on: '2026-12-20', title: '過去問' },
    });
  });
  it('内容が空はエラー', () => {
    expect(validatePlanItem({ ...base, title: '   ' })).toEqual({ ok: false, error: 'やることを入れてください' });
  });
  it('101文字はエラー、100文字はOK', () => {
    expect(validatePlanItem({ ...base, title: 'あ'.repeat(101) }).ok).toBe(false);
    expect(validatePlanItem({ ...base, title: 'あ'.repeat(100) }).ok).toBe(true);
  });
  it('日付なしはエラー', () => {
    expect(validatePlanItem({ ...base, due_on: '' })).toEqual({ ok: false, error: '日付を入れてください' });
  });
  it('資格なしはエラー', () => {
    expect(validatePlanItem({ ...base, certification_id: '' })).toEqual({ ok: false, error: '資格を選んでください' });
  });
});

describe('validateClassName', () => {
  it('前後の空白を除く', () => {
    expect(validateClassName('  3年A組  ')).toEqual({ ok: true, value: '3年A組' });
  });
  it('空・空白だけならエラー', () => {
    const msg = { ok: false, error: 'クラス名を入れてください' };
    expect(validateClassName('')).toEqual(msg);
    expect(validateClassName('   ')).toEqual(msg);
  });
  it('50文字まで', () => {
    expect(validateClassName('あ'.repeat(50)).ok).toBe(true);
    expect(validateClassName('あ'.repeat(51))).toEqual({ ok: false, error: 'クラス名は50文字までです' });
  });
});

describe('validateWeeklyGoal', () => {
  it('正常: 整数の分', () => {
    expect(validateWeeklyGoal('600')).toEqual({ ok: true, value: 600 });
    expect(validateWeeklyGoal('30')).toEqual({ ok: true, value: 30 });
    expect(validateWeeklyGoal('3000')).toEqual({ ok: true, value: 3000 });
  });
  it('範囲外・数でないものはエラー', () => {
    const msg = { ok: false, error: '目標は30分から50時間の間で選んでください' };
    expect(validateWeeklyGoal('29')).toEqual(msg);
    expect(validateWeeklyGoal('abc')).toEqual(msg);
    expect(validateWeeklyGoal('3001')).toEqual(msg);
    expect(validateWeeklyGoal('')).toEqual(msg);
    expect(validateWeeklyGoal('60.5')).toEqual(msg);
  });
});

describe('validateUnit', () => {
  it('前後の空白を除き、区分が空なら null', () => {
    expect(validateUnit({ section: '  ', title: ' 基礎理論 ' })).toEqual({ ok: true, value: { section: null, title: '基礎理論' } });
    expect(validateUnit({ section: ' 午前 ', title: 'DB' })).toEqual({ ok: true, value: { section: '午前', title: 'DB' } });
  });
  it('単元名が空・101文字、区分51文字はエラー', () => {
    expect(validateUnit({ section: '', title: '' })).toEqual({ ok: false, error: '単元名を入れてください' });
    expect(validateUnit({ section: '', title: 'あ'.repeat(101) })).toEqual({ ok: false, error: '単元名は100文字までです' });
    expect(validateUnit({ section: 'あ'.repeat(51), title: 'x' })).toEqual({ ok: false, error: '区分は50文字までです' });
    expect(validateUnit({ section: 'あ'.repeat(50), title: 'あ'.repeat(100) }).ok).toBe(true);
  });
});

describe('validateUnitStatus', () => {
  it('0〜3 の整数だけ通る', () => {
    expect(validateUnitStatus('2')).toEqual({ ok: true, value: 2 });
    expect(validateUnitStatus('0')).toEqual({ ok: true, value: 0 });
    for (const bad of ['4', '-1', 'x', '', '1.5']) {
      expect(validateUnitStatus(bad)).toEqual({ ok: false, error: '状態を選んでください' });
    }
  });
});

describe('validateUnitAdvance', () => {
  it('単元を選んでいなければ value は null', () => {
    expect(validateUnitAdvance({ unit_ids: '', unit_status: '1' })).toEqual({ ok: true, value: null });
    expect(validateUnitAdvance({ unit_ids: ' , ', unit_status: '' })).toEqual({ ok: true, value: null });
  });
  it('カンマ区切りの id と状態。重複は1つにする', () => {
    expect(validateUnitAdvance({ unit_ids: '11111111-1111-4111-8111-111111111111,22222222-2222-4222-8222-222222222222,11111111-1111-4111-8111-111111111111', unit_status: '1' })).toEqual({
      ok: true,
      value: { ids: ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'], status: 1 },
    });
  });
  it('状態が 1〜3 でなければエラー', () => {
    for (const bad of ['0', '4', '', 'x']) {
      expect(validateUnitAdvance({ unit_ids: '11111111-1111-4111-8111-111111111111', unit_status: bad })).toEqual({ ok: false, error: 'どこまで進んだかを選んでください' });
    }
  });
  it('201件はエラー', () => {
    const ids = Array.from({ length: 201 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`).join(',');
    expect(validateUnitAdvance({ unit_ids: ids, unit_status: '2' })).toEqual({ ok: false, error: '単元は200までです' });
  });
  it('id の形がおかしければエラー（記録を保存する前に断る）', () => {
    expect(validateUnitAdvance({ unit_ids: 'abc', unit_status: '1' })).toEqual({ ok: false, error: '単元の選び方が正しくありません' });
    expect(validateUnitAdvance({ unit_ids: '11111111-1111-4111-8111-111111111111,abc', unit_status: '1' })).toEqual({ ok: false, error: '単元の選び方が正しくありません' });
  });
});

describe('validatePetSettings', () => {
  it('知っているペットと動き方だけ通る', () => {
    expect(validatePetSettings({ pet_id: 'cat-2', pet_motion: 'two' })).toEqual({ ok: true, value: { pet_id: 'cat-2', pet_motion: 'two' } });
    expect(validatePetSettings({ pet_id: 'dog-1', pet_motion: 'smooth' })).toEqual({ ok: false, error: 'ペットを選んでください' });
    expect(validatePetSettings({ pet_id: 'cat-1', pet_motion: 'fast' })).toEqual({ ok: false, error: '動き方を選んでください' });
  });
});

describe('validateExamDate', () => {
  it('今日以降の日付だけ', () => {
    expect(validateExamDate('2026-12-20', '2026-12-12')).toEqual({ ok: true, value: '2026-12-20' });
    expect(validateExamDate('2026-12-12', '2026-12-12')).toEqual({ ok: true, value: '2026-12-12' });
    expect(validateExamDate('2026-12-01', '2026-12-12')).toEqual({ ok: false, error: '今日より後の日付を選んでください' });
    expect(validateExamDate('', '2026-12-12')).toEqual({ ok: false, error: '日付を選んでください' });
    expect(validateExamDate('2026-13-40', '2026-12-12')).toEqual({ ok: false, error: '日付を選んでください' });
  });
});
