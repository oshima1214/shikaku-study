/** 週の目標の選択肢（30分から50時間まで30分刻み） */
export function goalOptions(): { value: number; label: string }[] {
  const out: { value: number; label: string }[] = [];
  for (let m = 30; m <= 3000; m += 30) {
    const h = Math.floor(m / 60);
    const r = m % 60;
    out.push({ value: m, label: h === 0 ? `${r}分` : r === 0 ? `${h}時間` : `${h}時間${r}分` });
  }
  return out;
}
