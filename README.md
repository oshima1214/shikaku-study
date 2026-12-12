# 資格学習アプリ

学校で受ける資格試験に向けた勉強を支えるための Web アプリです。
生徒は学校の Microsoft アカウントでログインして、勉強の記録や予定を管理し、進み具合を確認できます。
先生は、クラスと生徒の学習状況を見ることができます。

Next.js 16 と Supabase（認証・データベース）で作られています。

## 現在の範囲

- ログイン（Microsoft アカウント）
- クラス
- ホーム（勉強タイマーとペット）
- 学習の記録
- 進捗の表示
- 出題範囲の達成率（単元ごとの進み具合）
- 予定（AI が試験日までの勉強スケジュールを組む。カレンダーと今日やること）
- みんなの記録（クラスの今週の勉強時間ランキング。公開を選んだ人だけ。上位3人は表彰台）
- 先生の画面（クラスと生徒の一覧・閲覧）
- チャット（先生と生徒）
- AI 相談（Google Gemini）
- 通知（Web Push。毎日の通知と、勉強できていないときの通知）

AI 相談と通知の準備は [docs/setup.md](docs/setup.md) の 6 と 8 にあります。

## 公開のための準備

Supabase・Azure・Vercel の設定、ログインの確認、先生の招待コードの決め方は、
[docs/setup.md](docs/setup.md) にまとめています。

## 開発の始め方

Node.js（Next.js 16 が動くバージョン）が必要です。

1. 依存パッケージを入れます。

```bash
npm install
```

2. `.env.example` をコピーして `.env.local` を作ります。

```bash
cp .env.example .env.local
```

3. `.env.local` に値を入れます。取得のしかたは [docs/setup.md](docs/setup.md) を見てください。

| 名前 | 内容 |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase の Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase の anon キー |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase の service_role キー（外に出さない） |
| `TEACHER_INVITE_CODE` | 先生として登録するときの招待コード |

4. 開発用サーバーを起動します。

```bash
npm run dev
```

5. ブラウザで <http://localhost:3000> を開きます。

## テスト

```bash
npm test
```

データベースを使わないテスト（計算や判定の部分）です。

```bash
npm run test:db
```

`supabase/migrations` の SQL とアクセス権限（RLS）を、パソコン内の PostgreSQL で確かめるテストです。
Supabase や Docker は使いません。次のものが必要です。

- PostgreSQL 16 が `/usr/lib/postgresql/16/bin` に入っていること
  （別の場所にある場合は、環境変数 `PG_BIN` でその場所を指定します）
- root ユーザーで実行する場合は、テストが `postgres` という OS ユーザーで `initdb` を実行します。
  このため `postgres` ユーザーがいる必要があります（PostgreSQL のパッケージを入れると通常作られます）。

そのほかの確認コマンドです。

```bash
npm run typecheck
```

```bash
npm run lint
```

```bash
npm run build
```
