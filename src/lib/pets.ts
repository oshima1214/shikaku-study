// ホーム画面のペット。絵は Pet Cats Pack（LuizMelo, CC0）。public/pets/ に置いている。
// 後で犬なども足せるように、id は 'cat-1' のような形にしている。

export type PetMotion = 'smooth' | 'two';

export type Pet = {
  id: string;
  name: string;
  /** 歩く動き。横に frames コマ並んだ画像 */
  walk: string;
  /** 休んでいる1枚の絵 */
  sleep: string;
  frames: number;
  /** 1コマの大きさ（正方形、px） */
  frameSize: number;
};

export const PETS: readonly Pet[] = [1, 2, 3, 4, 5, 6].map((n) => ({
  id: `cat-${n}`,
  name: `猫${n}`,
  walk: `/pets/cat-${n}/walk.png`,
  sleep: `/pets/cat-${n}/sleep.png`,
  frames: 8,
  frameSize: 50,
}));

/** 知らない id（後で消したペットなど）は猫1 */
export function findPet(id: string): Pet {
  return PETS.find((p) => p.id === id) ?? PETS[0];
}

/** 動かすコマ。'two'（カクカク）は1コマ目と5コマ目だけ、それ以外は全部 */
export function motionFrames(motion: string, frames: number): number[] {
  if (motion === 'two') return [0, Math.floor(frames / 2)];
  return Array.from({ length: frames }, (_, i) => i);
}
