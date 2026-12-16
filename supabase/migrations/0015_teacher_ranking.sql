-- 先生のみんなの記録。担当のクラスの、公開している生徒だけを今週の時間の多い順に返す。
-- 公開していない生徒は人数だけ（生徒は「クラスのみんなに見せる」つもりで公開を選んでいるため）。
-- 返す形は class_week_ranking と同じ（先生には「あなた」はないので is_me は false、my_* は 0）。
create function public.class_week_ranking_for(p_class uuid)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Asia/Tokyo')::date;
  v_start date := date_trunc('week', (now() at time zone 'Asia/Tokyo'))::date;
  v_end date := v_start + 6;
  v_entries jsonb;
  v_hidden int;
begin
  if not public.is_teacher_of_class(p_class) then
    return jsonb_build_object(
      'joined', false, 'week_start', v_start, 'week_end', v_end,
      'entries', '[]'::jsonb, 'hidden_count', 0, 'my_minutes', 0, 'my_last_week_minutes', 0);
  end if;

  with members as (
    select p.id, p.display_name, p.share_study_time, p.pet_id,
           coalesce((select sum(l.minutes) from public.study_logs l
                     where l.student_id = p.id and l.studied_on between v_start and v_today), 0)::int as minutes
    from public.class_members m
    join public.profiles p on p.id = m.student_id and p.role = 'student'
    where m.class_id = p_class
  ),
  ranked as (
    select display_name, minutes, pet_id, rank() over (order by minutes desc)::int as rank
    from members where share_study_time
  )
  select
    coalesce((select jsonb_agg(jsonb_build_object(
                'rank', rank, 'display_name', display_name, 'minutes', minutes, 'is_me', false, 'pet_id', pet_id)
              order by rank, display_name) from ranked), '[]'::jsonb),
    (select count(*) from members where not share_study_time)::int
  into v_entries, v_hidden;

  return jsonb_build_object(
    'joined', true, 'week_start', v_start, 'week_end', v_end,
    'entries', v_entries, 'hidden_count', v_hidden, 'my_minutes', 0, 'my_last_week_minutes', 0);
end $$;
revoke all on function public.class_week_ranking_for(uuid) from public, anon;
grant execute on function public.class_week_ranking_for(uuid) to authenticated;
