# 準備の手順書

このアプリを使えるようにするために、依頼者（あなた）が自分で行う作業をまとめた手順書です。
上から順番に進めてください。

> 注意: この手順書は、実際の Supabase・Azure・Vercel のアカウントでの動作確認をまだ行っていません。
> 画面の名前や並びが、ここに書いてあるものと少し違う場合があります。そのときは近い項目を探してください。

## 用意するもの

- Supabase のアカウント（無料プランで始められます）
- Microsoft のアカウント（Azure にアプリを登録するために使います）
- Vercel のアカウント（アプリを公開するために使います）
- このリポジトリ（GitHub）
- ログインの確認に使う、学校の生徒用 Microsoft アカウント 1 つ

## 1. Supabase のプロジェクトを作る

1. [Supabase](https://supabase.com/) にログインし、「New project」を押します。
2. プロジェクト名、データベースのパスワード、リージョン（日本なら `Northeast Asia (Tokyo)`）を決めて作成します。
   データベースのパスワードは、あとで使うことがあるので安全な場所に控えておきます。
3. 作成が終わるまで数分待ちます。
4. プロジェクトの「Project Settings」→「General」にある **Project ID**（英数字の短い文字列）を控えます。
   この手順書では、これを `<project-ref>` と書きます。

### 1-1. データベースの設定（マイグレーション）を適用する

`supabase/migrations` フォルダに、データベースの表や権限を作る SQL ファイルが入っています。
次のどちらか一方の方法で、すべて適用してください。

#### 方法 A: コマンドで適用する

1. ターミナルでリポジトリのフォルダに移動します。
2. Supabase にログインします（ブラウザが開きます）。

```bash
npx supabase login
```

3. プロジェクトとつなぎます。`<project-ref>` は上で控えた Project ID です。

```bash
npx supabase link --project-ref <project-ref>
```

   途中で、手順 1 で決めたデータベースのパスワードを聞かれることがあります。

4. マイグレーションを適用します。

```bash
npx supabase db push
```

   こちらも、データベースのパスワードを聞かれることがあります。

#### 方法 B: SQL Editor に貼り付けて適用する

1. Supabase の左側のメニューから「SQL Editor」を開きます。
2. 「New query」を押します。
3. `supabase/migrations/0001_profiles_classes.sql` を開き、中身をすべてコピーして貼り付け、「Run」を押します。
4. 同じように、`supabase/migrations/0002_study_data.sql` を貼り付けて実行します。
5. 同じように、`supabase/migrations/0003_chat.sql` を貼り付けて実行します。
6. 同じように、`supabase/migrations/0004_weekly_goal.sql` を貼り付けて実行します。
7. 同じように、`supabase/migrations/0005_ai.sql` を貼り付けて実行します（AI 相談で使う表です）。
8. 同じように、`supabase/migrations/0006_notifications.sql` を貼り付けて実行します（通知で使う表です）。
9. 同じように、`supabase/migrations/0007_cert_units.sql` を貼り付けて実行します（出題範囲の単元で使う表です）。
10. 同じように、`supabase/migrations/0008_advance_cert_units.sql` を貼り付けて実行します（記録と一緒に単元を進める関数です）。
11. 同じように、`supabase/migrations/0009_teacher_delete.sql` を貼り付けて実行します（先生のアカウントを消せるようにします）。
12. 同じように、`supabase/migrations/0010_pet_settings.sql` を貼り付けて実行します（ホーム画面のペットの設定です）。
13. 同じように、`supabase/migrations/0011_ranking.sql` を貼り付けて実行します（みんなの記録のランキングです）。
14. 同じように、`supabase/migrations/0012_schedules.sql` を貼り付けて実行します（AI の勉強スケジュールです）。
15. 同じように、`supabase/migrations/0013_ranking_pets.sql` を貼り付けて実行します（みんなの記録の表彰台です）。
16. 同じように、`supabase/migrations/0014_schedule_counts_week.sql` を貼り付けて実行します（進捗の輪「今週の予定」の数え方です）。
17. 同じように、`supabase/migrations/0015_teacher_ranking.sql` を貼り付けて実行します（先生のみんなの記録です）。

ファイル名の番号の小さい順（0001 → 0015 の順）に実行してください。順番を間違えるとエラーになります。

#### チャットの設定を確かめる

`0003_chat.sql` を適用したら、次の 2 つを確かめます。

1. 左のメニューの「Storage」を開き、バケット `chat-files` ができていることを確かめます。
2. 左のメニューの「Database」→「Replication」（または「Publications」）を開き、`supabase_realtime` の中に `chat_messages` が入っていることを確かめます。
   入っていないと、新しいメッセージが画面に自動で出ません。

### 1-2. 環境変数に使う値を控える

次の値を Supabase の画面から控えます。

| 控える値 | 場所 | 使う環境変数 |
| --- | --- | --- |
| Project URL（`https://<project-ref>.supabase.co`） | 「Project Settings」→「API」 | `NEXT_PUBLIC_SUPABASE_URL` |
| anon（public）キー | 「Project Settings」→「API」 | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| service_role キー | 「Project Settings」→「API」 | `SUPABASE_SERVICE_ROLE_KEY` |

API キーの画面の名前が新しくなっている場合は、「publishable key」が anon キー、「secret key」が service_role キーにあたります。

`SUPABASE_SERVICE_ROLE_KEY` は、データベースの権限の制限をすべて外せる強いキーです。
人に見せたり、GitHub に載せたり、チャットに貼ったりしないでください。

## 2. Azure にアプリを登録する（Microsoft でログインできるようにする）

このアプリは「Microsoft でログイン」を使います。そのために Azure にアプリを登録します。

1. [Microsoft Entra 管理センター](https://entra.microsoft.com/)に、あなたの Microsoft アカウントでログインします。
   個人の Microsoft アカウントだけだと、管理センターに入れない、またはアプリを登録できないことがあります。
   その場合は、無料の Azure アカウント（ディレクトリ）を作ってから、もう一度ログインしてください。
2. 左のメニューから「アプリの登録（App registrations）」→「新規登録（New registration）」を選びます。
3. 次のように入力します。
   - 名前: 好きな名前（例: `資格学習`）
   - サポートされているアカウントの種類: **「任意の組織のディレクトリ内のアカウントと個人の Microsoft アカウント」**
     （英語表示では `Accounts in any organizational directory and personal Microsoft accounts`）
   - リダイレクト URI: 種類は「Web」を選び、次の URL を入れます。

```text
https://<project-ref>.supabase.co/auth/v1/callback
```

4. 「登録」を押します。
5. 登録後の画面に出る **アプリケーション（クライアント）ID** を控えます。
6. 左のメニューの「証明書とシークレット（Certificates & secrets）」→「新しいクライアント シークレット」を押します。
   説明と有効期限を決めて追加します。
7. 表示された **値（Value）** を、すぐに控えます。この値は、画面を離れると二度と見られません。
   （「シークレット ID」ではなく「値」のほうです。）

### 2-0. メールアドレスの「オプション クレーム」を追加する

ログインのとき、Microsoft から Supabase にメールアドレスが渡るようにするための設定です。
これを入れ忘れると、あとで「メールアドレスが取れない」エラーになりやすくなります。
Supabase の公式の手順でも、この設定をすすめています。

1. Entra 管理センターで、登録したアプリの画面を開きます。
2. 左のメニューの「トークン構成（Token configuration）」を開きます。
3. 「オプションの要求を追加（Add optional claim）」を押します。
4. トークンの種類は「ID」を選びます。
5. 一覧から `email` にチェックを入れて追加します。
6. 続けて、一覧に `xms_edov` があれば、これも追加します。
   これは「メールアドレスのドメインが確認済みか」を示す項目で、Supabase の公式の手順で追加がすすめられています。
7. 「Microsoft Graph の email アクセス許可を追加しますか」のような確認が出たら、チェックを入れて追加します。

画面の名前や、すすめられている項目は変わることがあります。
最新の内容は Supabase の公式の手順（<https://supabase.com/docs/guides/auth/social-login/auth-azure>）で確認してください。
この手順書の作成時には、公式のページを直接確認できていません。

クライアントシークレットには有効期限があります。期限が切れるとログインできなくなるので、期限の日付を控えておき、切れる前に新しく作り直して Supabase に入れ直してください。

### 2-1. Supabase に Azure の情報を入れる

1. Supabase の左側のメニューから「Authentication」→「Providers」（または「Sign In / Providers」）を開きます。
2. 「Azure」を開いて有効にします。
3. 次の 3 つを入力して保存します。
   - Client ID: 上で控えたアプリケーション（クライアント）ID
   - Secret: 上で控えたクライアントシークレットの**値（Value）**（「シークレット ID」ではありません）
   - Azure Tenant URL: 次の URL

```text
https://login.microsoftonline.com/common
```

### 2-2. サイトの URL を登録する

1. Supabase の「Authentication」→「URL Configuration」を開きます。
2. 「Site URL」に、公開後のアプリの URL（手順 3 で決まる Vercel の URL）を入れます。
   まだ決まっていなければ、あとでここに戻って入れてください。
3. 「Redirect URLs」に次の 2 つを追加します。
   - 公開後のアプリの URL（例: `https://<あなたのアプリ>.vercel.app/**`）
   - 自分のパソコンで試す用の `http://localhost:3000/**`

アプリは、ログイン後に `/auth/callback` という場所に戻ってくる作りになっています。
Redirect URLs に登録がないと、ログインのあとにエラーになります。

## 3. Vercel で公開する

1. [Vercel](https://vercel.com/) にログインし、「Add New」→「Project」を選びます。
2. このリポジトリ（GitHub）を選んで取り込みます。
3. 「Environment Variables」に、次の 4 つを入れます。

| 名前 | 入れる値 |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | 手順 1-2 の Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 手順 1-2 の anon キー |
| `SUPABASE_SERVICE_ROLE_KEY` | 手順 1-2 の service_role キー |
| `TEACHER_INVITE_CODE` | 手順 5 で決める先生用の招待コード |

4. 「Deploy」を押します。
5. 完了すると、アプリの URL（`https://〜.vercel.app`）が表示されます。
6. 手順 2-2 に戻り、この URL を Supabase の「Site URL」と「Redirect URLs」に入れます。

環境変数を追加・変更したあとは、Vercel で再デプロイしないと反映されません。

## 4. ログインの確認

公開したら、必ず**学校の生徒用アカウント**でログインできるか確かめます。
学校によっては、外部のアプリの利用を制限していて、ログインできないことがあります。

1. ブラウザ（できればシークレットウィンドウ）でアプリの `/login` を開きます。
   （例: `https://〜.vercel.app/login`）
2. 「Microsoft でログイン」を押します。
3. 学校の生徒用アカウント（`〜@学校のドメイン` のようなメールアドレス）でログインします。
4. 次のどれになるかを確認します。

### うまくいった場合

アプリに戻ってきて、役割（生徒・先生）を選ぶ画面などに進みます。これで確認は完了です。

### 「管理者の承認が必要」と出た場合

画面に「承認が必要」「管理者の承認が必要」（英語では `Need admin approval` など）と出たら、
学校側の設定で、生徒が自分でアプリを許可できないようになっています。
**学校の IT 担当の方に、一度だけアプリの承認（管理者の同意）をお願いしてください。**
承認されれば、そのあとは生徒が普通にログインできます。

IT 担当の方に送る文章の例です。必要に応じて書き換えてください。

```text
件名: 学習アプリへの Microsoft アカウントでのサインイン許可のお願い

お世話になっております。
資格の勉強の記録を付けるための学習アプリを作っており、
学校の Microsoft アカウントでサインインできるようにしたいと考えています。

生徒のアカウントで試したところ、「管理者の承認が必要」と表示されました。
お手数ですが、このアプリへの管理者の同意を一度だけお願いできないでしょうか。

・アプリの名前: （Azure に登録したアプリの名前）
・アプリケーション（クライアント）ID: （手順 2 で控えた ID）
・アプリが求める権限: サインインと、メールアドレス・基本プロフィールの読み取りのみ
  （メール、プロフィール、OpenID によるサインイン）
・学校のメールや予定表、ファイルなどには、アクセスしません。
・目的: 生徒の勉強の記録と、先生の進捗確認のため

同意は管理者の方に一度していただければ、以降は生徒が自分でログインできます。
よろしくお願いいたします。
```

承認の方法は学校の設定によって違います。IT 担当の方が分かるように、アプリの名前とクライアント ID を必ず伝えてください。

### 「メールアドレスが取れない」エラーが出た場合

ログインの途中や、戻ってきたあとに、メールアドレスを取得できなかったというエラー
（例: `Error getting user email from external provider`）が出ることがあります。
原因として、次の 2 つが考えられます。

1. 手順 2-0 の `email` オプション クレームを追加していない（自分で直せます）
2. 学校のアカウントが、メールアドレスをアプリに渡さない設定になっている（学校側の設定です）

**学校の IT 担当の方に連絡する前に、まず手順 2-0 で `email` を追加したか確認してください。**
追加していなければ、追加してからもう一度ログインを試します。
追加したあとも同じエラーが出る場合は、そのアカウントでは使えない可能性があります。
次のことを記録しておいてください。

- どの学校（ドメイン）のアカウントか
- 出たエラーの文章（画面の写真があると確実です）
- 試した日付

IT 担当の方に、メールアドレスがアプリに渡されるように設定できないか相談することもできます。
難しい場合は、そのアカウントの生徒には使ってもらえないものとして扱ってください。

## 5. 先生の招待コードを決める

先生として登録するときだけ、招待コードの入力が必要です。
コードは環境変数 `TEACHER_INVITE_CODE` に入れた文字列で、先生以外には知られてはいけません。

1. 推測されにくい、長いランダムな文字列を作ります。20 文字以上をおすすめします。
   次のコマンドで作れます。

```bash
openssl rand -base64 24
```

2. 出てきた文字列を、Vercel の `TEACHER_INVITE_CODE` に入れます（手順 3）。
   自分のパソコンで試すときは、`.env.local` にも同じ値を入れます。
3. 先生になる人にだけ、直接（口頭、または個別のメッセージ）で伝えます。
   生徒が見られる場所（クラスのチャットや掲示など）には書かないでください。
4. コードが漏れた可能性があるときは、新しい文字列を作って `TEACHER_INVITE_CODE` を差し替え、
   Vercel で再デプロイしてください。古いコードは使えなくなります。
   すでに先生として登録された人には影響しません。

## 6. AI 相談の設定（Google AI Studio）

生徒の「チャット」にある「AI に相談」は、Google の Gemini という AI を使います。
使うには API キーが必要です。

1. [Google AI Studio](https://aistudio.google.com/) に Google アカウントでログインします。
2. 「Get API key」（API キーを取得）から、新しい API キーを作ります。
3. 作ったキーを、Vercel の環境変数 `GEMINI_API_KEY` に入れます（手順 3 と同じ画面です）。
   「Sensitive」（鍵マーク）をオンにしてください。
   `NEXT_PUBLIC_` は付けないでください。付けると、キーが生徒の画面に出てしまいます。
4. 必要なら、次の環境変数も入れます。入れなくても動きます。

| 名前 | 内容 | 入れないとき |
| --- | --- | --- |
| `GEMINI_MODEL` | 使うモデルの名前 | `gemini-3.5-flash-lite` |
| `AI_DAILY_LIMIT` | 1 人が 1 日に聞ける回数（1〜1000） | 20 回（日本時間の 0 時に戻ります） |

5. Vercel で再デプロイします。
6. 手順 1-1 の `0005_ai.sql` をまだ流していなければ、先に流してください。

キーは人に見せたり、GitHub やチャットに貼ったりしないでください。

**無料枠についての注意:** Google AI Studio の無料枠では、送った内容が Google のサービス改善に使われることがあります。
画面にも「名前や個人のことは書かないでね」と出していますが、生徒にも伝えてください。
また、無料枠には回数の上限があり、混み合うと「いまは AI が混み合っています」と出ることがあります。
条件は変わることがあるので、最新の情報は Google の説明で確認してください。

## 7. Supabase 無料プランの一時停止について

Supabase の無料プランでは、一定期間（目安は 1 週間ほど）アプリの利用がないと、
プロジェクトが自動的に**一時停止**されることがあります。
停止中は、ログインもデータの表示もできません。
条件は変わることがあるので、最新の情報は Supabase の料金・プランの説明で確認してください。

### 一時停止から再開する方法

1. [Supabase](https://supabase.com/dashboard) にログインします。
2. 停止しているプロジェクトを開きます。
3. 画面に出ている「Restore project」（プロジェクトを復元）を押します。
4. 数分待つと、再び使えるようになります。

一時停止されても、一定の期間内であれば、データは消えずに復元できます。
ただし、停止から長い間そのままにすると復元できなくなる場合があります。
しばらく使わない予定のときは、事前にデータの控えを取るか、プロジェクトの状態を時々確認してください。

停止を避けたいときは、有料プランにするか、定期的にアプリを開いて使ってください。

## 8. 通知の準備

生徒のスマートフォンに、決まった時刻の通知（毎日の通知、勉強できていないときの通知）を届けるための準備です。
通知は、アプリを開いていなくても届きます。
iPhone では、アプリを「ホーム画面に追加」したときだけ通知が届きます。

> この手順は、実際の Supabase では動作を確かめていません。
> 最初に自分の端末で、手順 8-7 のテストをしてから生徒に案内してください。

### 8-1. 通知用の鍵（VAPID）を作る

1. パソコンのターミナルで、次を実行します。

```
npx web-push generate-vapid-keys
```

2. 「Public Key」と「Private Key」の 2 つが表示されます。どちらも手元に控えておいてください。

Private Key（秘密の鍵）は、人に見せたり、GitHub やチャットに貼ったりしないでください。

### 8-2. Vercel の環境変数を入れる

Vercel の Settings の「Environment Variables」（手順 3 と同じ画面）に、次の 3 つを入れます。

| 名前 | 入れる値 | 注意 |
| --- | --- | --- |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Public Key | 公開してよい値です |
| `VAPID_PRIVATE_KEY` | Private Key | 「Sensitive」（鍵マーク）をオンにします。`NEXT_PUBLIC_` は付けません |
| `VAPID_SUBJECT` | 連絡先。`mailto:` のあとに自分のメールアドレス（例: `mailto:you@example.com`） | |

入れたら、Vercel で再デプロイします。

### 8-3. データベースを準備する

1-1 の方法 A を使った人は済んでいます。まだなら 0006 を流してください。

1. Supabase の「SQL Editor」を開きます。
2. このリポジトリの `supabase/migrations/0006_notifications.sql` の中身を貼って、実行します。
3. 「Success」と出れば完了です。

### 8-4. 通知を送る関数（Edge Function）を作る

通知を送る処理は、Supabase の Edge Function `send-notifications` として動かします。

**Supabase CLI を使う方法**

1. パソコンに [Supabase CLI](https://supabase.com/docs/guides/cli) を入れ、`supabase login` でログインします。
2. このリポジトリのフォルダーで、プロジェクトとつなぎます。`<project-ref>` は Supabase の URL にある英数字です。

```
supabase link --project-ref <project-ref>
```

3. 関数を公開します。

```
supabase functions deploy send-notifications --no-verify-jwt
```

`--no-verify-jwt` を付けるのは、この関数がログインではなく、次の手順で決める合言葉（`CRON_SECRET`）で守られているためです。

**管理画面に貼る方法**

関数は `index.ts`（本体）と `payload.ts`（通知の中身を作る部分）の2つのファイルでできています。管理画面では、1つの関数の中にこの2つのファイルを作ります。

1. Supabase のプロジェクトを開き、左のメニューから「Edge Functions」を開きます。
2. 「Deploy a new function」（または「Create a new function」）を押し、「Via Editor」（エディタで作る）を選びます。
3. 関数の名前の欄に `send-notifications` と入れます（ハイフンも含めて、このとおりに入れてください）。
4. エディタに最初から入っている `index.ts` の中身を全部消し、GitHub の次のファイルの中身を貼り付けます。
   - `supabase/functions/send-notifications/index.ts`
   - GitHub でファイルを開き、右上の「Raw」またはコピーのボタンで中身をコピーできます。
5. エディタのファイル一覧の「＋」（または「Add file」）で新しいファイルを作り、名前を `payload.ts` にします。そこに次のファイルの中身を貼り付けます。
   - `supabase/functions/send-notifications/payload.ts`
   - ファイル名は `index.ts` と同じ階層に、`payload.ts` のとおりに付けてください（`index.ts` の中の `./payload.ts` がこのファイルを読み込みます）。
6. 「Deploy function」（または「Deploy」）を押します。
7. 置き終わったら、関数の「Details」（または「Settings」）を開き、「Verify JWT」（または「Enforce JWT verification」）を**オフ**にして保存します。
   - この関数はログインではなく `CRON_SECRET` の合言葉で守っているため、JWT の検証はいりません。オンのままだと、定期実行からの呼び出しが断られます。
8. 関数の画面に出ている URL（`https://<project-ref>.supabase.co/functions/v1/send-notifications` の形）を控えておきます。8-6 で使います。

※ 画面の文言は変わることがあります。似た名前のボタンを選んでください。エディタで「ファイルを足す」ボタンが見つからないときは、上の CLI の方法を使ってください。

### 8-5. 関数の秘密の値を入れる

1. 合言葉 `CRON_SECRET` を作ります。ターミナルで次を実行すると、ランダムな文字列が出ます。

```
openssl rand -base64 32
```

2. 次の 4 つを、関数の秘密の値として入れます。CLI なら次のように実行します。

```
supabase secrets set VAPID_PUBLIC_KEY=<Public Key> VAPID_PRIVATE_KEY=<Private Key> VAPID_SUBJECT=mailto:you@example.com CRON_SECRET=<手順 1 の文字列>
```

管理画面なら、「Edge Functions」の「Secrets」に同じ名前で入れます。
`SUPABASE_URL` と `SUPABASE_SERVICE_ROLE_KEY` は Supabase が自動で入れるので、入れる必要はありません。

3. 値は、人に見せたり、GitHub やチャットに貼ったりしないでください。

### 8-6. 5 分おきに動かす設定をする

1. `docs/notifications-setup.sql` を開き、`<FUNCTION_URL>`（`https://<project-ref>.supabase.co/functions/v1/send-notifications`）と `<CRON_SECRET>`（手順 8-5 の文字列）を自分の値に書き換えます。
2. Supabase の「SQL Editor」に貼って実行します。
3. 書き換えた SQL は、保存したり共有したりせず、実行したら閉じてください。
4. 止めたいときは、SQL Editor で `select cron.unschedule('send-notifications');` を実行します。

### 8-7. iPhone で確かめる

1. iPhone の Safari でアプリを開きます。
2. 共有ボタン →「ホーム画面に追加」で、ホーム画面にアプリを置きます。
3. ホーム画面のアイコンからアプリを開き、ログインします（生徒のアカウントです）。
4. 「設定」を開き、通知の「通知をオンにする」を押して、出てくる確認で「許可」を選びます。
5. 「この端末に通知が届きます」と出たら、「テスト通知を送る」を押します。通知が届けば成功です。
6. 毎日の通知は、設定した時刻のあとの 5 分おきの実行で届きます。時刻を数分あとにして、待って確かめてください。

届かないときは、次を確認してください。

- 「通知が許可されていません」と出る: iPhone の「設定」→「通知」→ このアプリで、通知を許可してください。
- テスト通知で鍵のエラーが出る: 手順 8-1 と 8-2 の値と、再デプロイを確認してください。
- 時刻になっても届かない: 手順 8-4〜8-6 を確認してください。Supabase の「Edge Functions」のログで、`send-notifications` が呼ばれているか見られます。

## 退会の確認

ファイルを送ったことのあるテスト用の生徒アカウントで、設定画面から退会（アカウント削除）できるか試してください。
エラーにならず、ログイン画面に戻れば問題ありません。

## 困ったとき

- ログイン後に `/login` に戻される: 手順 2-2 の Redirect URLs と、Site URL を確認してください。
- 「redirect_uri が一致しない」というエラー: 手順 2 のリダイレクト URI が `https://<project-ref>.supabase.co/auth/v1/callback` と完全に同じか確認してください。
- 先生の登録で招待コードが通らない: `TEACHER_INVITE_CODE` を変更したあとに、再デプロイしたかを確認してください。
