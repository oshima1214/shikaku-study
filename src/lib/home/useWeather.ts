'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { parseWeather, roundCoord, WEATHER_FRESH_MS, weatherCacheDecision, type Weather } from './sky';

// 天気はスマホから直接 Open-Meteo に問い合わせる（位置はアプリのサーバーに送らない）。
// 送る緯度・経度は約10km単位に丸める。結果だけを端末に30分持つ。
const CACHE_KEY = 'home-weather';
const CHANGE_EVENT = 'home-weather-change';

type Cached = { at: number; weather: Weather; tempC: number | null };

function readCache(): string | null {
  try {
    return window.localStorage.getItem(CACHE_KEY);
  } catch {
    return null;
  }
}

function writeCache(value: Cached | null) {
  try {
    if (value === null) window.localStorage.removeItem(CACHE_KEY);
    else window.localStorage.setItem(CACHE_KEY, JSON.stringify(value));
  } catch {
    // 保存できなくても、この画面では表示する
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function parseCache(raw: string | null): Cached | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<Cached>;
    if (typeof v.at !== 'number' || typeof v.weather !== 'string') return null;
    if (!['sunny', 'cloudy', 'rain', 'snow'].includes(v.weather)) return null;
    return { at: v.at, weather: v.weather as Weather, tempC: typeof v.tempC === 'number' ? v.tempC : null };
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

// 1分ごとと、アプリに戻ってきたときに、天気が古くなっていないか見直す
function subscribeTick(onChange: () => void) {
  const id = window.setInterval(onChange, 60_000);
  document.addEventListener('visibilitychange', onChange);
  return () => {
    window.clearInterval(id);
    document.removeEventListener('visibilitychange', onChange);
  };
}
const minuteNow = () => Math.floor(Date.now() / 60_000);

function getPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 10_000,
      maximumAge: WEATHER_FRESH_MS,
    });
  });
}

async function fetchWeather(): Promise<Cached> {
  const pos = await getPosition();
  const lat = roundCoord(pos.coords.latitude);
  const lon = roundCoord(pos.coords.longitude);
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    '&current=temperature_2m,weather_code&timezone=Asia%2FTokyo';
  const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error('weather');
  const parsed = parseWeather(await res.json());
  if (!parsed) throw new Error('weather');
  return { at: Date.now(), ...parsed };
}

async function geolocationGranted(): Promise<boolean> {
  try {
    if (!navigator.permissions) return false;
    const s = await navigator.permissions.query({ name: 'geolocation' });
    return s.state === 'granted';
  } catch {
    return false;
  }
}

/**
 * 今の天気。canAsk は「📍 天気を表示」のボタンを出すかどうか（まだ天気がなく、断られてもいない）。
 * サーバーでの描画では天気なし・ボタンなし。
 */
export function useWeather() {
  const raw = useSyncExternalStore(subscribe, readCache, () => undefined);
  const cached = useMemo(() => (raw === undefined ? null : parseCache(raw)), [raw]);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState(false);

  const tick = useSyncExternalStore(subscribeTick, minuteNow, () => 0);

  // 古ければ、許可済みの端末でだけ自動で取り直す（許可の画面はボタンを押したときだけ出す）。
  // 許可がなくて取り直せないときは消して、ボタンを出す
  useEffect(() => {
    if (raw === undefined) return;
    const age = cached ? Date.now() - cached.at : null;
    if (weatherCacheDecision(age, true) === 'keep') return;
    let cancelled = false;
    void (async () => {
      const decision = weatherCacheDecision(age, await geolocationGranted());
      if (cancelled) return;
      if (decision === 'clear') {
        writeCache(null);
        return;
      }
      if (decision !== 'fetch') return;
      try {
        const next = await fetchWeather();
        if (!cancelled) writeCache(next);
      } catch {
        // 取れなければ、前の結果のまま（なければ晴れの空）
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [raw, cached, tick]);

  const request = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      writeCache(await fetchWeather());
    } catch {
      setRefused(true);
    } finally {
      setBusy(false);
    }
  }, [busy]);

  const supported = raw !== undefined && typeof navigator !== 'undefined' && 'geolocation' in navigator;
  return {
    weather: cached?.weather ?? null,
    tempC: cached?.tempC ?? null,
    canAsk: supported && !cached && !refused,
    busy,
    request,
  };
}
