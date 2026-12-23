begin;

create or replace function public.save_own_status(
  p_status text,
  p_status_note text,
  p_schedule_enabled boolean,
  p_schedule_status text default null,
  p_days_of_week smallint[] default null,
  p_start_time time default null,
  p_end_time time default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_status not in ('Available', 'At work', 'Taking a break', 'Out for a walk', 'Do not disturb', 'Sleeping') then
    raise exception 'Invalid status';
  end if;

  if char_length(coalesce(p_status_note, '')) > 140 then
    raise exception 'Status note is too long';
  end if;

  update public.profiles
  set status = p_status,
      status_note = coalesce(btrim(p_status_note), '')
  where id = auth.uid();

  if not found then
    raise exception 'Profile not found';
  end if;

  delete from public.status_schedules
  where user_id = auth.uid();

  if p_schedule_enabled then
    if p_schedule_status not in ('Available', 'At work', 'Taking a break', 'Out for a walk', 'Do not disturb', 'Sleeping') then
      raise exception 'Invalid scheduled status';
    end if;
    if p_days_of_week is null or cardinality(p_days_of_week) not between 1 and 7 then
      raise exception 'Choose at least one schedule day';
    end if;
    if p_start_time is null or p_end_time is null or p_start_time = p_end_time then
      raise exception 'Choose a valid schedule time range';
    end if;

    insert into public.status_schedules (user_id, status, days_of_week, start_time, end_time, enabled)
    values (auth.uid(), p_schedule_status, p_days_of_week, p_start_time, p_end_time, true);
  end if;
end;
$$;

revoke all on function public.save_own_status(text, text, boolean, text, smallint[], time, time) from public;
grant execute on function public.save_own_status(text, text, boolean, text, smallint[], time, time) to authenticated;

commit;
