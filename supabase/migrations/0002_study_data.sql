-- 資格・勉強記録・予定。本人は全操作、同じクラスの先生は閲覧のみ。

create table public.certifications (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 100),
  exam_date date null,
  ended_at timestamptz null,
  created_at timestamptz not null default now()
);
create index certifications_student_idx on public.certifications (student_id);

create table public.study_logs (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  certification_id uuid not null references public.certifications (id) on delete cascade,
  studied_on date not null,
  minutes int not null check (minutes between 1 and 1440),
  memo text null check (length(memo) <= 200),
  score int null,
  max_score int null,
  created_at timestamptz not null default now(),
  check ((score is null) = (max_score is null)),
  check (max_score is null or max_score > 0),
  check (score is null or (score >= 0 and score <= max_score))
);
create index study_logs_student_day_idx on public.study_logs (student_id, studied_on);
create index study_logs_certification_idx on public.study_logs (certification_id);

create table public.plan_items (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  certification_id uuid not null references public.certifications (id) on delete cascade,
  due_on date not null,
  title text not null check (length(title) between 1 and 100),
  done_at timestamptz null,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index plan_items_certification_due_idx on public.plan_items (certification_id, due_on);
create index plan_items_student_idx on public.plan_items (student_id);

alter table public.certifications enable row level security;
alter table public.study_logs enable row level security;
alter table public.plan_items enable row level security;

revoke all on public.certifications, public.study_logs, public.plan_items from anon, authenticated;
grant select, insert, update, delete on public.certifications, public.study_logs, public.plan_items
  to authenticated;

-- certifications
create policy certifications_select on public.certifications for select to authenticated
  using (student_id = auth.uid() or public.is_teacher_of_student(student_id));
create policy certifications_insert on public.certifications for insert to authenticated
  with check (student_id = auth.uid());
create policy certifications_update on public.certifications for update to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());
create policy certifications_delete on public.certifications for delete to authenticated
  using (student_id = auth.uid());

-- study_logs / plan_items: certification_id は本人の資格に限る
create policy study_logs_select on public.study_logs for select to authenticated
  using (student_id = auth.uid() or public.is_teacher_of_student(student_id));
create policy study_logs_insert on public.study_logs for insert to authenticated
  with check (student_id = auth.uid() and exists (
    select 1 from public.certifications c
    where c.id = certification_id and c.student_id = auth.uid()));
create policy study_logs_update on public.study_logs for update to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid() and exists (
    select 1 from public.certifications c
    where c.id = certification_id and c.student_id = auth.uid()));
create policy study_logs_delete on public.study_logs for delete to authenticated
  using (student_id = auth.uid());

create policy plan_items_select on public.plan_items for select to authenticated
  using (student_id = auth.uid() or public.is_teacher_of_student(student_id));
create policy plan_items_insert on public.plan_items for insert to authenticated
  with check (student_id = auth.uid() and exists (
    select 1 from public.certifications c
    where c.id = certification_id and c.student_id = auth.uid()));
create policy plan_items_update on public.plan_items for update to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid() and exists (
    select 1 from public.certifications c
    where c.id = certification_id and c.student_id = auth.uid()));
create policy plan_items_delete on public.plan_items for delete to authenticated
  using (student_id = auth.uid());
