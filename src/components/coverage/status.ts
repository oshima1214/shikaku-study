import { UNIT_STATUS_LABELS } from '@/lib/coverage/coverage';

/** 状態ごとの印の色（未着手 灰・読んだ 黄・問題を解いた 青・復習済み 緑）。文字は濃い色で読めるようにする */
export const STATUS_STYLES = [
  { label: UNIT_STATUS_LABELS[0], pill: 'bg-[#e9e9eb] text-[#3c3c43]', dot: 'bg-[#c7c7cc]' },
  { label: UNIT_STATUS_LABELS[1], pill: 'bg-[#fff3c4] text-[#7a5a00]', dot: 'bg-[#ffcc00]' },
  { label: UNIT_STATUS_LABELS[2], pill: 'bg-[#d6e9ff] text-[#004c99]', dot: 'bg-[#0a84ff]' },
  { label: UNIT_STATUS_LABELS[3], pill: 'bg-[#d8f5df] text-[#1e7e34]', dot: 'bg-[#34c759]' },
] as const;

export function statusStyle(status: number) {
  return STATUS_STYLES[Math.min(3, Math.max(0, status))];
}
