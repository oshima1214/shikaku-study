-- プロフィールとクラス。RLS で閲覧を絞り、書き込みは RPC（security definer）経由のみ。

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text null check (role in ('student', 'teacher')),
  display_name text not null,
  account_name text not null,
  created_at timestamptz not null default now()
);

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  student_code text not null unique,
  teacher_code text not null unique,
  created_by uuid not null references public.profiles (id),
  closed_at timestamptz null,
  created_at timestamptz not null default now()
);

create table public.class_teachers (
  class_id uuid not null references public.classes (id) on delete cascade,
  teacher_id uuid not null references public.profiles (id) on delete cascade,
  primary key (class_id, teacher_id)
);

create table public.class_members (
  class_id uuid not null references public.classes (id) on delete cascade,
  student_id uuid not null unique references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now()
);
create index class_members_class_idx on public.class_members (class_id);
create index class_teachers_teacher_idx on public.class_teachers (teacher_id);

-- auth.users への insert で profile を作る
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_name text := coalesce(
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'name', ''),
    '名前なし');
begin
  insert into public.profiles (id, display_name, account_name) values (new.id, v_name, v_name);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---- RLS 用ヘルパー（security definer で再帰を避ける） ----

-- 呼んだ人が先生 or 生徒として属するクラス
create function public.my_class_ids() returns setof uuid
language sql stable security definer set search_path = public
as $$
  select class_id from public.class_teachers where teacher_id = auth.uid()
  union
  select class_id from public.class_members where student_id = auth.uid()
$$;

create function public.is_teacher_of_class(p_class uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.class_teachers
                 where class_id = p_class and teacher_id = auth.uid())
$$;

create function public.is_teacher_of_student(student uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.class_members m
    join public.class_teachers t on t.class_id = m.class_id
    where m.student_id = student and t.teacher_id = auth.uid())
$$;

-- 呼んだ人と同じクラスにいる人（先生・生徒）か
create function public.shares_class_with(other uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.class_members
                 where student_id = other and class_id in (select public.my_class_ids()))
      or exists (select 1 from public.class_teachers
                 where teacher_id = other and class_id in (select public.my_class_ids()))
$$;

-- ---- 権限と RLS ----
alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.class_teachers enable row level security;
alter table public.class_members enable row level security;

revoke all on public.profiles, public.classes, public.class_teachers, public.class_members
  from anon, authenticated;
grant select on public.class_teachers, public.class_members to authenticated;
-- 列単位の select（アプリは `select *` ではなく列を明示すること）:
--   profiles: id, role, display_name, created_at   （account_name は get_my_profile / get_class_students 経由）
--   classes : id, name, closed_at, created_by, created_at （コードは get_class_codes 経由。create_class の戻り値には含まれる）
grant select (id, role, display_name, created_at) on public.profiles to authenticated;
grant select (id, name, closed_at, created_by, created_at) on public.classes to authenticated;
-- 本人が変えられるのは表示名だけ（role の変更は service role のみ）
grant update (display_name) on public.profiles to authenticated;

create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_class_with(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy classes_select on public.classes for select to authenticated
  using (id in (select public.my_class_ids()));
create policy class_teachers_select on public.class_teachers for select to authenticated
  using (class_id in (select public.my_class_ids()));
create policy class_members_select on public.class_members for select to authenticated
  using (class_id in (select public.my_class_ids()));

-- ---- RPC ----

create function public.current_role_of_caller() returns text
language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid() $$;

create function public.gen_class_code() returns text
language plpgsql volatile set search_path = public
as $$
declare
  chars constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; -- 0/O/1/I/L を除く
  code text := '';
begin
  for i in 1..8 loop
    code := code || substr(chars, 1 + floor(random() * length(chars))::int, 1);
  end loop;
  return code;
end $$;

create function public.set_role_student() returns void
language plpgsql security definer set search_path = public
as $$
begin
  update public.profiles set role = 'student' where id = auth.uid() and role is null;
end $$;

create function public.create_class(p_name text) returns public.classes
language plpgsql security definer set search_path = public
as $$
declare
  v_class public.classes;
begin
  if auth.uid() is null or public.current_role_of_caller() is distinct from 'teacher' then
    raise exception '先生だけが実行できます';
  end if;
  loop
    begin
      insert into public.classes (name, student_code, teacher_code, created_by)
      values (p_name, public.gen_class_code(), public.gen_class_code(), auth.uid())
      returning * into v_class;
      exit;
    exception when unique_violation then
      null; -- コードが重複したらやり直す
    end;
  end loop;
  insert into public.class_teachers (class_id, teacher_id) values (v_class.id, auth.uid());
  return v_class;
end $$;

create function public.join_class(p_code text) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_class public.classes;
begin
  if auth.uid() is null or public.current_role_of_caller() is distinct from 'student' then
    raise exception '生徒だけが実行できます';
  end if;
  select * into v_class from public.classes where student_code = upper(trim(p_code));
  if not found then raise exception 'クラスコードが見つかりません'; end if;
  if v_class.closed_at is not null then raise exception 'このクラスは終了しています'; end if;
  if exists (select 1 from public.class_members where student_id = auth.uid()) then
    raise exception 'すでにクラスに入っています';
  end if;
  insert into public.class_members (class_id, student_id) values (v_class.id, auth.uid());
  return v_class.id;
end $$;

create function public.join_class_as_teacher(p_code text) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_class public.classes;
begin
  if auth.uid() is null or public.current_role_of_caller() is distinct from 'teacher' then
    raise exception '先生だけが実行できます';
  end if;
  select * into v_class from public.classes where teacher_code = upper(trim(p_code));
  if not found then raise exception 'クラスコードが見つかりません'; end if;
  if v_class.closed_at is not null then raise exception 'このクラスは終了しています'; end if;
  insert into public.class_teachers (class_id, teacher_id) values (v_class.id, auth.uid())
    on conflict do nothing;
  return v_class.id;
end $$;

create function public.leave_class() returns void
language plpgsql security definer set search_path = public
as $$
begin
  delete from public.class_members where student_id = auth.uid();
end $$;

create function public.remove_student(p_class uuid, p_student uuid) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_teacher_of_class(p_class) then raise exception '権限がありません'; end if;
  delete from public.class_members where class_id = p_class and student_id = p_student;
end $$;

create function public.close_class(p_class uuid) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_teacher_of_class(p_class) then raise exception '権限がありません'; end if;
  update public.classes set closed_at = now() where id = p_class and closed_at is null;
end $$;

create function public.get_class_codes(p_class uuid)
returns table (student_code text, teacher_code text)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_teacher_of_class(p_class) then raise exception '権限がありません'; end if;
  return query select c.student_code, c.teacher_code from public.classes c where c.id = p_class;
end $$;

create function public.get_my_profile()
returns table (id uuid, role text, display_name text, account_name text)
language sql stable security definer set search_path = public
as $$
  select p.id, p.role, p.display_name, p.account_name from public.profiles p where p.id = auth.uid()
$$;

create function public.get_class_students(p_class uuid)
returns table (id uuid, display_name text, account_name text)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_teacher_of_class(p_class) then raise exception '権限がありません'; end if;
  return query
    select p.id, p.display_name, p.account_name
    from public.class_members m join public.profiles p on p.id = m.student_id
    where m.class_id = p_class order by m.joined_at;
end $$;

-- 関数の実行権限: anon・public からは外し、authenticated にだけ付ける
do $$
declare f text;
begin
  foreach f in array array[
    'my_class_ids()', 'is_teacher_of_class(uuid)', 'is_teacher_of_student(uuid)',
    'shares_class_with(uuid)', 'current_role_of_caller()', 'set_role_student()',
    'create_class(text)', 'join_class(text)', 'join_class_as_teacher(text)',
    'leave_class()', 'remove_student(uuid, uuid)', 'close_class(uuid)',
    'get_class_codes(uuid)', 'get_my_profile()', 'get_class_students(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke all on function public.gen_class_code() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
