import type { Sky } from '@/lib/home/sky';

// ホームの空の動き。空のグラデーションの上、カードの後ろに重ねる（押せない）。
// 数は少なめにして、CSS のアニメーションだけで動かす。位置は番号から決める（毎回同じ・ちらつかない）。
export function WeatherLayer({ sky }: { sky: Sky }) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {sky === 'rain' &&
        Array.from({ length: 20 }, (_, i) => (
          <span
            key={i}
            className="wx-rain absolute top-0 block h-6 w-[2px] rounded-full bg-white/60"
            style={{
              left: `${(i * 41) % 105}%`,
              ['--dur' as string]: `${0.7 + (i % 4) * 0.12}s`,
              ['--delay' as string]: `${-((i * 0.37) % 1.2)}s`,
            }}
          />
        ))}
      {sky === 'snow' &&
        Array.from({ length: 16 }, (_, i) => (
          <span
            key={i}
            className="wx-snow absolute top-0 block rounded-full bg-white"
            style={{
              left: `${(i * 29) % 100}%`,
              width: 5 + (i % 3) * 2,
              height: 5 + (i % 3) * 2,
              ['--dur' as string]: `${8 + (i % 5)}s`,
              ['--delay' as string]: `${-((i * 1.3) % 9)}s`,
            }}
          />
        ))}
      {(sky === 'cloudy' || sky === 'sunny') &&
        Array.from({ length: sky === 'cloudy' ? 3 : 2 }, (_, i) => (
          <span
            key={i}
            className="wx-cloud absolute block"
            style={{
              top: `${8 + i * 17}%`,
              left: `${15 + i * 35}%`,
              ['--dur' as string]: `${70 + i * 25}s`,
              ['--delay' as string]: `${-(i * 23)}s`,
            }}
          >
            <Cloud scale={sky === 'cloudy' ? 1.2 - i * 0.15 : 0.7 - i * 0.1} tint={sky === 'cloudy' ? 'bg-white/80' : 'bg-white/70'} />
          </span>
        ))}
      {sky === 'night' &&
        Array.from({ length: 10 }, (_, i) => (
          <span
            key={i}
            className="wx-star absolute block rounded-full bg-white"
            style={{
              top: `${3 + ((i * 23) % 22)}%`,
              left: `${(i * 37 + 7) % 96}%`,
              width: 3 + (i % 3),
              height: 3 + (i % 3),
              boxShadow: '0 0 6px rgba(255,255,255,0.8)',
              ['--dur' as string]: `${2.4 + (i % 4) * 0.6}s`,
              ['--delay' as string]: `${-(i * 0.7)}s`,
            }}
          />
        ))}
    </div>
  );
}

function Cloud({ scale, tint }: { scale: number; tint: string }) {
  return (
    <span className="relative block" style={{ width: 120 * scale, height: 44 * scale }}>
      <span className={`absolute bottom-0 left-0 h-[60%] w-full rounded-full ${tint}`} />
      <span className={`absolute bottom-[25%] left-[18%] h-[75%] w-[42%] rounded-full ${tint}`} />
      <span className={`absolute bottom-[20%] left-[45%] h-[90%] w-[40%] rounded-full ${tint}`} />
    </span>
  );
}
