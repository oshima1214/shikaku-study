-- 週の目標時間（分）。生徒が設定で選ぶ。はじめは 5時間（300分）。
alter table public.profiles
  add column weekly_goal_minutes int not null default 300
  check (weekly_goal_minutes between 30 and 3000);

-- 目標は本人と担当の先生だけが見られる。profiles の select は同じクラスの人にも
-- 開いているので、列の select は付けない。本人は get_my_profile、先生は get_student_goal で読む。
-- 書き換えは本人だけ（profiles_update ポリシー: id = auth.uid()）。
grant update (weekly_goal_minutes) on public.profiles to authenticated;

-- 戻り値の列が増えるので、関数を作り直す
drop function public.get_my_profile();
create function public.get_my_profile()
returns table (id uuid, role text, display_name text, account_name text, weekly_goal_minutes int)
language sql stable security definer set search_path = public
as $$
  select p.id, p.role, p.display_name, p.account_name, p.weekly_goal_minutes
  from public.profiles p where p.id = auth.uid()
$$;
revoke all on function public.get_my_profile() from public, anon;
grant execute on function public.get_my_profile() to authenticated;

-- 生徒の週の目標（分）。本人か、その生徒の担当の先生だけが読める
create function public.get_student_goal(p_student uuid)
returns int
language plpgsql stable security definer set search_path = public
as $$
declare v int;
begin
  if not (p_student = auth.uid() or public.is_teacher_of_student(p_student)) then
    raise exception '権限がありません';
  end if;
  select p.weekly_goal_minutes into v from public.profiles p where p.id = p_student;
  return v;
end $$;
revoke all on function public.get_student_goal(uuid) from public, anon;
grant execute on function public.get_student_goal(uuid) to authenticated;
