// ホームの猫のカードの下に出す「やる気につながる情報」（連続日数・今週と目標・いちばん近い試験）
import type { ProgressViewModel } from './student';

export type HomeSummary = {
  streak: number;
  weekMinutes: number;
  goalMinutes: number;
  /** 今週の目標に対する割合（0〜100） */
  percent: number;
  /** 試験日のある資格のうち、いちばん近いもの（今日も含む）。なければ null */
  nearest: { name: string; days: number } | null;
};

export function homeSummary(model: ProgressViewModel, goalMinutes: number): HomeSummary {
  const upcoming = model.certs
    .filter((c): c is typeof c & { daysUntilExam: number } => c.daysUntilExam !== null && c.daysUntilExam >= 0)
    .sort((a, b) => a.daysUntilExam - b.daysUntilExam);
  return {
    streak: model.streakDays,
    weekMinutes: model.weekMinutesAll,
    goalMinutes,
    percent: goalMinutes > 0 ? Math.min(100, Math.round((model.weekMinutesAll / goalMinutes) * 100)) : 0,
    nearest: upcoming[0] ? { name: upcoming[0].name, days: upcoming[0].daysUntilExam } : null,
  };
}
