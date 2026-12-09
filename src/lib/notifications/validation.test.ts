import { describe, expect, it } from 'vitest';
import { validateNotificationSettings } from './validation';

const base = {
  daily_enabled: true,
  daily_time: '20:00',
  daily_message: '今日の勉強を記録しよう',
  idle_enabled: true,
  idle_days: 2,
  idle_message: '2日記録がないよ。5分だけでもやってみよう',
};

describe('validateNotificationSettings', () => {
  it('はじめの設定は ok', () => {
    expect(validateNotificationSettings(base)).toEqual({ ok: true, value: base });
  });
  it('時刻は HH:MM の 00:00〜23:59', () => {
    expect(validateNotificationSettings({ ...base, daily_time: '09:00' }).ok).toBe(true);
    for (const t of ['24:00', '9:00', 'aa']) {
      expect(validateNotificationSettings({ ...base, daily_time: t })).toEqual({
        ok: false,
        error: '時刻は 00:00〜23:59 で入れてください',
      });
    }
  });
  it('日数は 1〜14', () => {
    for (const d of [0, 15, 'x']) {
      expect(validateNotificationSettings({ ...base, idle_days: d })).toEqual({
        ok: false,
        error: '日数は1〜14日で選んでください',
      });
    }
    expect(validateNotificationSettings({ ...base, idle_days: 14 }).ok).toBe(true);
  });
  it('文面は 1〜60 文字', () => {
    const err = { ok: false, error: '文面は1〜60文字で入れてください' };
    expect(validateNotificationSettings({ ...base, daily_message: 'あ'.repeat(61) })).toEqual(err);
    expect(validateNotificationSettings({ ...base, idle_message: '  　 ' })).toEqual(err);
    expect(validateNotificationSettings({ ...base, daily_message: 'あ'.repeat(60) }).ok).toBe(true);
  });
  it('前後の空白は除かれる', () => {
    const r = validateNotificationSettings({ ...base, daily_message: '  やろう ' });
    expect(r.ok && r.value.daily_message).toBe('やろう');
  });
  it('オブジェクトでなければ断る', () => {
    expect(validateNotificationSettings(null).ok).toBe(false);
  });
});
