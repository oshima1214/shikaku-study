'use client';

import { useState } from 'react';
import { addUnit, deleteUnit, setUnitStatus, updateUnit } from '@/app/(student)/progress/units/actions';
import type { ActionResult } from '@/app/(student)/progress/actions';
import type { CertUnit } from '@/lib/coverage/coverage';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Sheet } from '../ui/Sheet';
import { TextField } from '../ui/TextField';
import { STATUS_STYLES } from './status';

const SAVE_ERROR = '保存できませんでした。もう一度お試しください';

async function call(fn: () => Promise<ActionResult>): Promise<ActionResult> {
  try {
    return await fn();
  } catch {
    return { ok: false, error: SAVE_ERROR };
  }
}

function formOf(section: string, title: string): FormData {
  const fd = new FormData();
  fd.set('section', section);
  fd.set('title', title);
  return fd;
}

/** 単元を1つ見る・変える画面。unit が null なら新しく足す */
export function UnitSheet({
  certId,
  unit,
  open,
  onClose,
  onDone,
}: {
  certId: string;
  unit: CertUnit | null;
  open: boolean;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [section, setSection] = useState(unit?.section ?? '');
  const [title, setTitle] = useState(unit?.title ?? '');
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function run(fn: () => Promise<ActionResult>, message: string) {
    if (pending) return;
    setPending(true);
    setError(undefined);
    const r = await call(fn);
    setPending(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    onDone(message);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (unit) void run(() => updateUnit(unit.id, formOf(section, title)), '単元を保存しました');
    else void run(() => addUnit(certId, formOf(section, title)), '単元を追加しました');
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={unit ? '単元' : '単元を追加'}
      leading={<Button variant="plain" onClick={onClose} className="-ml-3">閉じる</Button>}
      trailing={
        <Button variant="plain" type="submit" form="unit-form" disabled={pending} className="-mr-3">
          {unit ? '保存' : '追加'}
        </Button>
      }
    >
      {unit && (
        <fieldset className="mb-4 overflow-hidden rounded-list bg-card">
          <legend className="sr-only">状態</legend>
          {STATUS_STYLES.map((s, i) => {
            const selected = unit.status === i;
            return (
              <button
                key={s.label}
                type="button"
                aria-pressed={selected}
                disabled={pending}
                onClick={() => (selected ? onClose() : void run(() => setUnitStatus(unit.id, String(i)), `「${s.label}」にしました`))}
                className="relative flex min-h-11 w-full items-center gap-3 px-4 py-2.5 text-left text-base active:bg-ground [&+&]:before:absolute [&+&]:before:inset-x-0 [&+&]:before:top-0 [&+&]:before:ml-4 [&+&]:before:h-[0.5px] [&+&]:before:bg-separator [&+&]:before:content-['']"
              >
                <span className={`size-3 shrink-0 rounded-full ${s.dot}`} aria-hidden />
                <span className="flex-1">{s.label}</span>
                {selected && <Icon name="check" size={18} strokeWidth={2.5} className="text-accent" />}
              </button>
            );
          })}
        </fieldset>
      )}
      <form id="unit-form" onSubmit={submit} className="flex flex-col gap-4 rounded-list bg-card p-4">
        <TextField label="単元名" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="例: データベース" autoComplete="off" />
        <TextField label="区分（なくてもOK）" value={section} onChange={(e) => setSection(e.target.value)} placeholder="例: テクノロジ系" autoComplete="off" />
      </form>
      {error && <p role="alert" className="break-words px-1 pt-3 text-sm font-semibold text-alert-text">{error}</p>}
      <div className="flex flex-col gap-1 pt-4">
        <Button type="submit" form="unit-form" disabled={pending} className="w-full">
          {unit ? '名前を保存' : '追加'}
        </Button>
        {unit && (
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() => {
              if (!window.confirm('この単元を削除します。よろしいですか？')) return;
              void run(() => deleteUnit(unit.id), '単元を削除しました');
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
