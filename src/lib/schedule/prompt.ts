// AI にスケジュールを頼む文。送るのは資格名・日付・1日の目安の分・範囲の単元とその状態だけ
// （名前・クラス・勉強のメモは送らない）。
import { UNIT_STATUS_LABELS } from '../coverage/coverage';
import type { PlanUnit } from './plan';

export const SCHEDULE_SYSTEM_PROMPT = [
  'あなたは資格試験の勉強計画を立てる先生です。',
  '試験日の前日までに、まだ終わっていない単元を優先して、読む（read）→問題を解く（practice）→復習する（review）の順に割り振ってください。',
  '最後の数日は復習に充ててください。1日にやることは多くても4つまでにしてください。',
  '答えは次の形の JSON だけにしてください。説明の文は書かないでください。',
  '{"blocks":[{"unit":単元の番号,"kind":"read"か"practice"か"review","from":"YYYY-MM-DD","to":"YYYY-MM-DD"}]}',
].join('\n');

export function buildScheduleRequest(input: {
  certName: string;
  today: string;
  examDate: string;
  /** 組む最後の日（試験日の前日、または今日から180日目） */
  planUntil: string;
  minutesPerDay: number;
  units: PlanUnit[];
}): string {
  const lines = input.units.map((u, i) => {
    const status = UNIT_STATUS_LABELS[Math.min(3, Math.max(0, u.status))];
    return `${i + 1}. ${u.section ? `[${u.section}] ` : ''}${u.title}（${status}）`;
  });
  return [
    `資格: ${input.certName}`,
    `今日: ${input.today}`,
    `試験日: ${input.examDate}`,
    `今日から ${input.planUntil} までの日付で組んでください`,
    `1日に勉強できる目安: ${input.minutesPerDay}分`,
    '単元（番号. [区分] 単元名（今の状態））:',
    ...lines,
  ].join('\n');
}
