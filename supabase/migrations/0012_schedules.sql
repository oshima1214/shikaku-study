-- AI の勉強スケジュール。資格ごとに1つ。やることは日ごと。
-- 本人はすべて、担当の先生は見るだけ（study_logs と同じ）。
create table public.study_schedules (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  certification_id uuid not null unique references public.certifications (id) on delete cascade,
  exam_date date not null,
  created_at timestamptz not null default now(),
  replanned_at timestamptz null
);
create index study_schedules_student_idx on public.study_schedules (student_id);

create table public.schedule_tasks (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  certification_id uuid not null references public.certifications (id) on delete cascade,
  unit_id uuid null references public.cert_units (id) on delete set null,
  due_on date not null,
  kind text not null check (kind in ('read', 'practice', 'review')),
  title text not null check (length(trim(title)) between 1 and 120),
  position int not null default 0,
  done_at timestamptz null,
  created_at timestamptz not null default now()
);
create index schedule_tasks_cert_due_idx on public.schedule_tasks (certification_id, due_on);
create index schedule_tasks_student_due_idx on public.schedule_tasks (student_id, due_on);

alter table public.study_schedules enable row level security;
alter table public.schedule_tasks enable row level security;
revoke all on public.study_schedules, public.schedule_tasks from anon, authenticated;
grant select, insert, update, delete on public.study_schedules, public.schedule_tasks to authenticated;

create policy study_schedules_select on public.study_schedules for select to authenticated
  using (student_id = auth.uid() or public.is_teacher_of_student(student_id));
create policy study_schedules_insert on public.study_schedules for insert to authenticated
  with check (student_id = auth.uid() and exists (
    select 1 from public.certifications c where c.id = certification_id and c.student_id = auth.uid()));
create policy study_schedules_update on public.study_schedules for update to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid() and exists (
    select 1 from public.certifications c where c.id = certification_id and c.student_id = auth.uid()));
create policy study_schedules_delete on public.study_schedules for delete to authenticated
  using (student_id = auth.uid());

create policy schedule_tasks_select on public.schedule_tasks for select to authenticated
  using (student_id = auth.uid() or public.is_teacher_of_student(student_id));
create policy schedule_tasks_insert on public.schedule_tasks for insert to authenticated
  with check (student_id = auth.uid() and exists (
    select 1 from public.certifications c where c.id = certification_id and c.student_id = auth.uid()));
create policy schedule_tasks_update on public.schedule_tasks for update to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid() and exists (
    select 1 from public.certifications c where c.id = certification_id and c.student_id = auth.uid()));
create policy schedule_tasks_delete on public.schedule_tasks for delete to authenticated
  using (student_id = auth.uid());

-- スケジュールを組む・組み直す。今日（日本時間）以降のまだチェックしていないやることを消し、新しいものを入れる。
-- 過去の日と、チェック済みのやることは残す。残したチェック済みと同じ日・単元・kind のものは入れない。
-- p_tasks は [{unit_id, due_on, kind, title, position}]。入れた数を返す。全部か何もしないか。
create function public.replace_schedule_tasks(p_cert uuid, p_exam_date date, p_tasks jsonb)
returns int
language plpgsql security invoker set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Asia/Tokyo')::date;
  v_n int;
begin
  if auth.uid() is null then raise exception '権限がありません'; end if;
  perform 1 from public.certifications c
    where c.id = p_cert and c.student_id = auth.uid() for update;
  if not found then raise exception '権限がありません'; end if;

  delete from public.schedule_tasks t
    where t.certification_id = p_cert and t.due_on >= v_today and t.done_at is null;

  insert into public.schedule_tasks (certification_id, unit_id, due_on, kind, title, position)
    select p_cert, nullif(e->>'unit_id', '')::uuid, (e->>'due_on')::date, e->>'kind', e->>'title',
           coalesce((e->>'position')::int, 0)
    from jsonb_array_elements(p_tasks) as e
    where not exists (
      select 1 from public.schedule_tasks k
      where k.certification_id = p_cert and k.done_at is not null
        and k.due_on = (e->>'due_on')::date
        and k.unit_id is not distinct from nullif(e->>'unit_id', '')::uuid
        and k.kind = e->>'kind');
  get diagnostics v_n = row_count;

  insert into public.study_schedules (certification_id, exam_date)
    values (p_cert, p_exam_date)
    on conflict (certification_id) do update
      set exam_date = excluded.exam_date, replanned_at = now();
  return v_n;
end $$;
revoke all on function public.replace_schedule_tasks(uuid, date, jsonb) from public, anon;
grant execute on function public.replace_schedule_tasks(uuid, date, jsonb) to authenticated;

-- やることのチェック。付けたら単元を進める（read→読んだ, practice→問題を解いた, review→復習済み。下げない）。
-- 外したら done_at を戻すだけ。本人のやること以外は RLS で 0 行になり、何も変わらない。
create function public.set_schedule_task_done(p_task uuid, p_done boolean)
returns void
language plpgsql security invoker set search_path = public
as $$
declare
  v_cert uuid;
  v_unit uuid;
  v_kind text;
begin
  if auth.uid() is null then raise exception '権限がありません'; end if;
  update public.schedule_tasks t
    set done_at = case when p_done then coalesce(t.done_at, now()) else null end
    where t.id = p_task and t.student_id = auth.uid()
    returning t.certification_id, t.unit_id, t.kind into v_cert, v_unit, v_kind;
  if p_done and v_unit is not null then
    perform public.advance_cert_units(
      v_cert, array[v_unit],
      (case v_kind when 'read' then 1 when 'practice' then 2 else 3 end)::smallint);
  end if;
end $$;
revoke all on function public.set_schedule_task_done(uuid, boolean) from public, anon;
grant execute on function public.set_schedule_task_done(uuid, boolean) to authenticated;

-- やることを、遅れ・輪・ゲージ・通知に数えるか。チェックしたものは数える。
-- まだチェックしていないものは、組み直した日（日本時間）より前の日付なら数えない（カレンダーには残る）。
create function public.schedule_task_counts(p_cert uuid, p_due date, p_done timestamptz)
returns boolean
language sql stable security definer set search_path = public
as $$
  select p_done is not null
      or p_due >= coalesce(
           (select (ss.replanned_at at time zone 'Asia/Tokyo')::date
              from public.study_schedules ss where ss.certification_id = p_cert),
           '-infinity'::date)
$$;
revoke all on function public.schedule_task_counts(uuid, date, timestamptz) from public, anon;
grant execute on function public.schedule_task_counts(uuid, date, timestamptz) to authenticated, service_role;

-- 先生のクラスの生徒一覧の「遅れ」: 生徒ごとの、昨日までのチェックしていないやることの数（終了した資格は数えない）。
-- 一度に読める行数の上限に当たらないよう、データベースで数えて返す。担当の先生以外には何も返さない。
create function public.class_overdue_counts(p_class uuid)
returns table (student_id uuid, overdue bigint)
language sql stable security definer set search_path = public
as $$
  select st.student_id, count(*)
  from public.schedule_tasks st
  join public.class_members m on m.student_id = st.student_id and m.class_id = p_class
  join public.certifications c on c.id = st.certification_id and c.ended_at is null
  where public.is_teacher_of_class(p_class)
    and st.done_at is null
    and st.due_on < (now() at time zone 'Asia/Tokyo')::date
    and public.schedule_task_counts(st.certification_id, st.due_on, st.done_at)
  group by st.student_id
$$;
revoke all on function public.class_overdue_counts(uuid) from public, anon;
grant execute on function public.class_overdue_counts(uuid) to authenticated;

-- やることのチェックした数と全体の数（進捗の輪と、予定のゲージ）。一度に読める行数の上限に当たらないよう、データベースで数える。
-- p_cert を渡せばその資格だけ、p_until を渡せばその日までだけ。終了した資格は数えない。本人と担当の先生だけ（ほかは 0）。
create function public.schedule_counts(p_student uuid, p_cert uuid default null, p_until date default null)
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
    and public.schedule_task_counts(st.certification_id, st.due_on, st.done_at)
$$;
revoke all on function public.schedule_counts(uuid, uuid, date) from public, anon;
grant execute on function public.schedule_counts(uuid, uuid, date) to authenticated;

-- 通知の「期限を過ぎた予定があるよ」を、手書きの予定（plan_items）ではなく AI のスケジュールのやることで見る。
-- 手書きの予定は画面からなくなり、チェックも消すこともできなくなるため。
drop function public.due_notifications(timestamptz);
create function public.due_notifications(p_now timestamptz)
returns table (user_id uuid, kind text, body text)
language sql stable security definer set search_path = public
as $$
  with jst as (
    select (p_now at time zone 'Asia/Tokyo')::date as today,
           (p_now at time zone 'Asia/Tokyo')::time as t
  ),
  base as (
    select p.id as uid,
           coalesce(s.daily_enabled, true) as daily_enabled,
           coalesce(s.daily_message, '今日の勉強を記録しよう') as daily_message,
           coalesce(s.idle_enabled, true) as idle_enabled,
           coalesce(s.idle_days, 2) as idle_days,
           coalesce(s.idle_message, '2日記録がないよ。5分だけでもやってみよう') as idle_message
    from public.profiles p
    cross join jst
    left join public.notification_settings s on s.user_id = p.id
    where p.role = 'student'
      and exists (select 1 from public.push_subscriptions ps where ps.user_id = p.id)
      and s.last_sent_on is distinct from jst.today
      and coalesce(s.daily_time, '20:00'::time) <= jst.t
  ),
  calc as (
    select b.*,
           (select max(l.studied_on) from public.study_logs l where l.student_id = b.uid) as last_study,
           (select st.title
              from public.schedule_tasks st
              join public.certifications c on c.id = st.certification_id
             where st.student_id = b.uid and st.done_at is null
               and st.due_on < (select today from jst) and c.ended_at is null
               and public.schedule_task_counts(st.certification_id, st.due_on, st.done_at)
             order by st.due_on, st.created_at, st.position limit 1) as overdue_title
    from base b
  )
  select c.uid, x.kind, x.body
  from calc c
  cross join jst
  cross join lateral (
    select case
             when (c.last_study is null or (jst.today - c.last_study) >= c.idle_days or c.overdue_title is not null)
                  and c.idle_enabled then 'idle'
             when c.daily_enabled then 'daily'
           end as kind,
           case
             when (c.last_study is null or (jst.today - c.last_study) >= c.idle_days or c.overdue_title is not null)
                  and c.idle_enabled
               then coalesce('期限を過ぎた予定があるよ: ' || c.overdue_title, c.idle_message)
             when c.daily_enabled then c.daily_message
           end as body
  ) x
  where x.kind is not null
$$;
revoke all on function public.due_notifications(timestamptz) from public, anon, authenticated;
grant execute on function public.due_notifications(timestamptz) to service_role;
