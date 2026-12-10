'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/Button';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { useToast } from '@/components/ui/Toast';
import { useUnsavedChangesGuard } from '@/components/useUnsavedChangesGuard';
import { isSameValues } from '@/lib/forms/dirty';
import { detectInstallState } from '@/lib/pwa/detect';
import { IOS_ADD_TO_HOME_STEPS, type InstallState } from '@/lib/pwa/install';
import { withTimeout } from '@/lib/notifications/timeout';
import { urlBase64ToUint8Array } from '@/lib/notifications/vapid';
import type { NotificationSettingsValue } from '@/lib/notifications/validation';
import {
  hasSubscription,
  removeSubscription,
  saveNotificationSettings,
  saveSubscription,
  sendTestNotification,
  type NotificationResult,
} from './notification-actions';

const fieldClass =
  'min-h-11 rounded-field bg-ground px-3 text-base text-ink outline-none focus:ring-2 focus:ring-accent';
const ENABLE_FAILED = '通知をオンにできませんでした。ページを開き直してもう一度試してください';
const NOT_CONFIGURED = '通知の設定がまだ終わっていません（管理者に連絡してください）';

/** サーバーアクションを呼ぶ。通信の失敗でも画面が固まらないようにする（リダイレクトはそのまま通す） */
async function call(fn: () => Promise<NotificationResult>, fallback: string): Promise<NotificationResult> {
  try {
    return await fn();
  } catch (e) {
    const digest = (e as { digest?: unknown } | null)?.digest;
    if (typeof digest === 'string' && digest.startsWith('NEXT_REDIRECT')) throw e;
    return { ok: false, error: fallback };
  }
}

function Err({ message }: { message?: string }) {
  return message ? (
    <p role="alert" className="break-words text-sm font-semibold text-alert-text">{message}</p>
  ) : null;
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="press flex min-h-11 min-w-11 shrink-0 items-center justify-center"
    >
      <span className={`flex h-8 w-[52px] items-center rounded-full p-0.5 transition-colors ${checked ? 'bg-accent' : 'bg-disabled'}`}>
        <span className={`size-7 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : 'translate-x-0'}`} />
      </span>
    </button>
  );
}

const subscribeNever = () => () => {};

export function NotificationSection({ initial }: { initial: NotificationSettingsValue }) {
  // 端末の状態は画面を開いたとき（クライアントだけ）に読む。サーバー側の描画では null
  const detected = useSyncExternalStore(subscribeNever, detectInstallState, () => null);
  const [override, setOverride] = useState<InstallState | null>(null);
  const state = override ?? detected;
  const setState = setOverride;
  const [saveError, setSaveError] = useState<string>();

  // 許可済みでも、この端末の購読がなければ「オンにする」に戻す。購読があるのに本人の行がなければ静かに保存し直す
  useEffect(() => {
    if (detected !== 'granted') return;
    let cancelled = false;
    (async () => {
      try {
        const reg = await withTimeout(navigator.serviceWorker.getRegistration(), 5000, 'timeout');
        const sub = await reg?.pushManager.getSubscription();
        if (cancelled) return;
        if (!sub) {
          setOverride('default');
          return;
        }
        if (!(await hasSubscription(sub.endpoint))) {
          const json = sub.toJSON();
          await saveSubscription({
            endpoint: json.endpoint ?? '',
            keys: { p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' },
          });
        }
      } catch {
        // 確かめられなくても画面はそのまま
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [detected]);
  const [form, setForm] = useState(initial);
  // 最後に保存した値。今の入力と違えば「保存していない変更がある」
  const [saved, setSaved] = useState(initial);
  const dirty = !isSameValues(form, saved);
  const guard = useUnsavedChangesGuard(dirty);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const toast = useToast();

  async function run(fn: () => Promise<void>) {
    if (pending) return;
    setPending(true);
    setError(undefined);
    try {
      await fn();
    } catch (e) {
      const digest = (e as { digest?: unknown } | null)?.digest;
      if (typeof digest === 'string' && digest.startsWith('NEXT_REDIRECT')) throw e;
      setError(e instanceof Error && e.message === ENABLE_FAILED ? ENABLE_FAILED : 'うまくいきませんでした。もう一度お試しください');
    } finally {
      setPending(false);
    }
  }

  const enable = () =>
    run(async () => {
      const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!publicKey) {
        setError(NOT_CONFIGURED);
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setState(permission === 'denied' ? 'denied' : 'default');
        return;
      }
      const registration = await withTimeout(navigator.serviceWorker.ready, 10000, ENABLE_FAILED);
      const existing = await registration.pushManager.getSubscription();
      const subscription =
        existing ??
        (await withTimeout(
          registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(publicKey),
          }),
          10000,
          ENABLE_FAILED,
        ));
      const json = subscription.toJSON();
      const r = await call(
        () =>
          saveSubscription({
            endpoint: json.endpoint ?? '',
            keys: { p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' },
          }),
        'この端末の通知を登録できませんでした',
      );
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setState('granted');
      toast.show('通知をオンにしました');
    });

  const test = () =>
    run(async () => {
      const r = await call(() => sendTestNotification(), 'テスト通知を送れませんでした');
      if (!r.ok) setError(r.error);
      else toast.show('テスト通知を送りました');
    });

  // 先にブラウザの購読をやめる（サーバーの行だけ消すと、次に開いたとき静かに保存し直されるため）。
  // サーバーの行が消せなくても、送ったときに 404/410 になって消える
  const stop = () =>
    run(async () => {
      const reg = await withTimeout(navigator.serviceWorker.getRegistration(), 5000, 'timeout');
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        const endpoint = sub.endpoint;
        await sub.unsubscribe();
        const r = await call(() => removeSubscription(endpoint), '通知を解除できませんでした');
        setState('default');
        if (!r.ok) {
          setError(r.error);
          return;
        }
      } else {
        setState('default');
      }
      toast.show('この端末の通知をやめました');
    });

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(undefined);
    return run(async () => {
      const r = await call(() => saveNotificationSettings(form), '設定を保存できませんでした');
      if (!r.ok) setSaveError(r.error);
      else {
        // サーバーは文面の前後の空白を除いて保存するので、手元も同じ形にそろえる
        const stored = { ...form, daily_message: form.daily_message.trim(), idle_message: form.idle_message.trim() };
        setForm(stored);
        setSaved(stored);
        toast.show('通知の設定を保存しました');
      }
    });
  };

  return (
    <>
      <ListGroup title="通知">
        <ListRow>
          <div className="flex flex-col gap-3 py-1">
            {state === null && <p className="text-sm text-secondary">確認しています…</p>}
            {state === 'ios-needs-install' && (
              <>
                <p className="text-base font-semibold text-ink">
                  iPhone では、ホーム画面に追加したアプリからだけ通知が届きます
                </p>
                <p className="text-sm text-secondary">
                  Safari の{IOS_ADD_TO_HOME_STEPS}を押して、追加したアイコンから開き直してください。
                </p>
              </>
            )}
            {state === 'unsupported' && (
              <p className="text-base font-semibold text-ink">このブラウザは通知に対応していません</p>
            )}
            {state === 'denied' && (
              <p className="text-base font-semibold text-ink">
                通知が許可されていません。端末の設定から許可してください
              </p>
            )}
            {state === 'default' && (
              <>
                <p className="text-base font-semibold text-ink">通知が届かない状態です</p>
                <Button onClick={enable} disabled={pending} className="w-full">通知をオンにする</Button>
              </>
            )}
            {state === 'granted' && (
              <>
                <p className="text-base font-semibold text-ink">この端末に通知が届きます</p>
                <Button variant="plain" onClick={test} disabled={pending} className="w-full">テスト通知を送る</Button>
                <Button variant="plain" onClick={stop} disabled={pending} className="w-full">この端末の通知をやめる</Button>
              </>
            )}
            <Err message={error} />
          </div>
        </ListRow>
        <form onSubmit={save} className="flex flex-col gap-4 p-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <span className="text-base font-semibold text-ink">毎日の通知</span>
              <Switch label="毎日の通知" checked={form.daily_enabled} onChange={(v) => setForm({ ...form, daily_enabled: v })} />
            </div>
            <label htmlFor="daily-time" className="text-[13px] font-semibold text-secondary">時刻</label>
            <input
              id="daily-time"
              type="time"
              required
              max="23:55"
              value={form.daily_time}
              onChange={(e) => setForm({ ...form, daily_time: e.target.value })}
              className={fieldClass}
            />
            <label htmlFor="daily-message" className="text-[13px] font-semibold text-secondary">文面</label>
            <input
              id="daily-message"
              type="text"
              maxLength={60}
              value={form.daily_message}
              onChange={(e) => setForm({ ...form, daily_message: e.target.value })}
              className={fieldClass}
            />
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <span className="text-base font-semibold text-ink">勉強できていないときの通知</span>
              <Switch label="勉強できていないときの通知" checked={form.idle_enabled} onChange={(v) => setForm({ ...form, idle_enabled: v })} />
            </div>
            <label htmlFor="idle-days" className="text-[13px] font-semibold text-secondary">記録がない日数</label>
            <select
              id="idle-days"
              value={String(form.idle_days)}
              onChange={(e) => setForm({ ...form, idle_days: Number(e.target.value) })}
              className={fieldClass}
            >
              {Array.from({ length: 14 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>{d}日</option>
              ))}
            </select>
            <label htmlFor="idle-message" className="text-[13px] font-semibold text-secondary">文面</label>
            <input
              id="idle-message"
              type="text"
              maxLength={60}
              value={form.idle_message}
              onChange={(e) => setForm({ ...form, idle_message: e.target.value })}
              className={fieldClass}
            />
            <p className="text-[13px] text-secondary">この通知は、毎日の通知と同じ時刻に届きます</p>
          </div>
          {dirty && (
            <p role="status" className="flex items-center gap-2 rounded-field bg-teacher-soft px-3 py-2 text-[13px] font-semibold text-teacher-text">
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-teacher-text" />
              保存していない変更があります
            </p>
          )}
          <Err message={saveError} />
          <Button type="submit" disabled={pending || !dirty} className="w-full">保存</Button>
        </form>
      </ListGroup>
      {toast.node}
      {guard}
    </>
  );
}
