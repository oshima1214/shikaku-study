// 勉強タイマーの状態。計算はすべて時刻の差で行い、タイマーの回数は数えない
// （画面が消えている間やアプリを閉じている間も、開き直せば正しい時間になる）。

/** 記録できる上限（24時間） */
export const MAX_MS = 86_400_000;
/** これ以下（1分以下）は記録しない */
export const MIN_RECORD_MS = 60_000;

export type TimerState =
  | { status: 'running'; startedOn: string; accumulatedMs: number; runningSince: number }
  | { status: 'paused'; startedOn: string; accumulatedMs: number }
  | { status: 'finished'; startedOn: string; finishedMs: number };

const clamp = (ms: number) => Math.min(MAX_MS, Math.max(0, ms));

export function startTimer(now: number, today: string): TimerState {
  return { status: 'running', startedOn: today, accumulatedMs: 0, runningSince: now };
}

/** 勉強した時間（休憩中は数えない）。0〜24時間に収める */
export function elapsedMs(s: TimerState, now: number): number {
  if (s.status === 'finished') return clamp(s.finishedMs);
  if (s.status === 'paused') return clamp(s.accumulatedMs);
  // 端末の時計が戻って差が負になったら、足さない
  return clamp(s.accumulatedMs + Math.max(0, now - s.runningSince));
}

export function pauseTimer(s: TimerState, now: number): TimerState {
  if (s.status !== 'running') return s;
  return { status: 'paused', startedOn: s.startedOn, accumulatedMs: elapsedMs(s, now) };
}

export function resumeTimer(s: TimerState, now: number): TimerState {
  if (s.status !== 'paused') return s;
  return { status: 'running', startedOn: s.startedOn, accumulatedMs: s.accumulatedMs, runningSince: now };
}

export function finishTimer(s: TimerState, now: number): TimerState {
  if (s.status === 'finished') return s;
  return { status: 'finished', startedOn: s.startedOn, finishedMs: elapsedMs(s, now) };
}

/** 記録に入れる分。1分以下なら null（記録しない） */
export function recordMinutes(ms: number): number | null {
  if (ms <= MIN_RECORD_MS) return null;
  return Math.round(clamp(ms) / 60_000);
}

function parts(ms: number) {
  const total = Math.floor(clamp(ms) / 1000);
  return { h: Math.floor(total / 3600), m: Math.floor((total % 3600) / 60), s: total % 60 };
}

/** 例: '1時間2分3秒' / '5分0秒' / '42秒' */
export function formatDuration(ms: number): string {
  const { h, m, s } = parts(ms);
  if (h > 0) return `${h}時間${m}分${s}秒`;
  if (m > 0) return `${m}分${s}秒`;
  return `${s}秒`;
}

/** 例: '12:34' / '1:02:03' */
export function formatClock(ms: number): string {
  const { h, m, s } = parts(ms);
  const ss = String(s).padStart(2, '0');
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${ss}`;
  return `${m}:${ss}`;
}

/** 端末に保存するキー。ユーザーごとに分ける（同じ端末をほかの生徒が使っても混ざらない） */
export function timerKey(userId: string): string {
  return `study-timer:${userId}`;
}

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** 保存した文字列を読む。壊れている・知らない形なら null（待機として扱う） */
export function parseTimer(raw: string | null): TimerState | null {
  if (!raw) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  if (!isDay(o.startedOn)) return null;
  if (o.status === 'running' && isCount(o.accumulatedMs) && isCount(o.runningSince)) {
    return { status: 'running', startedOn: o.startedOn, accumulatedMs: o.accumulatedMs, runningSince: o.runningSince };
  }
  if (o.status === 'paused' && isCount(o.accumulatedMs)) {
    return { status: 'paused', startedOn: o.startedOn, accumulatedMs: o.accumulatedMs };
  }
  if (o.status === 'finished' && isCount(o.finishedMs)) {
    return { status: 'finished', startedOn: o.startedOn, finishedMs: o.finishedMs };
  }
  return null;
}
