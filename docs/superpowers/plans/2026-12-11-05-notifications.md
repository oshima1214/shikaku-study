# 計画5：通知（PWA と Web Push）実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 生徒が設定した時刻に「毎日の通知」、勉強が止まっているときは「勉強できていないときの通知」が、スマホに Web Push で届く。アプリはホーム画面に追加でき（PWA）、iPhone の人には追加の手順を案内する。

**Architecture:** 生徒ごとの設定は `notification_settings`、端末ごとの購読は `push_subscriptions`（どちらも本人だけの RLS）。「いま誰に何を送るか」は DB の関数 `due_notifications(p_now)` が決め（DB テストで確かめる）、Supabase の pg_cron が数分おきに pg_net で Edge Function `send-notifications` を呼び、その中で Web Push（VAPID）を送って `mark_notified` で記録する。テスト通知だけは Next.js のサーバーアクションから `web-push` で直接送る。

**Tech Stack:** 計画1〜4と同じ ＋ `web-push`（Node、テスト通知用）、Supabase Edge Function（Deno、`npm:web-push`）、pg_cron・pg_net・Vault（Supabase 側の設定。手順書で案内）

**Spec:** `docs/superpowers/specs/2026-12-08-shikaku-study-design.md` §8.9（§6 の iPhone の制約、§8.10 の通知設定の行、§8.11）

## Global Constraints

- はじめの設定（そのまま使う）: 毎日の通知 届く・`20:00`・「今日の勉強を記録しよう」／勉強できていないときの通知 届く・`2` 日・「2日記録がないよ。5分だけでもやってみよう」
- 「勉強できていない」= (a) 最後の記録から設定した日数以上たっている（記録が1件もない場合も含む）、または (b) 期限を過ぎてチェックのない予定がある（終了した資格の予定は除く）。(b) のときの文面は「期限を過ぎた予定があるよ: {一番古い期限切れの予定のやること}」
- 送るのは毎日の通知の時刻。1日に送るのは **1通まで**: 勉強できていない条件に当たり、その通知がオンなら「勉強できていないときの通知」、そうでなく毎日の通知がオンなら「毎日の通知」。両方オフなら送らない
- 時刻と日付はすべて日本時間。判定は「設定時刻 ≤ いま」かつ「今日まだ送っていない」（数分おきの実行で取りこぼさない）
- 対象は生徒だけ。通知設定と購読は本人だけが見られ、変えられる（先生にも見えない）
- 文面: 1〜60文字。時刻: `HH:MM`（00:00〜23:59）。日数: 1〜14
- 通知を押すとアプリの `/progress` を開く。通知のタイトルは「資格学習」
- 届かない状態の表示（設定画面）:
  - iPhone/iPad でホーム画面から開いていない:「iPhone では、ホーム画面に追加したアプリからだけ通知が届きます」と、共有ボタン →「ホーム画面に追加」の手順
  - ブラウザが通知に対応していない:「このブラウザは通知に対応していません」
  - 通知が拒否されている:「通知が許可されていません。端末の設定から許可してください」
  - まだオンにしていない:「通知が届かない状態です」と「通知をオンにする」ボタン
  - 購読済み:「この端末に通知が届きます」と「テスト通知を送る」ボタン
- 秘密の値: `VAPID_PRIVATE_KEY` はサーバー側と Edge Function だけ。公開鍵は `NEXT_PUBLIC_VAPID_PUBLIC_KEY`。`VAPID_SUBJECT`（`mailto:` の連絡先）
- 届かなくなった購読（Web Push の 404・410）は消す
- 計画3の見た目（部品・トークン）を使う。動き・44px・コントラストの決まりも同じ

## Review Focus

1. **1日に2通以上届く**: 数分おきの実行が重なっても、同じ生徒には1日1通まで（`mark_notified` が「まだ送っていない」ときだけ記録し、送る前に取る形）→ Task 2 の DB テスト
2. **日本時間の境目**: 23:58 に設定した生徒に 0:02 の実行で前の日の分を送らない、日付が変わったらまた送れる → Task 2 の DB テスト
3. **ほかの人の購読・設定**: 先生や他人から見えない・書けない → Task 2 の DB テスト
4. **iPhone でホーム画面に追加していない**: 「通知をオンにする」を出さず、追加の手順を案内する → Task 1 のテスト（判定の純関数）
5. **鍵がない・間違っている**: テスト通知で日本語のエラーを出し、画面が固まらない → Task 3

---

### Task 1: PWA（ホーム画面に追加・アイコン・サービスワーカー）

**Files:** Create `src/app/manifest.ts`, `src/app/icons/[size]/route.tsx`, `src/app/apple-icon.tsx`, `public/sw.js`, `src/components/pwa/RegisterServiceWorker.tsx`, `src/lib/pwa/install.ts`, `src/lib/pwa/install.test.ts`. Modify `src/app/layout.tsx`

**Interfaces:**
- `manifest.ts`: name「資格学習」, short_name「資格学習」, start_url `/`, display `standalone`, background_color `#F2F2F7`, theme_color `#F2F2F7`, icons 192・512（`/icons/192`, `/icons/512`, `image/png`, 512 は `purpose: 'any maskable'` も）
- アイコンは `next/og` の `ImageResponse` で作る（画像ファイルは置かない）: 角丸の青→紫のグラデーション（`#0A84FF`→`#5E5CE6`）に白い3重の輪（ログイン画面のアイコンと同じ絵）。`apple-icon.tsx` は 180px
- `public/sw.js`: `push` で `event.data.json()` の `{ title, body, url }` を `showNotification(title, { body, icon: '/icons/192', badge: '/icons/192', data: { url } })`。`notificationclick` で通知を閉じ、同じ origin の開いている画面があれば `focus` して `navigate(url)`、なければ `clients.openWindow(url)`。`install`/`activate` で `skipWaiting`/`clients.claim`。キャッシュはしない
- `RegisterServiceWorker`（client）: `navigator.serviceWorker` があれば `/sw.js` を `register`。layout に置く
- `install.ts`:
  ```ts
  export type InstallState = 'unsupported' | 'ios-needs-install' | 'denied' | 'default' | 'granted';
  export function installState(input: { userAgent: string; standalone: boolean; hasPush: boolean; permission: 'default' | 'denied' | 'granted' | null }): InstallState;
  // iPhone/iPad（iPadOS の Mac 偽装 UA でも maxTouchPoints は渡さない簡易版: /iPhone|iPad|iPod/）で standalone でない → 'ios-needs-install'
  // hasPush が false → 'unsupported'、permission をそのまま（null は 'default'）
  ```
- [ ] **Step 1: 失敗するテスト** `install.test.ts`: iPhone の UA・standalone false → `'ios-needs-install'`（hasPush が false でも）／iPhone・standalone true・hasPush true・granted → `'granted'`／Android Chrome・hasPush true・default → `'default'`／denied → `'denied'`／hasPush false（デスクトップの古いブラウザ）→ `'unsupported'`
- [ ] **Step 2:** `npm test` → 失敗
- [ ] **Step 3:** 実装（`proxy.ts` の matcher が `/sw.js`・`/manifest.webmanifest`・`/icons/*`・`/apple-icon*` をログイン前でも通すこと。今の matcher で弾かれるなら除外に足す）
- [ ] **Step 4:** `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` → 成功
- [ ] **Step 5:** コミット `feat: PWA（ホーム画面に追加とサービスワーカー）`

---

### Task 2: DB（通知設定・購読・送る相手の判定）

**Files:** Create `supabase/migrations/0006_notifications.sql`, `tests/db/notifications.test.ts`. Modify `src/lib/supabase/types.ts`

**Interfaces:**
- `notification_settings(user_id uuid pk default auth.uid() → profiles on delete cascade, daily_enabled bool not null default true, daily_time time not null default '20:00', daily_message text not null default '今日の勉強を記録しよう' check(char_length between 1 and 60), idle_enabled bool not null default true, idle_days int not null default 2 check(between 1 and 14), idle_message text not null default '2日記録がないよ。5分だけでもやってみよう' check(char_length between 1 and 60), last_sent_on date null, updated_at timestamptz not null default now())`。RLS: 本人だけ select/insert/update。`last_sent_on` は本人が書けない（列の権限で外す）
- `push_subscriptions(id uuid pk, user_id uuid not null default auth.uid() → profiles on delete cascade, endpoint text not null unique check(char_length ≤ 1000 and endpoint like 'https://%'), p256dh text not null, auth text not null, created_at)`。RLS: 本人だけ select/insert/delete。同じ endpoint を別の人が登録したら、前の人の行を置き換える RPC `save_push_subscription(p_endpoint, p_p256dh, p_auth)`（security definer、呼んだ人の行にする）
- RPC（service_role だけ）:
  - `due_notifications(p_now timestamptz) returns table(user_id uuid, kind text, body text)` … Global Constraints の決まりどおり。生徒（`role = 'student'`）で、購読が1つ以上あり、`last_sent_on` が JST の今日でなく、`daily_time <= (p_now at time zone 'Asia/Tokyo')::time` の人。設定の行がない生徒ははじめの設定として扱う（`left join` と `coalesce`）。`kind` は `'idle'` か `'daily'`。期限切れの予定があれば idle の文面は「期限を過ぎた予定があるよ: {title}」（一番古い `due_on`）、なければ設定の `idle_message`
  - `mark_notified(p_user uuid, p_now timestamptz) returns boolean` … その人の `last_sent_on` が JST の今日でなければ今日にして true、すでに今日なら false（送る前に呼び、true のときだけ送る）。設定の行がなければ作る
  - `subscriptions_for(p_user uuid) returns table(id uuid, endpoint text, p256dh text, auth text)`、`delete_subscription(p_id uuid)`
- [ ] **Step 1: 失敗するテスト** `tests/db/notifications.test.ts`
  - `本人は設定と購読を読み書きでき、先生・他人は見えない・書けない`
  - `本人は last_sent_on を書き換えられない`
  - `文面 61 文字・日数 0 と 15 は断られる`
  - `設定の行がない生徒は 20:00 から毎日の通知の対象になる`（p_now = JST 20:01 → daily と「今日の勉強を記録しよう」、19:59 → 対象外）
  - `記録が 2 日ない生徒は idle になる`、`記録が昨日ある生徒は daily`、`記録が1件もない生徒は idle`
  - `期限切れでチェックのない予定があると「期限を過ぎた予定があるよ: テキスト 4〜7章」`（一番古いもの。終了した資格の予定は数えない）
  - `毎日オフ・idle オン・条件に当たる → idle、当たらない → 対象外`／`両方オフ → 対象外`
  - `購読がない生徒・先生は対象外`
  - `mark_notified は1日1回だけ true、2回目は false、対象から外れる`
  - `23:58 設定で JST 0:02 の実行は前日の分を送らない（last_sent_on は前日、今日の時刻にはまだならない）`
  - `日付が変わると、また対象になる`
  - `save_push_subscription: 同じ endpoint を別の生徒が登録すると、行はその生徒のものになる`
  - `due_notifications・mark_notified・subscriptions_for・delete_subscription は authenticated から呼べない`
  - `auth.users を消すと設定と購読も消える`
- [ ] **Step 2:** `npm run test:db` → 失敗
- [ ] **Step 3:** 実装
- [ ] **Step 4:** `npm run test:db`, `npm run typecheck` → 成功
- [ ] **Step 5:** コミット `feat: 通知設定と送る相手の判定`

---

### Task 3: 設定画面の通知の欄・購読・テスト通知

**Files:** Create `src/lib/notifications/validation.ts` / `.test.ts`, `src/lib/notifications/push.server.ts`, `src/app/(student)/settings/notification-actions.ts`, `src/app/(student)/settings/NotificationSection.tsx`. Modify `src/app/(student)/settings/page.tsx`, `package.json`（`web-push` と `@types/web-push`）

**Interfaces:**
- `validateNotificationSettings(input: unknown): { ok: true; value: { daily_enabled: boolean; daily_time: string; daily_message: string; idle_enabled: boolean; idle_days: number; idle_message: string } } | { ok: false; error: string }` … 時刻「時刻は 00:00〜23:59 で入れてください」、日数「日数は1〜14日で選んでください」、文面「文面は1〜60文字で入れてください」（前後の空白を除く）
- `notification-actions.ts`（'use server'）: `saveNotificationSettings(input)`、`saveSubscription(sub: { endpoint; keys: { p256dh; auth } })`（引数を確かめて `save_push_subscription`）、`removeSubscription(endpoint)`、`sendTestNotification()`（本人の購読すべてに `web-push` で「テスト通知です。通知は届いています」を送る。鍵がない →「通知の設定がまだ終わっていません（管理者に連絡してください）」、送れない →「テスト通知を送れませんでした」、404・410 の購読は消す）。どれも `{ ok: true } | { ok: false; error }`
- `push.server.ts`（server-only）: `sendPush(sub, payload: { title: string; body: string; url: string })`、VAPID は `NEXT_PUBLIC_VAPID_PUBLIC_KEY`・`VAPID_PRIVATE_KEY`・`VAPID_SUBJECT`
- `NotificationSection`（client、設定画面の「通知」の `ListGroup`）: Global Constraints の「届かない状態の表示」を `installState` で出し分け。「通知をオンにする」で `Notification.requestPermission()` → `registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })` → `saveSubscription`。設定: 毎日の通知（スイッチ・時刻・文面）、勉強できていないときの通知（スイッチ・日数 1〜14 の選択・文面）、「保存」。保存で通知「通知の設定を保存しました」。スイッチは `role="switch"` と `aria-checked`、44px
- [ ] **Step 1: 失敗するテスト** `validation.test.ts`: はじめの設定 → ok／`'24:00'`・`'9:00'`・`'aa'` → 時刻のエラー（`'09:00'` は ok）／日数 0・15・`'x'` → エラー／文面 61 文字・空白だけ → エラー／前後の空白は除かれる
- [ ] **Step 2:** `npm test` → 失敗
- [ ] **Step 3:** 実装（サーバーアクションの await はすべて try/catch/finally）
- [ ] **Step 4:** `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` → 成功
- [ ] **Step 5:** コミット `feat: 通知の設定と購読、テスト通知`

---

### Task 4: 送る仕組み（Edge Function と定期実行）と手順書

**Files:** Create `supabase/functions/send-notifications/index.ts`, `supabase/functions/_shared/payload.ts`, `src/lib/notifications/payload.test.ts`（`_shared/payload.ts` を vitest から読む）, `docs/notifications-setup.sql`（手で流す定期実行の SQL のひな形）. Modify `docs/setup.md`, `vitest.config.ts`（必要なら）

**Interfaces:**
- `_shared/payload.ts`（Deno でも Node でも動く素の TS）: `buildPayload(kind: 'daily' | 'idle', body: string): { title: '資格学習'; body: string; url: '/progress' }`
- Edge Function（Deno）: リクエストヘッダー `authorization: Bearer <CRON_SECRET>` が環境変数 `CRON_SECRET` と一致しなければ 401。`createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)` で `due_notifications(now)` → 1人ずつ `mark_notified`（true のときだけ）→ `subscriptions_for` の全端末に `npm:web-push` で送る → 404・410 は `delete_subscription`。結果 `{ sent, skipped, removed }` を JSON で返す。1人の失敗で全体を止めない
- `docs/notifications-setup.sql`: pg_cron と pg_net を有効にする、Vault に Edge Function の URL と `CRON_SECRET` を入れる、`cron.schedule('send-notifications', '*/5 * * * *', …net.http_post…)` のひな形（値は `<…>` の置き場所）
- `docs/setup.md` に「8. 通知の準備」: VAPID の鍵を作る（`npx web-push generate-vapid-keys`）、Vercel に `NEXT_PUBLIC_VAPID_PUBLIC_KEY`・`VAPID_PRIVATE_KEY`（鍵マーク）・`VAPID_SUBJECT`、`0006_notifications.sql` を流す、Edge Function を作る（Supabase CLI で `supabase functions deploy send-notifications --no-verify-jwt`、または管理画面に貼る）と、その秘密の値（`VAPID_*`・`CRON_SECRET`）、`docs/notifications-setup.sql` を流す、iPhone での確かめ方（ホーム画面に追加 → 設定 → 通知をオンにする → テスト通知）
- [ ] **Step 1: 失敗するテスト** `payload.test.ts`: `buildPayload('idle', 'x')` → `{ title: '資格学習', body: 'x', url: '/progress' }`
- [ ] **Step 2:** `npm test` → 失敗
- [ ] **Step 3:** 実装（Edge Function は Deno の型を使うので、`tsconfig.json` と ESLint の対象から `supabase/functions` を外す。vitest は `_shared` だけ読む）
- [ ] **Step 4:** `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` → 成功
- [ ] **Step 5:** コミット `feat: 通知を送る Edge Function と手順書`
