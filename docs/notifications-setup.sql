-- 通知を数分おきに送るための設定（ひな形）
-- Supabase の SQL Editor に貼って流します。<...> の部分は自分の値に書き換えてください。
-- 値（特に CRON_SECRET）は、人に見せたり GitHub やチャットに貼ったりしないでください。

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Edge Function の URL と CRON_SECRET を Vault に保存する
-- <FUNCTION_URL> の例: https://<project-ref>.supabase.co/functions/v1/send-notifications
-- <CRON_SECRET> は Edge Function の秘密の値 CRON_SECRET と同じものにする
select vault.create_secret('<FUNCTION_URL>', 'notify_url');
select vault.create_secret('<CRON_SECRET>', 'notify_secret');

-- 5 分おきに Edge Function を呼ぶ
select cron.schedule(
  'send-notifications',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'notify_url'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'notify_secret')
    ),
    body := '{}'::jsonb,
    -- 生徒が多いと送り終わるまで時間がかかるので、待つ時間を 60 秒にする（決めないと数秒で切れる）
    timeout_milliseconds := 60000
  )
  $$
);

-- 止めるとき:
--   select cron.unschedule('send-notifications');
-- Vault の値を入れ直すとき（同じ名前では作れないので、先に消す）:
--   delete from vault.secrets where name in ('notify_url', 'notify_secret');
