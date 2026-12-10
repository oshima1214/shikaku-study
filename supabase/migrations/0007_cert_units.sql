-- 資格ごとの単元（出題範囲）と、その進み具合。本人は全操作、担当の先生は閲覧のみ。
-- status: 0 未着手 / 1 読んだ / 2 問題を解いた / 3 復習済み

create table public.cert_units (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  certification_id uuid not null references public.certifications (id) on delete cascade,
  section text null check (section is null or length(section) <= 50),
  title text not null check (length(trim(title)) between 1 and 100),
  status smallint not null default 0 check (status between 0 and 3),
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index cert_units_certification_position_idx on public.cert_units (certification_id, position);
create index cert_units_student_idx on public.cert_units (student_id);

alter table public.cert_units enable row level security;
revoke all on public.cert_units from anon, authenticated;
grant select, insert, update, delete on public.cert_units to authenticated;

create policy cert_units_select on public.cert_units for select to authenticated
  using (student_id = auth.uid() or public.is_teacher_of_student(student_id));
create policy cert_units_insert on public.cert_units for insert to authenticated
  with check (student_id = auth.uid() and exists (
    select 1 from public.certifications c
    where c.id = certification_id and c.student_id = auth.uid()));
create policy cert_units_update on public.cert_units for update to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid() and exists (
    select 1 from public.certifications c
    where c.id = certification_id and c.student_id = auth.uid()));
create policy cert_units_delete on public.cert_units for delete to authenticated
  using (student_id = auth.uid());

-- 1つの資格につき 200 まで。追加のときと、単元を別の資格へ移すときに数える。
-- 資格の行をロックしてから数えるので、同時の追加でも超えない。
-- 数えるのは本人の資格だけ。ほかの人の資格なら何もせずに通し、RLS の with check に断らせる
-- （件数を答えたり、ほかの人の行をロックしたりしないため）。
create function public.cert_units_check_limit() returns trigger
language plpgsql security definer set search_path = public
as $$
declare n int;
begin
  if tg_op = 'UPDATE' and new.certification_id = old.certification_id then
    return new;
  end if;
  perform 1 from public.certifications c
    where c.id = new.certification_id and c.student_id = auth.uid() for update;
  if not found then
    return new;
  end if;
  select count(*) into n from public.cert_units u where u.certification_id = new.certification_id;
  if n >= 200 then
    raise exception '単元は1つの資格に200までです';
  end if;
  return new;
end $$;
revoke all on function public.cert_units_check_limit() from public, anon, authenticated;
create trigger cert_units_limit before insert or update of certification_id on public.cert_units
  for each row execute function public.cert_units_check_limit();

create function public.cert_units_touch() returns trigger
language plpgsql set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end $$;
revoke all on function public.cert_units_touch() from public, anon, authenticated;
create trigger cert_units_touch before update on public.cert_units
  for each row execute function public.cert_units_touch();

-- 単元をまとめて入れる。p_units は [{"section": text|null, "title": text}]。入れた件数を返す。
-- p_only_if_empty なら、すでに単元がある資格には入れない（用意された一覧を二重に入れないため）。
-- security invoker なので RLS がそのまま効く（本人の資格にしか入らない）。
create function public.insert_cert_units(p_cert uuid, p_units jsonb, p_only_if_empty boolean)
returns int
language plpgsql security invoker set search_path = public
as $$
declare
  v_start int;
  v_n int;
begin
  if auth.uid() is null then raise exception '権限がありません'; end if;
  -- 本人の資格だけをロックする（ほかの人の資格は select できないので見つからない）
  perform 1 from public.certifications c
    where c.id = p_cert and c.student_id = auth.uid() for update;
  if not found then raise exception '権限がありません'; end if;
  if p_only_if_empty and exists (select 1 from public.cert_units u where u.certification_id = p_cert) then
    raise exception '単元はすでにあります';
  end if;
  select coalesce(max(u.position) + 1, 0) into v_start from public.cert_units u where u.certification_id = p_cert;
  insert into public.cert_units (certification_id, section, title, position)
    select p_cert, nullif(e.value ->> 'section', ''), e.value ->> 'title', v_start + (e.ord - 1)::int
    from jsonb_array_elements(p_units) with ordinality as e(value, ord);
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke all on function public.insert_cert_units(uuid, jsonb, boolean) from public, anon;
grant execute on function public.insert_cert_units(uuid, jsonb, boolean) to authenticated;
