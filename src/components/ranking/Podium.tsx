import { findPet } from '@/lib/pets';
import { formatMinutes } from '@/lib/progress';
import type { RankingEntry } from '@/lib/views/ranking';
import { podiumOrder } from '@/lib/views/ranking';

// Pet Cats Pack の絵は 50×50 のコマの横 11〜36・縦 16〜31 に描かれている。周りを切って立ち姿（歩くの1コマ目）を出す
const CROP = { x: 8, y: 13, w: 30, h: 20 };
const SCALE = 3;

const PLACE = {
  1: { height: 'h-24', color: 'from-[#ffe27a] to-[#f5b700]', text: 'text-[#7a5a00]', medal: '🥇' },
  2: { height: 'h-16', color: 'from-[#eef1f5] to-[#b9c2cc]', text: 'text-[#4a5561]', medal: '🥈' },
  3: { height: 'h-12', color: 'from-[#f6d2b0] to-[#cd8a52]', text: 'text-[#6b3d16]', medal: '🥉' },
} as const;

function StandingPet({ petId }: { petId: string }) {
  const pet = findPet(petId);
  const size = pet.frameSize * SCALE;
  return (
    <div
      aria-hidden
      className="bg-no-repeat [image-rendering:pixelated]"
      style={{
        width: CROP.w * SCALE,
        height: CROP.h * SCALE,
        backgroundImage: `url(${pet.walk})`,
        backgroundSize: `${pet.frames * size}px ${size}px`,
        backgroundPosition: `${-CROP.x * SCALE}px ${-CROP.y * SCALE}px`,
      }}
    />
  );
}

/** 上位3人の表彰台。1位が真ん中で高く、2位が左、3位が右。その人が選んだペットを乗せる */
export function Podium({ entries }: { entries: RankingEntry[] }) {
  const order = podiumOrder(entries);
  if (order.length === 0) return null;
  return (
    <div className="flex items-end justify-center gap-2 px-2 pt-4" role="list" aria-label="上位3人">
      {order.map(({ place, entry }, i) => {
        const p = PLACE[place];
        return (
          <div key={`${place}-${entry.name}-${i}`} role="listitem" className="flex w-[30%] max-w-[120px] flex-col items-center">
            <span className="text-[22px] leading-none" aria-hidden>
              {place === 1 ? '👑' : ' '}
            </span>
            <StandingPet petId={entry.petId} />
            <span className={`mt-1 max-w-full truncate text-[13px] font-bold ${entry.isMe ? 'text-accent' : 'text-ink'}`}>
              {entry.name}
              {entry.isMe && '（あなた）'}
            </span>
            <span className="text-xs font-semibold text-secondary tabular-nums">{formatMinutes(entry.minutes)}</span>
            <div
              className={`anim-rise mt-1 flex w-full items-start justify-center rounded-t-[12px] bg-gradient-to-b pt-1.5 ${p.height} ${p.color}`}
              style={{ animationDelay: `${(3 - place) * 0.12}s` }}
            >
              <span className={`text-[20px] font-extrabold ${p.text}`}>
                <span aria-hidden>{p.medal}</span>
                <span className="sr-only">{place}位</span>
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
