'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { motionFrames, type Pet } from '@/lib/pets';

// Pet Cats Pack の絵は 50×50 のコマの中で、横 11〜36・縦 16〜31 にだけ描かれている。
// その周りを切り取って大きく見せる（切り取る窓: 左上 (8, 13) から 30×20）。
const CROP = { x: 8, y: 13, w: 30, h: 20 };
const SCALE = 8;

const REDUCED = '(prefers-reduced-motion: reduce)';

function subscribeReduced(onChange: () => void) {
  const q = window.matchMedia(REDUCED);
  q.addEventListener('change', onChange);
  return () => q.removeEventListener('change', onChange);
}

function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED).matches, () => false);
}

/** 勉強中（moving）だけ歩く。それ以外と「動きを減らす」設定のときは寝ている1枚の絵 */
export function PetSprite({ pet, motion, moving }: { pet: Pet; motion: string; moving: boolean }) {
  const reduced = usePrefersReducedMotion();
  const animate = moving && !reduced;
  const frames = motionFrames(motion, pet.frames);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!animate) return;
    // なめらか: 8コマを 0.8秒で1周。カクカク: 0.5秒ごとに切り替え
    const interval = motion === 'two' ? 500 : 100;
    const id = window.setInterval(() => setStep((s) => s + 1), interval);
    return () => window.clearInterval(id);
  }, [animate, motion]);

  const frame = animate ? frames[step % frames.length] : 0;
  const size = pet.frameSize * SCALE;
  const style: React.CSSProperties = animate
    ? {
        backgroundImage: `url(${pet.walk})`,
        backgroundSize: `${pet.frames * size}px ${size}px`,
        backgroundPosition: `${-(frame * pet.frameSize + CROP.x) * SCALE}px ${-CROP.y * SCALE}px`,
      }
    : {
        backgroundImage: `url(${pet.sleep})`,
        backgroundSize: `${size}px ${size}px`,
        backgroundPosition: `${-CROP.x * SCALE}px ${-CROP.y * SCALE}px`,
      };

  return (
    <div
      role="img"
      aria-label={animate ? `${pet.name}が歩いています` : `${pet.name}が休んでいます`}
      className="bg-no-repeat [image-rendering:pixelated]"
      style={{ width: CROP.w * SCALE, height: CROP.h * SCALE, ...style }}
    />
  );
}
