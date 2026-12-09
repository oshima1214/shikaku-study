export const STORAGE_LIMIT_BYTES = 1024 * 1024 * 1024;

/** 合計が limit の 90% を超えたときだけ、古い順に 80% 以下になるまで消す対象を選ぶ。 */
export function pickFilesToDelete(
  files: { path: string; size: number; created_at: string }[],
  limit: number,
): string[] {
  let total = files.reduce((sum, f) => sum + f.size, 0);
  if (total <= limit * 0.9) return [];
  const sorted = [...files].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  const picked: string[] = [];
  for (const f of sorted) {
    if (total <= limit * 0.8) break;
    picked.push(f.path);
    total -= f.size;
  }
  return picked;
}
