import { PETS } from './pets';
export type CertificationInput = { name: string; exam_date: string };

export type CertificationResult =
  | { ok: true; value: { name: string; exam_date: string | null } }
  | { ok: false; error: string };

export function validateCertification(input: CertificationInput): CertificationResult {
  const name = input.name.trim();
  if (name.length === 0) return { ok: false, error: '資格名を入れてください' };
  if ([...name].length > 100) return { ok: false, error: '資格名は100文字までです' };
  const exam_date = input.exam_date.trim() === '' ? null : input.exam_date.trim();
  return { ok: true, value: { name, exam_date } };
}

export type StudyLogInput = {
  certification_id: string;
  studied_on: string;
  minutes: string;
  memo: string;
  score: string;
  max_score: string;
};

export type StudyLogResult =
  | {
      ok: true;
      value: {
        certification_id: string;
        studied_on: string;
        minutes: number;
        memo: string | null;
        score: number | null;
        max_score: number | null;
      };
    }
  | { ok: false; error: string };

const INT = /^-?\d+$/;

export function validateStudyLog(input: StudyLogInput): StudyLogResult {
  const certification_id = input.certification_id.trim();
  if (certification_id === '') return { ok: false, error: '資格を選んでください' };
  const studied_on = input.studied_on.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(studied_on)) return { ok: false, error: '日付を入れてください' };

  const minutesText = input.minutes.trim();
  const minutes = INT.test(minutesText) ? Number(minutesText) : NaN;
  if (!(minutes >= 1 && minutes <= 1440)) {
    return { ok: false, error: '勉強時間は1〜1440分で入れてください' };
  }

  const memoText = input.memo.trim();
  if ([...memoText].length > 200) return { ok: false, error: 'メモは200文字までです' };
  const memo = memoText === '' ? null : memoText;

  const scoreText = input.score.trim();
  const maxText = input.max_score.trim();
  if ((scoreText === '') !== (maxText === '')) {
    return { ok: false, error: '得点と満点は両方入れてください' };
  }
  if (scoreText === '') {
    return {
      ok: true,
      value: { certification_id, studied_on, minutes, memo, score: null, max_score: null },
    };
  }
  const max_score = INT.test(maxText) ? Number(maxText) : NaN;
  if (!(max_score >= 1)) return { ok: false, error: '満点は1以上で入れてください' };
  const score = INT.test(scoreText) ? Number(scoreText) : NaN;
  if (!(score >= 0 && score <= max_score)) {
    return { ok: false, error: '得点は0から満点までで入れてください' };
  }
  return { ok: true, value: { certification_id, studied_on, minutes, memo, score, max_score } };
}

export type PlanItemInput = { certification_id: string; due_on: string; title: string };

export type PlanItemResult =
  | { ok: true; value: { certification_id: string; due_on: string; title: string } }
  | { ok: false; error: string };

export function validatePlanItem(input: PlanItemInput): PlanItemResult {
  const certification_id = input.certification_id.trim();
  if (certification_id === '') return { ok: false, error: '資格を選んでください' };
  const title = input.title.trim();
  if (title.length === 0) return { ok: false, error: 'やることを入れてください' };
  if ([...title].length > 100) return { ok: false, error: 'やることは100文字までです' };
  const due_on = input.due_on.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due_on)) return { ok: false, error: '日付を入れてください' };
  return { ok: true, value: { certification_id, due_on, title } };
}

export type ClassNameResult = { ok: true; value: string } | { ok: false; error: string };

export function validateClassName(input: string): ClassNameResult {
  const name = input.trim();
  if (name.length === 0) return { ok: false, error: 'クラス名を入れてください' };
  if ([...name].length > 50) return { ok: false, error: 'クラス名は50文字までです' };
  return { ok: true, value: name };
}

export type WeeklyGoalResult = { ok: true; value: number } | { ok: false; error: string };

export function validateWeeklyGoal(input: string): WeeklyGoalResult {
  const text = input.trim();
  const n = Number(text);
  if (text === '' || !Number.isInteger(n) || n < 30 || n > 3000) {
    return { ok: false, error: '目標は30分から50時間の間で選んでください' };
  }
  return { ok: true, value: n };
}

export type UnitResult =
  | { ok: true; value: { section: string | null; title: string } }
  | { ok: false; error: string };

export function validateUnit(input: { section: string; title: string }): UnitResult {
  const title = input.title.trim();
  if (title.length === 0) return { ok: false, error: '単元名を入れてください' };
  if ([...title].length > 100) return { ok: false, error: '単元名は100文字までです' };
  const sectionText = input.section.trim();
  if ([...sectionText].length > 50) return { ok: false, error: '区分は50文字までです' };
  return { ok: true, value: { section: sectionText === '' ? null : sectionText, title } };
}

export type UnitStatusResult = { ok: true; value: 0 | 1 | 2 | 3 } | { ok: false; error: string };

export function validateUnitStatus(input: string): UnitStatusResult {
  const text = input.trim();
  if (!/^[0-3]$/.test(text)) return { ok: false, error: '状態を選んでください' };
  return { ok: true, value: Number(text) as 0 | 1 | 2 | 3 };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type UnitAdvanceResult =
  | { ok: true; value: { ids: string[]; status: 1 | 2 | 3 } | null }
  | { ok: false; error: string };

/** 記録と一緒に進める単元。unit_ids はカンマ区切り。選んでいなければ value は null */
export function validateUnitAdvance(input: { unit_ids: string; unit_status: string }): UnitAdvanceResult {
  const ids = Array.from(new Set(input.unit_ids.split(',').map((s) => s.trim()).filter((s) => s !== '')));
  if (ids.length === 0) return { ok: true, value: null };
  if (ids.length > 200) return { ok: false, error: '単元は200までです' };
  if (!ids.every((id) => UUID.test(id))) return { ok: false, error: '単元の選び方が正しくありません' };
  const text = input.unit_status.trim();
  if (!/^[1-3]$/.test(text)) return { ok: false, error: 'どこまで進んだかを選んでください' };
  return { ok: true, value: { ids, status: Number(text) as 1 | 2 | 3 } };
}

export type PetSettingsResult =
  | { ok: true; value: { pet_id: string; pet_motion: 'smooth' | 'two' } }
  | { ok: false; error: string };

export function validatePetSettings(input: { pet_id: string; pet_motion: string }): PetSettingsResult {
  const pet_id = input.pet_id.trim();
  if (!PETS.some((p) => p.id === pet_id)) return { ok: false, error: 'ペットを選んでください' };
  const motion = input.pet_motion.trim();
  if (motion !== 'smooth' && motion !== 'two') return { ok: false, error: '動き方を選んでください' };
  return { ok: true, value: { pet_id, pet_motion: motion } };
}

export type ExamDateResult = { ok: true; value: string } | { ok: false; error: string };

/** 予定の画面で決める試験日。今日以降の日付だけ */
export function validateExamDate(input: string, today: string): ExamDateResult {
  const v = input.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return { ok: false, error: '日付を選んでください' };
  const [y, m, d] = v.split('-').map(Number);
  const real = new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
  if (real !== v) return { ok: false, error: '日付を選んでください' };
  if (v < today) return { ok: false, error: '今日より後の日付を選んでください' };
  return { ok: true, value: v };
}
