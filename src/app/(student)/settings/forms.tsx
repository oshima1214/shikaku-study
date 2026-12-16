'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { TextField } from '@/components/ui/TextField';
import { UnsavedNotice, useReportUnsaved } from '@/components/unsaved/UnsavedChanges';
import { useToast } from '@/components/ui/Toast';
import { CertSheet, type CertRow } from '@/components/certs/CertSheet';
import { findPet, PETS, type PetMotion } from '@/lib/pets';
import { goalOptions } from '@/lib/goal';
import {
  deleteAccount,
  joinClass,
  leaveClass,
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

/**
 * 選んだらすぐ保存する欄。画面にはすぐ反映し、保存に失敗したら元の値に戻してエラーを出す。
 * 保存中にもう一度選ばれたら、その選択は受け付けない（順番が入れ替わって古い値が残らないように）。
 */
function useAutoSave<T>(initial: T, save: (v: T) => Promise<SettingsState>, fallback: string) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const toast = useToast();
  async function change(next: T, message: string) {
    if (pending) return;
    const prev = value;
    setValue(next);
    setError(undefined);
    setPending(true);
    try {
      const r = await call(() => save(next), fallback);
      if (r.error) {
        setValue(prev);
        setError(r.error);
      } else toast.show(message);
    } finally {
      setPending(false);
    }
  }
  return { value, change, error, pending, toastNode: toast.node };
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
    // 変えていないのに Enter で送られたときは何もしない
    if (pending || !dirty) return;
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
      <ListGroup>
        <form onSubmit={submit} className="flex flex-col gap-3 p-4">
          <TextField label="表示名" value={name} onChange={(e) => setName(e.target.value)} required maxLength={50} />
          <UnsavedNotice show={dirty} />
          <Err message={error} />
          {dirty && (
            <Button type="submit" disabled={pending} className="w-full">保存</Button>
          )}
        </form>
      </ListGroup>
      {toast.node}
    </>
  );
}

export function ShareStudyTimeForm({ initial }: { initial: boolean }) {
  const share = useAutoSave(initial, (on: boolean) => updateShareStudyTime({}, formOf({ share: on ? '1' : '0' })), '保存できませんでした。もう一度お試しください');
  return (
    <>
      <ListGroup
        title="みんなの記録"
        footer="公開すると、同じクラスの人に表示名と今週の勉強時間が見えます。選んだペットも表示されます。資格名やメモは見えません。"
      >
        <div className="flex flex-col gap-2 p-4">
          <label className="flex min-h-11 items-center justify-between gap-3">
            <span className="text-base">自分の勉強時間を公開する</span>
            <input
              type="checkbox"
              checked={share.value}
              disabled={share.pending}
              onChange={(e) => void share.change(e.target.checked, e.target.checked ? 'みんなの記録に公開しました' : '公開をやめました')}
              className="size-6 shrink-0 accent-[var(--color-accent)]"
            />
          </label>
          <Err message={share.error} />
        </div>
      </ListGroup>
      {share.toastNode}
    </>
  );
}

const MOTION_OPTIONS: { value: PetMotion; label: string }[] = [
  { value: 'smooth', label: 'なめらか' },
  { value: 'two', label: 'カクカク' },
];

export function PetForm({ initialPet, initialMotion }: { initialPet: string; initialMotion: string }) {
  const settings = useAutoSave(
    { pet: findPet(initialPet).id, motion: initialMotion === 'two' ? 'two' : 'smooth' },
    (v: { pet: string; motion: string }) => updatePetSettings({}, formOf({ pet_id: v.pet, pet_motion: v.motion })),
    '保存できませんでした。もう一度お試しください',
  );
  const { pet, motion } = settings.value;

  return (
    <>
      <ListGroup footer="ホーム画面で、勉強中に動きます。選ぶとすぐ保存されます。">
        <div className="flex flex-col gap-4 p-4">
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="ペットを選ぶ">
            {PETS.map((p) => {
              const on = pet === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => !on && void settings.change({ pet: p.id, motion }, 'ペットを変えました')}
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
                    onClick={() => !on && void settings.change({ pet, motion: o.value }, '動き方を変えました')}
                    aria-pressed={on}
                    className={`press min-h-11 flex-1 rounded-full px-3 text-[15px] font-semibold ${on ? 'bg-accent text-white' : 'bg-ground text-ink'}`}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          </div>
          <Err message={settings.error} />
        </div>
      </ListGroup>
      {settings.toastNode}
    </>
  );
}

export function WeeklyGoalForm({ initial }: { initial: number }) {
  const options = goalOptions();
  // 30分刻みに乗っていない値は、近い選択肢に寄せる
  const start = options.some((o) => o.value === initial)
    ? initial
    : options.reduce((a, b) => (Math.abs(b.value - initial) < Math.abs(a.value - initial) ? b : a)).value;
  const goal = useAutoSave(String(start), (v: string) => updateWeeklyGoal({}, formOf({ weekly_goal_minutes: v })), '目標を保存できませんでした');

  return (
    <>
    <ListGroup title="週の目標" footer="ホームと進捗の輪（勉強時間）の目標になります。選ぶとすぐ保存されます。">
      <div className="flex flex-col gap-3 p-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="weekly-goal" className="text-[13px] font-semibold text-secondary">1週間の勉強時間</label>
          <select
            id="weekly-goal"
            value={goal.value}
            disabled={goal.pending}
            onChange={(e) => void goal.change(e.target.value, '週の目標を保存しました')}
            className={fieldClass}
          >
            {options.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
        <Err message={goal.error} />
      </div>
    </ListGroup>
    {goal.toastNode}
    </>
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
