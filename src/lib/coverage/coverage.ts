import type { Database } from '@/lib/supabase/types';

export type CertUnit = Database['public']['Tables']['cert_units']['Row'];
export type UnitStatus = 0 | 1 | 2 | 3;

export const UNIT_STATUS_LABELS = ['未着手', '読んだ', '問題を解いた', '復習済み'] as const;

export type Coverage = { percent: number; counts: [number, number, number, number]; total: number };

/** 単元ごとの値（0, 1/3, 2/3, 1）の平均を％にする。単元がなければ null */
export function computeCoverage(units: Pick<CertUnit, 'status'>[]): Coverage | null {
  if (units.length === 0) return null;
  const counts: [number, number, number, number] = [0, 0, 0, 0];
  let sum = 0;
  for (const u of units) {
    const s = Math.min(3, Math.max(0, u.status)) as UnitStatus;
    counts[s] += 1;
    sum += s / 3;
  }
  return { percent: Math.round((sum / units.length) * 100), counts, total: units.length };
}

/** position 順に並べ、区分ごとにまとめる。区分なしの組が先頭、ほかは最初に出てきた順 */
export function groupUnitsBySection<T extends Pick<CertUnit, 'section' | 'position'>>(
  units: T[],
): { section: string | null; units: T[] }[] {
  const sorted = units.slice().sort((a, b) => a.position - b.position);
  const groups = new Map<string | null, T[]>();
  for (const u of sorted) {
    const list = groups.get(u.section);
    if (list) list.push(u);
    else groups.set(u.section, [u]);
  }
  const result = [...groups.entries()].map(([section, list]) => ({ section, units: list }));
  return [...result.filter((g) => g.section === null), ...result.filter((g) => g.section !== null)];
}
