'use client';

import { useState } from 'react';
import {
  addCertification,
  deleteCertification,
  endCertification,
  updateCertification,
  type SettingsState,
} from '@/app/(student)/settings/actions';
import { UNIT_TEMPLATES } from '@/lib/coverage/templates';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { TextField } from '../ui/TextField';

export type CertRow = { id: string; name: string; examDate: string | null; ended: boolean };

const fieldClass =
  'min-h-11 w-full rounded-field bg-ground px-3 text-base text-ink outline-none focus:ring-2 focus:ring-accent';

/** サーバーアクションを呼ぶ。通信の失敗でも画面が固まらないようにする（リダイレクトはそのまま通す） */
async function call(fn: () => Promise<SettingsState>, fallback: string): Promise<SettingsState> {
  try {
    return await fn();
  } catch (e) {
    const digest = (e as { digest?: unknown } | null)?.digest;
    if (typeof digest === 'string' && digest.startsWith('NEXT_REDIRECT')) throw e;
    return { error: fallback };
  }
}

function formOf(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
}

/** 資格を追加・編集する画面（下から出る）。ボタンは下の大きいものだけ */
export function CertSheet({
  cert,
  open,
  onClose,
  onDone,
}: {
  cert: CertRow | null; // null は追加
  open: boolean;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [name, setName] = useState(cert?.name ?? '');
  const [examDate, setExamDate] = useState(cert?.examDate ?? '');
  const [template, setTemplate] = useState('');
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function run(fn: () => Promise<SettingsState>, fallback: string, message: string) {
    if (pending) return;
    setPending(true);
    setError(undefined);
    let r: SettingsState;
    try {
      r = await call(fn, fallback);
    } finally {
      setPending(false);
    }
    if (r.error) {
      setError(r.error);
      return;
    }
    onDone(message);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const fields = { name, exam_date: examDate };
    if (cert) {
      void run(() => updateCertification({}, formOf({ id: cert.id, ...fields })), '保存できませんでした。もう一度お試しください', '資格を保存しました');
    } else {
      void run(() => addCertification({}, formOf({ ...fields, template })), '追加できませんでした。もう一度お試しください', '資格を追加しました');
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={cert ? '資格を編集' : '資格を追加'}
      leading={<Button variant="plain" onClick={onClose} className="-ml-3">キャンセル</Button>}
    >
      <form id="cert-form" onSubmit={submit} className="flex flex-col gap-4 rounded-list bg-card p-4">
        <TextField label="資格名" value={name} onChange={(e) => setName(e.target.value)} placeholder="資格名" autoComplete="off" />
        <TextField label="試験日（わからなければ空でOK）" type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} />
        {!cert && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="cert-template" className="text-[13px] font-semibold text-secondary">
              範囲の一覧（単元の一覧から始められます）
            </label>
            <select id="cert-template" value={template} onChange={(e) => setTemplate(e.target.value)} className={fieldClass}>
              <option value="">あとで作る</option>
              {UNIT_TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
        )}
      </form>
      {error && <p role="alert" className="break-words px-1 pt-3 text-sm font-semibold text-alert-text">{error}</p>}
      <div className="flex flex-col gap-1 pt-4">
        <Button type="submit" form="cert-form" disabled={pending} className="w-full">
          {cert ? '保存' : '追加'}
        </Button>
        {cert && !cert.ended && (
          <Button
            variant="plain"
            disabled={pending}
            onClick={() => run(() => endCertification({}, formOf({ id: cert.id })), '終了にできませんでした', '資格を終了にしました')}
            className="w-full"
          >
            終了にする
          </Button>
        )}
        {cert && (
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() => {
              if (!window.confirm('この資格を削除します。記録と予定も消えます。よろしいですか？')) return;
              void run(() => deleteCertification({}, formOf({ id: cert.id })), '削除できませんでした。もう一度お試しください', '資格を削除しました');
            }}
            className="w-full"
          >
            削除
          </Button>
        )}
      </div>
    </Sheet>
  );
}
