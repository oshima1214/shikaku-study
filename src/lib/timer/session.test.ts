import { describe, expect, it } from 'vitest';
import {
  elapsedMs,
  finishTimer,
  formatClock,
  formatDuration,
  MAX_MS,
  parseTimer,
  pauseTimer,
  recordMinutes,
  resumeTimer,
  startTimer,
  timerKey,
  type TimerState,
} from './session';

const day = '2026-12-10';

describe('計測の状態', () => {
  it('始めると running で、経過時間は時刻の差', () => {
    const s = startTimer(1000, day);
    expect(s).toEqual({ status: 'running', startedOn: day, accumulatedMs: 0, runningSince: 1000 });
    expect(elapsedMs(s, 61_000)).toBe(60_000);
  });
  it('休憩中は数えない', () => {
    const s = resumeTimer(pauseTimer(startTimer(1000, day), 31_000), 100_000);
    expect(elapsedMs(s, 130_000)).toBe(60_000);
    const paused = pauseTimer(startTimer(1000, day), 31_000);
    expect(paused.status).toBe('paused');
    expect(elapsedMs(paused, 999_999)).toBe(30_000);
  });
  it('おわると finishedMs に経過時間が入り、その後は変わらない', () => {
    const f = finishTimer(startTimer(0, day), 90_000);
    expect(f).toEqual({ status: 'finished', startedOn: day, finishedMs: 90_000 });
    expect(pauseTimer(f, 200_000)).toBe(f);
    expect(resumeTimer(f, 200_000)).toBe(f);
    expect(finishTimer(f, 200_000)).toBe(f);
    expect(elapsedMs(f, 999_999)).toBe(90_000);
  });
  it('休憩中におわっても、休憩中の時間は入らない', () => {
    const f = finishTimer(pauseTimer(startTimer(0, day), 40_000), 500_000);
    expect(f).toMatchObject({ status: 'finished', finishedMs: 40_000 });
  });
  it('時計が戻って差が負になっても、マイナスを足さない', () => {
    const s = resumeTimer(pauseTimer(startTimer(0, day), 10_000), 50_000);
    expect(elapsedMs(s, 20_000)).toBe(10_000);
  });
  it('24時間で止まる', () => {
    const s = startTimer(0, day);
    expect(elapsedMs(s, 25 * 3_600_000)).toBe(MAX_MS);
    expect(recordMinutes(elapsedMs(s, 25 * 3_600_000))).toBe(1440);
  });
});

describe('記録する分', () => {
  it('60秒以下は記録しない。それより長ければ四捨五入', () => {
    expect(recordMinutes(60_000)).toBeNull();
    expect(recordMinutes(0)).toBeNull();
    expect(recordMinutes(60_001)).toBe(1);
    expect(recordMinutes(90_000)).toBe(2);
    expect(recordMinutes(89_999)).toBe(1);
  });
});

describe('表示', () => {
  it('formatDuration は0の時間を省く', () => {
    expect(formatDuration(3_723_000)).toBe('1時間2分3秒');
    expect(formatDuration(300_000)).toBe('5分0秒');
    expect(formatDuration(42_000)).toBe('42秒');
  });
  it('formatClock', () => {
    expect(formatClock(754_000)).toBe('12:34');
    expect(formatClock(3_723_000)).toBe('1:02:03');
    expect(formatClock(5_000)).toBe('0:05');
  });
});

describe('保存', () => {
  it('キーはユーザーごと', () => {
    expect(timerKey('u1')).toBe('study-timer:u1');
  });
  it('3つの状態とも JSON から元に戻る', () => {
    const states: TimerState[] = [
      startTimer(5, day),
      pauseTimer(startTimer(5, day), 10),
      finishTimer(startTimer(5, day), 70_000),
    ];
    for (const s of states) expect(parseTimer(JSON.stringify(s))).toEqual(s);
  });
  it('壊れた・知らない形は null', () => {
    for (const raw of [null, '', '{', 'null', '{"status":"x"}', '{"status":"running","startedOn":"2026-12-10","accumulatedMs":"0","runningSince":1}', '{"status":"paused","startedOn":"bad","accumulatedMs":0}', '{"status":"finished","startedOn":"2026-12-10","finishedMs":-1}']) {
      expect(parseTimer(raw)).toBeNull();
    }
  });
});
