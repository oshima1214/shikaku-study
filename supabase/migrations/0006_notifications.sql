-- 通知（Web Push）。設定と購読は本人だけが見られる・変えられる（先生にも見えない）。
-- 送る相手の判定と「今日送った」の記録は service_role 専用の RPC だけで行う。

create table public.notification_settings (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  daily_enabled boolean not null default true,
  daily_time time not null default '20:00',
  daily_message text not null default '今日の勉強を記録しよう'
    check (char_length(daily_message) between 1 and 60),
  idle_enabled boolean not null default true,
  idle_days int not null default 2 check (idle_days between 1 and 14),
  idle_message text not null default '2日記録がないよ。5分だけでもやってみよう'
    check (char_length(idle_message) between 1 and 60),
  last_sent_on date null,
  updated_at timestamptz not null default now()
);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) <= 1000 and endpoint like 'https://%'),
  p256dh text not null check (char_length(p256dh) between 1 and 200),
  auth text not null check (char_length(auth) between 1 and 200),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- updated_at はサーバーの now()
create function public.notification_settings_touch() returns trigger
language plpgsql set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger notification_settings_touch
  before update on public.notification_settings
  for each row execute function public.notification_settings_touch();

-- ---- 権限と RLS ----
alter table public.notification_settings enable row level security;
alter table public.push_subscriptions enable row level security;
revoke all on public.notification_settings, public.push_subscriptions from anon, authenticated;

grant select on public.notification_settings to authenticated;
-- last_sent_on は本人が書けない（列の権限で外す）
grant insert (user_id, daily_enabled, daily_time, daily_message, idle_enabled, idle_days, idle_message)
  on public.notification_settings to authenticated;
grant update (daily_enabled, daily_time, daily_message, idle_enabled, idle_days, idle_message)
  on public.notification_settings to authenticated;
grant select, insert, delete on public.push_subscriptions to authenticated;

create policy notification_settings_select on public.notification_settings for select to authenticated
  using (user_id = auth.uid());
create policy notification_settings_insert on public.notification_settings for insert to authenticated
  with check (user_id = auth.uid());
create policy notification_settings_update on public.notification_settings for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy push_subscriptions_select on public.push_subscriptions for select to authenticated
  using (user_id = auth.uid());
create policy push_subscriptions_insert on public.push_subscriptions for insert to authenticated
  with check (user_id = auth.uid());
create policy push_subscriptions_delete on public.push_subscriptions for delete to authenticated
  using (user_id = auth.uid());

-- ---- RPC ----
-- 同じ endpoint を別の人が登録したら、その人の行に置き換える（同じ端末でアカウントを替えた場合）
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception '権限がありません'; end if;
  if p_endpoint is null or p_endpoint not like 'https://%' or char_length(p_endpoint) > 1000 then
    raise exception '通知の宛先が正しくありません';
  end if;
  if p_p256dh is null or char_length(p_p256dh) not between 1 and 200
     or p_auth is null or char_length(p_auth) not between 1 and 200 then
    raise exception '通知の鍵が正しくありません';
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

-- 今送る相手。生徒だけ・購読が1つ以上・今日まだ送っていない・設定時刻になっている。
-- 1日1通まで: 勉強できていない条件に当たり idle がオンなら idle、そうでなく daily がオンなら daily。
create function public.due_notifications(p_now timestamptz)
returns table (user_id uuid, kind text, body text)
language sql stable security definer set search_path = public
as $$
  with jst as (
    select (p_now at time zone 'Asia/Tokyo')::date as today,
           (p_now at time zone 'Asia/Tokyo')::time as t
  ),
  base as (
    select p.id as uid,
           coalesce(s.daily_enabled, true) as daily_enabled,
           coalesce(s.daily_message, '今日の勉強を記録しよう') as daily_message,
           coalesce(s.idle_enabled, true) as idle_enabled,
           coalesce(s.idle_days, 2) as idle_days,
           coalesce(s.idle_message, '2日記録がないよ。5分だけでもやってみよう') as idle_message
    from public.profiles p
    cross join jst
    left join public.notification_settings s on s.user_id = p.id
    where p.role = 'student'
      and exists (select 1 from public.push_subscriptions ps where ps.user_id = p.id)
      and s.last_sent_on is distinct from jst.today
      and coalesce(s.daily_time, '20:00'::time) <= jst.t
  ),
  calc as (
    select b.*,
           (select max(l.studied_on) from public.study_logs l where l.student_id = b.uid) as last_study,
           (select pi.title
              from public.plan_items pi
              join public.certifications c on c.id = pi.certification_id
             where pi.student_id = b.uid and pi.done_at is null
               and pi.due_on < (select today from jst) and c.ended_at is null
             order by pi.due_on, pi.created_at limit 1) as overdue_title
    from base b
  )
  select c.uid, x.kind, x.body
  from calc c
  cross join jst
  cross join lateral (
    select case
             when (c.last_study is null or (jst.today - c.last_study) >= c.idle_days or c.overdue_title is not null)
                  and c.idle_enabled then 'idle'
             when c.daily_enabled then 'daily'
           end as kind,
           case
             when (c.last_study is null or (jst.today - c.last_study) >= c.idle_days or c.overdue_title is not null)
                  and c.idle_enabled
               then coalesce('期限を過ぎた予定があるよ: ' || c.overdue_title, c.idle_message)
             when c.daily_enabled then c.daily_message
           end as body
  ) x
  where x.kind is not null
$$;

-- 送る前に呼ぶ。今日まだなら今日にして true、すでに今日なら false（1回の update なので同時に呼んでも1回だけ true）
create function public.mark_notified(p_user uuid, p_now timestamptz) returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  v_today date := (p_now at time zone 'Asia/Tokyo')::date;
begin
  insert into public.notification_settings (user_id) values (p_user) on conflict (user_id) do nothing;
  update public.notification_settings set last_sent_on = v_today
  where user_id = p_user and last_sent_on is distinct from v_today;
  return found;
end $$;

create function public.subscriptions_for(p_user uuid)
returns table (id uuid, endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = public
as $$
  select ps.id, ps.endpoint, ps.p256dh, ps.auth from public.push_subscriptions ps where ps.user_id = p_user
$$;

create function public.delete_subscription(p_id uuid) returns void
language sql security definer set search_path = public
as $$ delete from public.push_subscriptions where id = p_id $$;

revoke all on function public.save_push_subscription(text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;
revoke all on function public.due_notifications(timestamptz) from public, anon, authenticated;
revoke all on function public.mark_notified(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.subscriptions_for(uuid) from public, anon, authenticated;
revoke all on function public.delete_subscription(uuid) from public, anon, authenticated;
grant execute on function public.due_notifications(timestamptz) to service_role;
grant execute on function public.mark_notified(uuid, timestamptz) to service_role;
grant execute on function public.subscriptions_for(uuid) to service_role;
grant execute on function public.delete_subscription(uuid) to service_role;
