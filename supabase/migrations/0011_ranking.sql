-- みんなの記録（クラスの今週の勉強時間ランキング）。
-- 出るのは本人が公開を選んだ生徒だけ。はじめは公開しない。
alter table public.profiles add column share_study_time boolean not null default false;

-- 書き換えは本人だけ（profiles_update ポリシー: id = auth.uid()）
grant update (share_study_time) on public.profiles to authenticated;

drop function public.get_my_profile();
create function public.get_my_profile()
returns table (
  id uuid, role text, display_name text, account_name text,
  weekly_goal_minutes int, pet_id text, pet_motion text, share_study_time boolean
)
language sql stable security definer set search_path = public
as $$
  select p.id, p.role, p.display_name, p.account_name, p.weekly_goal_minutes, p.pet_id, p.pet_motion,
         p.share_study_time
  from public.profiles p where p.id = auth.uid()
$$;
revoke all on function public.get_my_profile() from public, anon;
grant execute on function public.get_my_profile() to authenticated;

-- 呼んだ生徒のクラスの、今週（日本時間の月曜〜日曜）のランキング。
-- 記録の表は同級生に開かず、この関数が公開している人の「表示名・分」だけを返す。
-- 返す形: { joined, week_start, week_end, entries: [{rank, display_name, minutes, is_me}], hidden_count, my_minutes }
create function public.class_week_ranking()
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_class uuid;
  v_today date := (now() at time zone 'Asia/Tokyo')::date;
  v_start date := date_trunc('week', (now() at time zone 'Asia/Tokyo'))::date;
  v_end date := v_start + 6;
  v_entries jsonb;
  v_hidden int;
  v_mine int;
begin
  select m.class_id into v_class
  from public.class_members m
  join public.profiles p on p.id = m.student_id and p.role = 'student'
  where m.student_id = v_me;

  if v_class is null then
    return jsonb_build_object(
      'joined', false, 'week_start', v_start, 'week_end', v_end,
      'entries', '[]'::jsonb, 'hidden_count', 0, 'my_minutes', 0);
  end if;

  with members as (
    select p.id, p.display_name, p.share_study_time,
           coalesce((select sum(l.minutes) from public.study_logs l
                     where l.student_id = p.id and l.studied_on between v_start and v_today), 0)::int as minutes
    from public.class_members m
    join public.profiles p on p.id = m.student_id
    where m.class_id = v_class
  ),
  ranked as (
    select display_name, minutes, id = v_me as is_me,
           rank() over (order by minutes desc)::int as rank
    from members where share_study_time
  )
  select
    coalesce((select jsonb_agg(jsonb_build_object(
                'rank', rank, 'display_name', display_name, 'minutes', minutes, 'is_me', is_me)
              order by rank, display_name) from ranked), '[]'::jsonb),
    (select count(*) from members where not share_study_time and id <> v_me)::int,
    coalesce((select minutes from members where id = v_me), 0)
  into v_entries, v_hidden, v_mine;

  return jsonb_build_object(
    'joined', true, 'week_start', v_start, 'week_end', v_end,
    'entries', v_entries, 'hidden_count', v_hidden, 'my_minutes', v_mine);
end $$;
revoke all on function public.class_week_ranking() from public, anon;
grant execute on function public.class_week_ranking() to authenticated;
