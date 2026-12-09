-- 週の目標時間（分）。生徒が設定で選ぶ。はじめは 5時間（300分）。
alter table public.profiles
  add column weekly_goal_minutes int not null default 300
  check (weekly_goal_minutes between 30 and 3000);

grant select (weekly_goal_minutes) on public.profiles to authenticated;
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
