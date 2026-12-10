-- 先生のアカウントを消せるようにする。
-- classes.created_by は表示に読むだけ（権限には使わない）なので、作った先生が消えたら null にする。
alter table public.classes alter column created_by drop not null;
alter table public.classes drop constraint classes_created_by_fkey;
alter table public.classes add constraint classes_created_by_fkey
  foreign key (created_by) references public.profiles (id) on delete set null;

-- 呼んだ先生が1人だけで担当している、まだ終了していないクラス（アカウントを消す前に確かめる）。
-- 生徒が呼ぶと空になる。
create function public.sole_open_classes()
returns table (id uuid, name text)
language sql stable security definer set search_path = public
as $$
  select c.id, c.name
  from public.classes c
  join public.class_teachers t on t.class_id = c.id and t.teacher_id = auth.uid()
  where c.closed_at is null
    and not exists (
      select 1 from public.class_teachers o
      where o.class_id = c.id and o.teacher_id <> auth.uid())
  order by c.created_at
$$;
revoke all on function public.sole_open_classes() from public, anon;
grant execute on function public.sole_open_classes() to authenticated;
