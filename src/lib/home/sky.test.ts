import { describe, expect, it } from 'vitest';
import {
  hourJST,
  parseWeather,
  pickLine,
  roundCoord,
  skyKind,
  speechLines,
  weatherCacheDecision,
  weatherKind,
  weatherLabel,
  type Scene,
  type Sky,
} from './sky';

describe('weatherKind', () => {
  it('天気コードを4種類に分け、知らないコードは null', () => {
    expect([0, 1].map(weatherKind)).toEqual(['sunny', 'sunny']);
    expect([2, 3, 45, 48].map(weatherKind)).toEqual(['cloudy', 'cloudy', 'cloudy', 'cloudy']);
    expect([51, 61, 67, 80, 82, 95, 99].map(weatherKind)).toEqual(Array(7).fill('rain'));
    expect([71, 77, 85, 86].map(weatherKind)).toEqual(Array(4).fill('snow'));
    expect([4, 50, 68, 100, -1, 1.5].map(weatherKind)).toEqual(Array(6).fill(null));
  });
});

describe('skyKind', () => {
  it('夜（18時〜翌4時台）は天気より優先', () => {
    expect(skyKind(17, 'rain')).toBe('rain');
    expect(skyKind(18, 'rain')).toBe('night');
    expect(skyKind(4, 'sunny')).toBe('night');
    expect(skyKind(5, 'sunny')).toBe('sunny');
  });
  it('天気がなければ晴れ', () => {
    expect(skyKind(12, null)).toBe('sunny');
  });
});

describe('hourJST', () => {
  it('日本時間の時', () => {
    expect(hourJST(new Date('2026-12-11T09:00:00Z'))).toBe(18);
    expect(hourJST(new Date('2026-12-11T19:59:00Z'))).toBe(4);
  });
});

describe('roundCoord', () => {
  it('小数第1位に丸める', () => {
    expect(roundCoord(35.6895)).toBe(35.7);
    expect(roundCoord(139.6917)).toBe(139.7);
    expect(roundCoord(-0.04)).toBe(-0);
  });
});

describe('weatherLabel', () => {
  it('絵文字・言葉・気温', () => {
    expect(weatherLabel('sunny', 12.4)).toBe('☀️ 晴れ 12℃');
    expect(weatherLabel('cloudy', -0.6)).toBe('☁️ くもり -1℃');
    expect(weatherLabel('rain', null)).toBe('☔ 雨');
    expect(weatherLabel('snow', 0)).toBe('⛄ 雪 0℃');
  });
  it('夜の晴れは月', () => {
    expect(weatherLabel('sunny', 5, true)).toBe('🌙 晴れ 5℃');
    expect(weatherLabel('rain', 5, true)).toBe('☔ 雨 5℃');
  });
});

describe('parseWeather', () => {
  it('current.weather_code と temperature_2m を読む', () => {
    expect(parseWeather({ current: { weather_code: 61, temperature_2m: 8.2 } })).toEqual({ weather: 'rain', tempC: 8.2 });
    expect(parseWeather({ current: { weather_code: 0 } })).toEqual({ weather: 'sunny', tempC: null });
  });
  it('壊れた・知らない入力は null', () => {
    for (const bad of [null, 'x', {}, { current: null }, { current: { weather_code: '0' } }, { current: { weather_code: 4 } }]) {
      expect(parseWeather(bad)).toBeNull();
    }
  });
});

describe('セリフ', () => {
  it('どの場面と空にも3つ以上の候補がある', () => {
    const scenes: Scene[] = ['idle', 'running', 'paused', 'finished'];
    const skies: Sky[] = ['sunny', 'cloudy', 'rain', 'snow', 'night'];
    for (const sc of scenes) for (const sk of skies) {
      const lines = speechLines(sc, sk);
      expect(lines.length).toBeGreaterThanOrEqual(3);
      for (const l of lines) expect(l.length).toBeGreaterThan(0);
    }
  });
  it('pickLine は同じ seed なら同じ文、候補の中から選ぶ', () => {
    const lines = ['a', 'b', 'c'];
    expect(pickLine(lines, 7)).toBe(pickLine(lines, 7));
    expect(lines).toContain(pickLine(lines, 123456));
    expect(lines).toContain(pickLine(lines, -5));
  });
});

describe('weatherCacheDecision', () => {
  const MIN = 60_000;
  it('30分以内なら使い続ける', () => {
    expect(weatherCacheDecision(10 * MIN, false)).toBe('keep');
    expect(weatherCacheDecision(10 * MIN, true)).toBe('keep');
  });
  it('30分を過ぎたら、許可済みなら取り直し、そうでなければ消す（ボタンを出す）', () => {
    expect(weatherCacheDecision(30 * MIN, true)).toBe('fetch');
    expect(weatherCacheDecision(30 * MIN, false)).toBe('clear');
  });
  it('端末の時計が戻って未来の結果になっていたら古い扱い', () => {
    expect(weatherCacheDecision(-5 * MIN, true)).toBe('fetch');
    expect(weatherCacheDecision(-5 * MIN, false)).toBe('clear');
  });
  it('結果がなければ、許可済みなら取りに行き、そうでなければ何もしない', () => {
    expect(weatherCacheDecision(null, true)).toBe('fetch');
    expect(weatherCacheDecision(null, false)).toBe('none');
  });
});
