import { describe, expect, it } from 'vitest';
import { validateCertification } from './validation';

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
