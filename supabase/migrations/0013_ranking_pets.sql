-- みんなの記録の表彰台に、公開している人が選んだペットを出す。本人には先週の合計も返す（「先週より +○」）。
drop function public.class_week_ranking();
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
  v_last int;
begin
  select m.class_id into v_class
  from public.class_members m
  join public.profiles p on p.id = m.student_id and p.role = 'student'
  where m.student_id = v_me;

  if v_class is null then
    return jsonb_build_object(
      'joined', false, 'week_start', v_start, 'week_end', v_end,
      'entries', '[]'::jsonb, 'hidden_count', 0, 'my_minutes', 0, 'my_last_week_minutes', 0);
  end if;

  with members as (
    select p.id, p.display_name, p.share_study_time, p.pet_id,
           coalesce((select sum(l.minutes) from public.study_logs l
                     where l.student_id = p.id and l.studied_on between v_start and v_today), 0)::int as minutes
    from public.class_members m
    join public.profiles p on p.id = m.student_id
    where m.class_id = v_class
  ),
  ranked as (
    select display_name, minutes, id = v_me as is_me, pet_id,
           rank() over (order by minutes desc)::int as rank
    from members where share_study_time
  )
  select
    coalesce((select jsonb_agg(jsonb_build_object(
                'rank', rank, 'display_name', display_name, 'minutes', minutes, 'is_me', is_me, 'pet_id', pet_id)
              order by rank, display_name) from ranked), '[]'::jsonb),
    (select count(*) from members where not share_study_time and id <> v_me)::int,
    coalesce((select minutes from members where id = v_me), 0),
    -- 本人の先週（月〜日）の合計。「先週より +○」に使う
    coalesce((select sum(l.minutes) from public.study_logs l
              where l.student_id = v_me and l.studied_on between v_start - 7 and v_start - 1), 0)::int
  into v_entries, v_hidden, v_mine, v_last;

  return jsonb_build_object(
    'joined', true, 'week_start', v_start, 'week_end', v_end,
    'entries', v_entries, 'hidden_count', v_hidden, 'my_minutes', v_mine, 'my_last_week_minutes', v_last);
end $$;
revoke all on function public.class_week_ranking() from public, anon;
grant execute on function public.class_week_ranking() to authenticated;
