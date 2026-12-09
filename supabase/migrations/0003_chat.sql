-- クラスのチャット。書き込みは RLS で直接 insert/delete、既読と運用は RPC。

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  sender_id uuid null default auth.uid() references public.profiles (id) on delete set null,
  sender_name text not null,
  sender_is_teacher boolean not null,
  body text null check (length(body) between 1 and 2000),
  attachment_path text null,
  attachment_name text null,
  attachment_size int null,
  attachment_type text null,
  attachment_deleted_at timestamptz null,
  created_at timestamptz not null default now(),
  check (body is not null or attachment_path is not null),
  check ((attachment_path is null) = (attachment_name is null)
     and (attachment_path is null) = (attachment_size is null)
     and (attachment_path is null) = (attachment_type is null))
);
create index chat_messages_class_idx on public.chat_messages (class_id, created_at desc);

create table public.chat_reads (
  user_id uuid not null references public.profiles (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  last_read_at timestamptz not null,
  primary key (user_id, class_id)
);

-- 送信者の名前と先生かどうかは、書いた時点の profiles から入れる（クライアントの値は上書き）
create function public.chat_messages_fill_sender() returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  p public.profiles;
begin
  select * into p from public.profiles where id = new.sender_id;
  if not found then raise exception '権限がありません'; end if;
  new.sender_name := p.display_name;
  new.sender_is_teacher := (p.role = 'teacher');
  new.created_at := now();
  new.attachment_deleted_at := null;
  return new;
end $$;

create trigger chat_messages_fill_sender
  before insert on public.chat_messages
  for each row execute function public.chat_messages_fill_sender();

-- 終了していないクラスか
create function public.chat_class_open(p_class uuid) returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.classes where id = p_class and closed_at is null) $$;

-- ---- 権限と RLS ----
alter table public.chat_messages enable row level security;
alter table public.chat_reads enable row level security;
revoke all on public.chat_messages, public.chat_reads from anon, authenticated;
grant select, insert, delete on public.chat_messages to authenticated;
grant select on public.chat_reads to authenticated;

create policy chat_messages_select on public.chat_messages for select to authenticated
  using (class_id in (select public.my_class_ids()));
create policy chat_messages_insert on public.chat_messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and class_id in (select public.my_class_ids())
    and public.chat_class_open(class_id)
    and (attachment_path is null or attachment_path like class_id::text || '/%'));
create policy chat_messages_delete on public.chat_messages for delete to authenticated
  using (sender_id = auth.uid());

create policy chat_reads_select on public.chat_reads for select to authenticated
  using (user_id = auth.uid());

-- ---- RPC ----
create function public.mark_chat_read(p_class uuid) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null or p_class not in (select public.my_class_ids()) then
    raise exception '権限がありません';
  end if;
  insert into public.chat_reads (user_id, class_id, last_read_at)
  values (auth.uid(), p_class, now())
  on conflict (user_id, class_id) do update set last_read_at = excluded.last_read_at;
end $$;

create function public.chat_unread_count() returns int
language sql stable security definer set search_path = public
as $$
  select count(*)::int
  from public.chat_messages m
  left join public.chat_reads r on r.user_id = auth.uid() and r.class_id = m.class_id
  where m.class_id in (select public.my_class_ids())
    and m.sender_id is distinct from auth.uid()
    and (r.last_read_at is null or m.created_at > r.last_read_at)
$$;

-- service_role 専用（添付ファイルの掃除用）
create function public.chat_storage_files()
returns table (path text, size bigint, created_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select o.name, coalesce((o.metadata ->> 'size')::bigint, 0), o.created_at
  from storage.objects o
  where o.bucket_id = 'chat-files'
  order by o.created_at, o.name
$$;

create function public.mark_attachments_deleted(p_paths text[]) returns void
language sql security definer set search_path = public
as $$
  update public.chat_messages set attachment_deleted_at = now()
  where attachment_path = any (p_paths)
$$;

-- service_role 専用（退会前に、そのユーザーが送ったファイルの持ち主を外す）
-- storage.objects.owner は auth.users を参照していて、持ち主がいるとユーザーを消せない
create function public.release_storage_ownership(p_user uuid) returns void
language plpgsql security definer set search_path = public
as $$
begin
  update storage.objects set owner = null where bucket_id = 'chat-files' and owner = p_user;
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'storage' and table_name = 'objects' and column_name = 'owner_id'
  ) then
    execute 'update storage.objects set owner_id = null where bucket_id = $1 and owner_id = $2::text'
      using 'chat-files', p_user;
  end if;
end $$;

do $$
declare f text;
begin
  foreach f in array array['mark_chat_read(uuid)', 'chat_unread_count()', 'chat_class_open(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array['chat_storage_files()', 'mark_attachments_deleted(text[])', 'release_storage_ownership(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
revoke all on function public.chat_messages_fill_sender() from public, anon, authenticated;

-- ---- Storage ----
insert into storage.buckets (id, name, public, file_size_limit)
values ('chat-files', 'chat-files', false, 10485760)
on conflict do nothing;

create policy chat_files_select on storage.objects for select to authenticated
  using (bucket_id = 'chat-files'
    and (storage.foldername(name))[1] in (select id::text from public.my_class_ids() as id));
create policy chat_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-files'
    and owner = auth.uid()
    and (storage.foldername(name))[1] in (select id::text from public.my_class_ids() as id)
    and (storage.foldername(name))[1] in (select c.id::text from public.classes c where c.closed_at is null));
create policy chat_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'chat-files' and owner = auth.uid());

-- ---- Realtime ----
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end $$;
