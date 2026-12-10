'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { UnsavedNotice, useReportUnsaved } from '@/components/unsaved/UnsavedChanges';
import { useToast } from '@/components/ui/Toast';
import { UNIT_TEMPLATES } from '@/lib/coverage/templates';
import { findPet, PETS, type PetMotion } from '@/lib/pets';
import { goalOptions } from '@/lib/goal';
import {
  addCertification,
  deleteAccount,
  deleteCertification,
  endCertification,
  joinClass,
  leaveClass,
  updateCertification,
  updateDisplayName,
  updatePetSettings,
  updateShareStudyTime,
  updateWeeklyGoal,
  type SettingsState,
} from './actions';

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

function Err({ message }: { message?: string }) {
  return message ? (
    <p role="alert" className="break-words text-sm font-semibold text-alert-text">{message}</p>
  ) : null;
}

export function DisplayNameForm({ initial }: { initial: string }) {
  const [name, setName] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const dirty = name !== saved;
  useReportUnsaved('display-name', dirty);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const toast = useToast();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError(undefined);
    try {
      const r = await call(() => updateDisplayName({}, formOf({ display_name: name })), '保存できませんでした。もう一度お試しください');
      if (r.error) setError(r.error);
      else {
        // サーバーは前後の空白を除いて保存するので、手元も同じ形にそろえる
        const stored = name.trim();
        setName(stored);
        setSaved(stored);
        toast.show('表示名を保存しました');
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <ListGroup title="プロフィール">
        <form onSubmit={submit} className="flex flex-col gap-3 p-4">
          <TextField label="表示名" value={name} onChange={(e) => setName(e.target.value)} required maxLength={50} />
          <UnsavedNotice show={dirty} />
          <Err message={error} />
          <Button type="submit" disabled={pending || !dirty} className="w-full">変更</Button>
        </form>
      </ListGroup>
      {toast.node}
    </>
  );
}

export function ShareStudyTimeForm({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const dirty = on !== saved;
  useReportUnsaved('share-study-time', dirty);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const toast = useToast();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError(undefined);
    try {
      const r = await call(() => updateShareStudyTime({}, formOf({ share: on ? '1' : '0' })), '保存できませんでした。もう一度お試しください');
      if (r.error) setError(r.error);
      else {
        setSaved(on);
        toast.show(on ? 'みんなの記録に公開しました' : '公開をやめました');
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <ListGroup
        title="みんなの記録"
        footer="公開すると、同じクラスの人に表示名と今週の勉強時間が見えます。資格名やメモは見えません。"
      >
        <form onSubmit={submit} className="flex flex-col gap-3 p-4">
          <label className="flex min-h-11 items-center justify-between gap-3">
            <span className="text-base">自分の勉強時間を公開する</span>
            <input
              type="checkbox"
              checked={on}
              onChange={(e) => setOn(e.target.checked)}
              className="size-6 shrink-0 accent-[var(--color-accent)]"
            />
          </label>
          <UnsavedNotice show={dirty} />
          <Err message={error} />
          <Button type="submit" disabled={pending || !dirty} className="w-full">保存</Button>
        </form>
      </ListGroup>
      {toast.node}
    </>
  );
}

const MOTION_OPTIONS: { value: PetMotion; label: string }[] = [
  { value: 'smooth', label: 'なめらか' },
  { value: 'two', label: 'カクカク' },
];

export function PetForm({ initialPet, initialMotion }: { initialPet: string; initialMotion: string }) {
  const start = { pet: findPet(initialPet).id, motion: initialMotion === 'two' ? 'two' : 'smooth' };
  const [pet, setPet] = useState(start.pet);
  const [motion, setMotion] = useState(start.motion);
  const [saved, setSaved] = useState(start);
  const dirty = pet !== saved.pet || motion !== saved.motion;
  useReportUnsaved('pet', dirty);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const toast = useToast();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError(undefined);
    try {
      const r = await call(() => updatePetSettings({}, formOf({ pet_id: pet, pet_motion: motion })), '保存できませんでした。もう一度お試しください');
      if (r.error) setError(r.error);
      else {
        setSaved({ pet, motion });
        toast.show('ペットを保存しました');
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <ListGroup title="ペット" footer="ホーム画面で、勉強中に動きます。">
        <form onSubmit={submit} className="flex flex-col gap-4 p-4">
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="ペットを選ぶ">
            {PETS.map((p) => {
              const on = pet === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPet(p.id)}
                  aria-pressed={on}
                  aria-label={p.name}
                  className={`press flex flex-col items-center rounded-field bg-ground py-1 ${on ? 'ring-2 ring-accent' : ''}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- ドット絵をぼかさず小さく出すだけ */}
                  <img src={p.sleep} alt="" width={64} height={64} className="[image-rendering:pixelated]" />
                  <span className="text-xs font-semibold text-secondary">{p.name}</span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-secondary">動き方</span>
            <div className="flex gap-2">
              {MOTION_OPTIONS.map((o) => {
                const on = motion === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => setMotion(o.value)}
                    aria-pressed={on}
                    className={`press min-h-11 flex-1 rounded-field px-3 text-[15px] font-semibold ${on ? 'bg-accent text-white' : 'bg-ground text-ink'}`}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          </div>
          <UnsavedNotice show={dirty} />
          <Err message={error} />
          <Button type="submit" disabled={pending || !dirty} className="w-full">保存</Button>
        </form>
      </ListGroup>
      {toast.node}
    </>
  );
}

export function WeeklyGoalForm({ initial }: { initial: number }) {
  const options = goalOptions();
  // 30分刻みに乗っていない値は、近い選択肢に寄せる
  const start = options.some((o) => o.value === initial)
    ? initial
    : options.reduce((a, b) => (Math.abs(b.value - initial) < Math.abs(a.value - initial) ? b : a)).value;
  const [value, setValue] = useState(String(start));
  const [saved, setSaved] = useState(String(start));
  const dirty = value !== saved;
  useReportUnsaved('weekly-goal', dirty);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const toast = useToast();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError(undefined);
    try {
      const r = await call(() => updateWeeklyGoal({}, formOf({ weekly_goal_minutes: value })), '目標を保存できませんでした');
      if (r.error) setError(r.error);
      else {
        setSaved(value);
        toast.show('週の目標を保存しました');
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <>
    <ListGroup title="週の目標" footer="ホームの輪（勉強時間）の目標になります。">
      <form onSubmit={submit} className="flex flex-col gap-3 p-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="weekly-goal" className="text-[13px] font-semibold text-secondary">1週間の勉強時間</label>
          <select id="weekly-goal" value={value} onChange={(e) => setValue(e.target.value)} className={fieldClass}>
            {options.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
        <UnsavedNotice show={dirty} />
        <Err message={error} />
        <Button type="submit" disabled={pending || !dirty} className="w-full">保存</Button>
      </form>
    </ListGroup>
    {toast.node}
    </>
  );
}

export type CertRow = { id: string; name: string; examDate: string | null; ended: boolean };

function CertSheet({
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
      trailing={
        <Button variant="plain" type="submit" form="cert-form" disabled={pending} className="-mr-3">
          {cert ? '保存' : '追加'}
        </Button>
      }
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

export function CertificationList({ certs }: { certs: CertRow[] }) {
  // 編集中の資格の id。'new' は追加。null は閉じている
  const [openId, setOpenId] = useState<string | null>(null);
  const toast = useToast();
  const current = certs.find((c) => c.id === openId) ?? null;
  const close = () => setOpenId(null);

  return (
    <>
      <ListGroup title="資格">
        {certs.map((c) => (
          <ListRow key={c.id} onClick={() => setOpenId(c.id)} chevron>
            <span className="flex flex-col">
              <span className="truncate font-semibold">
                {c.name}
                {c.ended && <span className="ml-2 text-xs font-normal text-secondary">（終了）</span>}
              </span>
              <span className="truncate text-[13px] text-secondary">試験日: {c.examDate ?? '未定'}</span>
            </span>
          </ListRow>
        ))}
        <ListRow onClick={() => setOpenId('new')} className="font-semibold text-accent">
          ＋ 資格を追加
        </ListRow>
      </ListGroup>
      {openId !== null && (
        <CertSheet
          key={openId}
          cert={openId === 'new' ? null : current}
          open
          onClose={close}
          onDone={(m) => {
            close();
            toast.show(m);
          }}
        />
      )}
      {toast.node}
    </>
  );
}

export function ClassSection({ joined, className }: { joined: boolean; className: string | null }) {
  // 参加するとフォームが消えるので、通知は残る親で出す
  const toast = useToast();
  return (
    <>
      <ListGroup title="クラス">
        {joined ? (
          <>
            <div className="min-h-11 truncate px-4 py-2.5 text-base">
              {className ?? '（クラス名を表示できません）'}
            </div>
            <LeaveClassButton />
          </>
        ) : (
          <JoinClassForm onJoined={() => toast.show('クラスに入りました')} />
        )}
      </ListGroup>
      {toast.node}
    </>
  );
}

function JoinClassForm({ onJoined }: { onJoined: () => void }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError(undefined);
    try {
      const r = await call(() => joinClass({}, formOf({ code })), 'クラスに入れませんでした。もう一度お試しください');
      if (r.error) setError(r.error);
      else {
        setCode('');
        onJoined();
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 p-4">
      <TextField label="クラスコード" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
      <Err message={error} />
      <Button type="submit" disabled={pending} className="w-full">入る</Button>
    </form>
  );
}

/** 確認してから実行する、赤い文字の行 */
function DangerRow({
  label,
  confirmMessage,
  action,
  fallback,
}: {
  label: string;
  confirmMessage: string;
  action: () => Promise<SettingsState>;
  fallback: string;
}) {
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function click() {
    if (pending) return;
    if (!window.confirm(confirmMessage)) return;
    setPending(true);
    setError(undefined);
    try {
      const r = await call(action, fallback);
      if (r.error) setError(r.error);
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={click}
        disabled={pending}
        className="press flex min-h-11 w-full items-center px-4 py-2.5 text-left text-base font-semibold text-alert-text active:bg-alert-soft disabled:text-disabled"
      >
        {label}
      </button>
      {error && <p role="alert" className="break-words px-4 pb-3 text-sm font-semibold text-alert-text">{error}</p>}
    </div>
  );
}

function LeaveClassButton() {
  return (
    <DangerRow
      label="クラスを抜ける"
      confirmMessage="クラスを抜けます。よろしいですか？"
      action={() => leaveClass()}
      fallback="クラスを抜けられませんでした。もう一度お試しください"
    />
  );
}

export function DeleteAccountButton({
  confirmMessage = '記録・予定がすべて消え、元に戻せません。アカウントを消しますか？',
}: { confirmMessage?: string } = {}) {
  return (
    <DangerRow
      label="アカウントを削除"
      confirmMessage={confirmMessage}
      action={() => deleteAccount()}
      fallback="アカウントを消せませんでした"
    />
  );
}
