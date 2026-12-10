-- 勉強の記録と一緒に、選んだ単元の状態を進める。今より下げない。変わった件数を返す。
-- security invoker なので RLS がそのまま効く（本人の単元しか変わらない）。
create function public.advance_cert_units(p_cert uuid, p_ids uuid[], p_status smallint)
returns int
language plpgsql security invoker set search_path = public
as $$
declare v_n int;
begin
  if auth.uid() is null then raise exception '権限がありません'; end if;
  if p_status is null or p_status < 1 or p_status > 3 then
    raise exception '状態を選んでください';
  end if;
  update public.cert_units
    set status = p_status
    where certification_id = p_cert and id = any(p_ids) and status < p_status;
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke all on function public.advance_cert_units(uuid, uuid[], smallint) from public, anon;
grant execute on function public.advance_cert_units(uuid, uuid[], smallint) to authenticated;
