export type NotificationSettingsValue = {
  daily_enabled: boolean;
  daily_time: string;
  daily_message: string;
  idle_enabled: boolean;
  idle_days: number;
  idle_message: string;
};

export type NotificationSettingsResult =
  | { ok: true; value: NotificationSettingsValue }
  | { ok: false; error: string };

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettingsValue = {
  daily_enabled: true,
  daily_time: '20:00',
  daily_message: '今日の勉強を記録しよう',
  idle_enabled: true,
  idle_days: 2,
  idle_message: '2日記録がないよ。5分だけでもやってみよう',
};

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function message(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  const n = [...t].length;
  return n >= 1 && n <= 60 ? t : null;
}

export function validateNotificationSettings(input: unknown): NotificationSettingsResult {
  if (typeof input !== 'object' || input === null) return { ok: false, error: '設定を確かめてください' };
  const i = input as Record<string, unknown>;
  const time = i.daily_time;
  if (typeof time !== 'string' || !TIME.test(time)) {
    return { ok: false, error: '時刻は 00:00〜23:59 で入れてください' };
  }
  const days = i.idle_days;
  if (typeof days !== 'number' || !Number.isInteger(days) || days < 1 || days > 14) {
    return { ok: false, error: '日数は1〜14日で選んでください' };
  }
  const daily = message(i.daily_message);
  const idle = message(i.idle_message);
  if (daily === null || idle === null) return { ok: false, error: '文面は1〜60文字で入れてください' };
  return {
    ok: true,
    value: {
      daily_enabled: i.daily_enabled === true,
      daily_time: time,
      daily_message: daily,
      idle_enabled: i.idle_enabled === true,
      idle_days: days,
      idle_message: idle,
    },
  };
}
