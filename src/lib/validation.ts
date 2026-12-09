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
