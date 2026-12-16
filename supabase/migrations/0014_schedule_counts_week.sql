-- 進捗の輪「今週の予定」を、今週（月曜〜今日）のやることだけで数えるため、schedule_counts に p_from を足す。
drop function public.schedule_counts(uuid, uuid, date);
create function public.schedule_counts(
  p_student uuid, p_cert uuid default null, p_until date default null, p_from date default null)
returns table (done bigint, total bigint)
language sql stable security definer set search_path = public
as $$
  select count(*) filter (where st.done_at is not null), count(*)
  from public.schedule_tasks st
  join public.certifications c on c.id = st.certification_id and c.ended_at is null
  where st.student_id = p_student
    and (p_student = auth.uid() or public.is_teacher_of_student(p_student))
    and (p_cert is null or st.certification_id = p_cert)
    and (p_until is null or st.due_on <= p_until)
    and (p_from is null or st.due_on >= p_from)
    and public.schedule_task_counts(st.certification_id, st.due_on, st.done_at)
$$;
revoke all on function public.schedule_counts(uuid, uuid, date, date) from public, anon;
grant execute on function public.schedule_counts(uuid, uuid, date, date) to authenticated;
