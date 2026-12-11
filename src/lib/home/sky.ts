// ホーム画面の空（背景）・天気・猫のセリフを決める純粋な関数

export type Weather = 'sunny' | 'cloudy' | 'rain' | 'snow';
export type Sky = Weather | 'night';
export type Scene = 'idle' | 'running' | 'paused' | 'finished';

/** Open-Meteo の天気コード（WMO）を4種類に分ける。知らないコードは null */
export function weatherKind(code: number): Weather | null {
  if (!Number.isInteger(code)) return null;
  if (code === 0 || code === 1) return 'sunny';
  if (code === 2 || code === 3 || code === 45 || code === 48) return 'cloudy';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  return null;
}

/** 背景の種類。夜（日本時間 18時〜翌4時台）は天気より優先し、天気がなければ晴れ */
export function skyKind(hourJST: number, weather: Weather | null): Sky {
  if (hourJST >= 18 || hourJST < 5) return 'night';
  return weather ?? 'sunny';
}

const hourFormatter = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tokyo', hour: 'numeric', hourCycle: 'h23' });

/** 日本時間の時（0〜23） */
export function hourJST(now: Date): number {
  return Number(hourFormatter.format(now));
}

/** 天気のサービスに送る緯度・経度は小数第1位（約10km）に丸める */
export function roundCoord(v: number): number {
  return Math.round(v * 10) / 10;
}

const WEATHER_TEXT: Record<Weather, string> = {
  sunny: '☀️ 晴れ',
  cloudy: '☁️ くもり',
  rain: '☔ 雨',
  snow: '⛄ 雪',
};

/** 例: '☀️ 晴れ 12℃'。気温がなければ天気だけ。夜の晴れは月にする */
export function weatherLabel(w: Weather, tempC: number | null, night = false): string {
  const text = night && w === 'sunny' ? '🌙 晴れ' : WEATHER_TEXT[w];
  if (tempC === null) return text;
  // -0 を「-0℃」と出さない
  return `${text} ${Math.round(tempC) || 0}℃`;
}

/** Open-Meteo の答えから、今の天気と気温を読む。形がおかしい・知らない天気なら null */
export function parseWeather(json: unknown): { weather: Weather; tempC: number | null } | null {
  if (typeof json !== 'object' || json === null) return null;
  const current = (json as { current?: unknown }).current;
  if (typeof current !== 'object' || current === null) return null;
  const { weather_code: code, temperature_2m: temp } = current as Record<string, unknown>;
  if (typeof code !== 'number') return null;
  const weather = weatherKind(code);
  if (!weather) return null;
  return { weather, tempC: typeof temp === 'number' && Number.isFinite(temp) ? temp : null };
}

const SCENE_LINES: Record<Scene, string[]> = {
  idle: ['ふわぁ…きょうも勉強する？', 'ちょっとだけやってみよ？', 'まってたよ〜', 'ねむねむ…でも応援してるよ'],
  running: ['いっしょにがんばろ〜！', 'いいかんじ！', 'しゅうちゅう、しゅうちゅう…', 'そのちょうし！'],
  paused: ['ひとやすみ〜', 'おみず飲んだ？', 'のびーってしよ'],
  finished: ['おつかれさま！', 'えらい！よくがんばったね', 'きょうもすすんだね'],
};

const SKY_LINES: Record<Sky, Partial<Record<Scene, string[]>>> = {
  sunny: { idle: ['いいおてんき！'], running: ['おひさまもみてるよ'] },
  cloudy: { idle: ['くもりの日は勉強びより'], running: ['しずかでいいね'] },
  rain: { idle: ['雨の日はおうちで勉強だね'], running: ['雨のおとがきこえるね'], paused: ['雨、やむかなぁ'] },
  snow: { idle: ['ゆきだ！あったかくしてね'], running: ['さむいけどがんばろ'], paused: ['ゆき、つもるかな'] },
  night: { idle: ['夜もがんばるの？えらいね'], running: ['夜ふかしはほどほどにね'], finished: ['ゆっくりやすんでね'] },
};

/** その場面と空で言うセリフの候補（3つ以上） */
export function speechLines(scene: Scene, sky: Sky): readonly string[] {
  return [...(SKY_LINES[sky][scene] ?? []), ...SCENE_LINES[scene]];
}

/** seed で決まる1つを選ぶ（同じ場面の間は同じ文のままにする） */
export function pickLine(lines: readonly string[], seed: number): string {
  const n = lines.length;
  return lines[((Math.floor(seed) % n) + n) % n];
}

/** 天気の結果を使い続ける長さ */
export const WEATHER_FRESH_MS = 30 * 60 * 1000;

/**
 * 端末に持っている天気をどうするか。ageMs は結果の古さ（なければ null）、granted は位置の許可済みか。
 * keep: そのまま / fetch: 取り直す / clear: 消して「天気を表示」のボタンを出す / none: 何もしない
 */
export function weatherCacheDecision(ageMs: number | null, granted: boolean): 'keep' | 'fetch' | 'clear' | 'none' {
  if (ageMs === null) return granted ? 'fetch' : 'none';
  if (ageMs >= 0 && ageMs < WEATHER_FRESH_MS) return 'keep';
  return granted ? 'fetch' : 'clear';
}
