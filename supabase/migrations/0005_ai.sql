-- AI 相談。会話と発言は本人だけが見られる（先生にも見えない）。1日の回数は RPC だけで数える。

create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (length(title) between 1 and 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ai_conversations_student_idx on public.ai_conversations (student_id, updated_at desc);

create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations (id) on delete cascade,
  role text not null check (role in ('user', 'model')),
  content text not null check (length(content) between 1 and 8000),
  created_at timestamptz not null default now()
);
create index ai_messages_conversation_idx on public.ai_messages (conversation_id, created_at);

create table public.ai_usage (
  student_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  count int not null default 0,
  primary key (student_id, day)
);

-- 発言の時刻はサーバーの now()（クライアントの値は上書き）
create function public.ai_messages_set_created_at() returns trigger
language plpgsql set search_path = public
as $$
begin
  new.created_at := now();
  return new;
end $$;

create trigger ai_messages_set_created_at
  before insert on public.ai_messages
  for each row execute function public.ai_messages_set_created_at();

-- 日本時間の今日
create function public.ai_today() returns date
language sql stable set search_path = public
as $$ select (now() at time zone 'Asia/Tokyo')::date $$;

-- ---- 権限と RLS ----
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.ai_usage enable row level security;
revoke all on public.ai_conversations, public.ai_messages, public.ai_usage from anon, authenticated;
grant select, insert, delete on public.ai_conversations to authenticated;
grant update (title, updated_at) on public.ai_conversations to authenticated;
grant select, insert on public.ai_messages to authenticated;

create policy ai_conversations_select on public.ai_conversations for select to authenticated
  using (student_id = auth.uid());
create policy ai_conversations_insert on public.ai_conversations for insert to authenticated
  with check (student_id = auth.uid());
create policy ai_conversations_update on public.ai_conversations for update to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());
create policy ai_conversations_delete on public.ai_conversations for delete to authenticated
  using (student_id = auth.uid());

create policy ai_messages_select on public.ai_messages for select to authenticated
  using (exists (select 1 from public.ai_conversations c
                 where c.id = conversation_id and c.student_id = auth.uid()));
-- 生徒が入れられるのは自分の発言（role='user'、2000 字まで）だけ。AI の返事（'model'）はサーバーが service_role で入れる
create policy ai_messages_insert on public.ai_messages for insert to authenticated
  with check (role = 'user' and char_length(content) <= 2000 and exists (select 1 from public.ai_conversations c
                      where c.id = conversation_id and c.student_id = auth.uid()));

-- ai_usage は RLS 有効・権限なし。下の RPC（security definer）だけが触る

-- ---- RPC ----
-- 回数を 1 使い、残りを返す。上限に達していたら例外
create function public.consume_ai_quota(p_limit int) returns int
language plpgsql security definer set search_path = public
as $$
declare
  v_count int;
begin
  if auth.uid() is null then raise exception '権限がありません'; end if;
  if p_limit is null or p_limit < 1 or p_limit > 1000 then
    raise exception '上限の指定が正しくありません';
  end if;
  insert into public.ai_usage (student_id, day, count)
  values (auth.uid(), public.ai_today(), 0)
  on conflict (student_id, day) do nothing;
  update public.ai_usage set count = count + 1
  where student_id = auth.uid() and day = public.ai_today() and count < p_limit
  returning count into v_count;
  if not found then
    raise exception '今日はここまで。また明日';
  end if;
  return p_limit - v_count;
end $$;

-- 失敗したときに 1 戻す（0 未満にはしない）。service_role 専用
-- （生徒が自分で呼べると、使った回数を戻して上限をすり抜けられるため）
create function public.refund_ai_quota(p_student uuid) returns void
language plpgsql security definer set search_path = public
as $$
begin
  update public.ai_usage set count = count - 1
  where student_id = p_student and day = public.ai_today() and count > 0;
end $$;

-- 今日の残り（見るだけ）
create function public.ai_quota_remaining(p_limit int) returns int
language plpgsql stable security definer set search_path = public
as $$
declare
  v_count int;
begin
  if auth.uid() is null then raise exception '権限がありません'; end if;
  if p_limit is null or p_limit < 1 or p_limit > 1000 then
    raise exception '上限の指定が正しくありません';
  end if;
  select count into v_count from public.ai_usage
  where student_id = auth.uid() and day = public.ai_today();
  return greatest(p_limit - coalesce(v_count, 0), 0);
end $$;

revoke all on function public.consume_ai_quota(int) from public, anon;
revoke all on function public.refund_ai_quota(uuid) from public, anon, authenticated;
revoke all on function public.ai_quota_remaining(int) from public, anon;
grant execute on function public.consume_ai_quota(int) to authenticated;
grant execute on function public.refund_ai_quota(uuid) to service_role;
grant execute on function public.ai_quota_remaining(int) to authenticated;
