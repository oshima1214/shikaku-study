-- ホーム画面のペット。生徒が設定で選ぶ。はじめは猫1・なめらか（歩く8コマ）。
-- pet_id は後で犬なども足せるように text（'cat-1'〜'cat-6' などの形だけ決める）。
alter table public.profiles
  add column pet_id text not null default 'cat-1' check (pet_id ~ '^[a-z]+-[0-9]+$'),
  add column pet_motion text not null default 'smooth' check (pet_motion in ('smooth', 'two'));

-- 書き換えは本人だけ（profiles_update ポリシー: id = auth.uid()）
grant update (pet_id, pet_motion) on public.profiles to authenticated;

-- 戻り値の列が増えるので、関数を作り直す
drop function public.get_my_profile();
create function public.get_my_profile()
returns table (
  id uuid, role text, display_name text, account_name text,
  weekly_goal_minutes int, pet_id text, pet_motion text
)
language sql stable security definer set search_path = public
as $$
  select p.id, p.role, p.display_name, p.account_name, p.weekly_goal_minutes, p.pet_id, p.pet_motion
  from public.profiles p where p.id = auth.uid()
$$;
revoke all on function public.get_my_profile() from public, anon;
grant execute on function public.get_my_profile() to authenticated;
