// AI のスケジュールの答え（ブロック）を確かめ、日ごとのやることに分ける。
// AI は「どの単元を、いつからいつまで、何をするか」だけを答え、毎日のやることはここで決める。

export type TaskKind = 'read' | 'practice' | 'review';

export const KIND_LABELS: Record<TaskKind, string> = {
  read: 'テキストを読む',
  practice: '問題を解く',
  review: '復習する',
};

/** チェックしたときに進める単元の状態 */
export const KIND_STATUS: Record<TaskKind, 1 | 2 | 3> = { read: 1, practice: 2, review: 3 };

/** 1日のやることの上限（資格ごと） */
export const MAX_TASKS_PER_DAY = 4;

export type PlanUnit = { id: string; section: string | null; title: string; status: number };
/** unit は AI に送った単元の番号（1 から） */
export type Block = { unit: number; kind: TaskKind; from: string; to: string };
export type NewTask = { unit_id: string; due_on: string; kind: TaskKind; title: string; position: number };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;

function toMs(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}
function fromMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}
function isDay(v: unknown): v is string {
  return typeof v === 'string' && DAY.test(v) && fromMs(toMs(v)) === v;
}

/** 1日の目安の分。週の目標を7日と、試験日のある資格の数で割る（最低10分） */
export function dailyMinutes(weeklyGoal: number, certCount: number): number {
  return Math.max(10, Math.round(weeklyGoal / 7 / Math.max(1, certCount)));
}

/** 一度に組むのは今日から何日分までか（やることが増えすぎないように。残りは組み直しで続きを組む） */
export const MAX_WINDOW_DAYS = 180;

/** 組める日の範囲（今日〜試験日の前日、ただし180日分まで）。試験日が今日以前なら null */
export function scheduleWindow(today: string, examDate: string): { from: string; to: string } | null {
  const last = toMs(examDate) - MS_PER_DAY;
  if (last < toMs(today)) return null;
  return { from: today, to: fromMs(Math.min(last, toMs(today) + (MAX_WINDOW_DAYS - 1) * MS_PER_DAY)) };
}

/** AI の答えの文から JSON を取り出す（```json で囲まれていても、前後に文があっても読む） */
function extractJson(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

/** AI の答えを確かめる。ない単元・知らない kind・範囲の外の日付などがあれば null */
export function parseBlocks(text: string, unitCount: number, window: { from: string; to: string }): Block[] | null {
  const json = extractJson(text);
  if (typeof json !== 'object' || json === null) return null;
  const raw = (json as { blocks?: unknown }).blocks;
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const blocks: Block[] = [];
  for (const b of raw) {
    if (typeof b !== 'object' || b === null) return null;
    const { unit, kind, from, to } = b as Record<string, unknown>;
    if (typeof unit !== 'number' || !Number.isInteger(unit) || unit < 1 || unit > unitCount) return null;
    if (kind !== 'read' && kind !== 'practice' && kind !== 'review') return null;
    if (!isDay(from) || !isDay(to) || from > to || from < window.from || to > window.to) return null;
    blocks.push({ unit, kind, from, to });
  }
  return blocks;
}

/**
 * ブロックを日ごとのやることに分ける。同じ日・単元・kind は1つにし、kept（残すチェック済み）と同じものは入れない。
 * 1日のやることは（kept と合わせて）上限まで。あふれた分は入れない。日付順、同じ日はブロックの順。
 */
export function expandBlocks(
  blocks: Block[],
  units: PlanUnit[],
  kept: { due_on: string; unit_id: string | null; kind: string }[],
): NewTask[] {
  const key = (day: string, unitId: string | null, kind: string) => `${day}|${unitId ?? ''}|${kind}`;
  const seen = new Set(kept.map((k) => key(k.due_on, k.unit_id, k.kind)));
  const perDay = new Map<string, number>();
  for (const k of kept) perDay.set(k.due_on, (perDay.get(k.due_on) ?? 0) + 1);
  const keptPerDay = new Map(perDay);
  const out: NewTask[] = [];
  for (const b of blocks) {
    const unit = units[b.unit - 1];
    for (let ms = toMs(b.from); ms <= toMs(b.to); ms += MS_PER_DAY) {
      const day = fromMs(ms);
      const k = key(day, unit.id, b.kind);
      if (seen.has(k)) continue;
      seen.add(k);
      const n = (perDay.get(day) ?? 0) + 1;
      // その日がいっぱい（チェック済みと合わせて上限）なら、その日には入れない
      if (n > MAX_TASKS_PER_DAY) continue;
      perDay.set(day, n);
      out.push({
        unit_id: unit.id,
        due_on: day,
        kind: b.kind,
        title: `${unit.title}：${KIND_LABELS[b.kind]}`,
        position: n - 1 - (keptPerDay.get(day) ?? 0),
      });
    }
  }
  return out.sort((a, b) => (a.due_on === b.due_on ? a.position - b.position : a.due_on < b.due_on ? -1 : 1));
}
