begin;

alter table public.profiles
  drop constraint if exists profiles_status_check;
alter table public.profiles
  add constraint profiles_status_check
  check (status in ('Available', 'At work', 'Eating dinner', 'Taking a break', 'Out for a walk', 'Do not disturb', 'Sleeping'));

alter table public.status_schedules
  drop constraint if exists status_schedules_status_check;
alter table public.status_schedules
  add constraint status_schedules_status_check
  check (status in ('Available', 'At work', 'Eating dinner', 'Taking a break', 'Out for a walk', 'Do not disturb', 'Sleeping'));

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
  if p_status not in ('Available', 'At work', 'Eating dinner', 'Taking a break', 'Out for a walk', 'Do not disturb', 'Sleeping') then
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

  delete from public.status_schedules where user_id = auth.uid();

  if p_schedule_enabled then
    if p_schedule_status not in ('Available', 'At work', 'Eating dinner', 'Taking a break', 'Out for a walk', 'Do not disturb', 'Sleeping') then
      raise exception 'Invalid scheduled status';
    end if;
    if p_days_of_week is null or cardinality(p_days_of_week) not between 1 and 7 then
      raise exception 'Choose at least one schedule day';
    end if;
    if p_start_time is null or p_end_time is null or p_start_time = p_end_time then
      raise exception 'Choose a valid schedule time range';
    end if;

    insert into public.status_schedules (user_id, status, days_of_week, start_time, end_time, enabled, position)
    values (auth.uid(), p_schedule_status, p_days_of_week, p_start_time, p_end_time, true, 0);
  end if;
end;
$$;

create or replace function public.save_own_status_and_schedules(
  p_status text,
  p_status_note text,
  p_schedules jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_schedule jsonb;
  v_schedule_status text;
  v_days smallint[];
  v_start_time time;
  v_end_time time;
  v_position smallint := 0;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if p_status not in ('Available', 'At work', 'Eating dinner', 'Taking a break', 'Out for a walk', 'Do not disturb', 'Sleeping') then
    raise exception 'Invalid status';
  end if;
  if char_length(coalesce(p_status_note, '')) > 140 then
    raise exception 'Status note is too long';
  end if;
  if p_schedules is null or jsonb_typeof(p_schedules) <> 'array' then
    raise exception 'Schedules must be a list';
  end if;
  if jsonb_array_length(p_schedules) > 12 then
    raise exception 'You can add up to 12 repeating schedule blocks';
  end if;

  update public.profiles
  set status = p_status,
      status_note = coalesce(btrim(p_status_note), '')
  where id = auth.uid();
  if not found then
    raise exception 'Profile not found';
  end if;

  delete from public.status_schedules where user_id = auth.uid();

  for v_schedule in select value from jsonb_array_elements(p_schedules)
  loop
    v_schedule_status := v_schedule ->> 'status';
    if v_schedule_status not in ('Available', 'At work', 'Eating dinner', 'Taking a break', 'Out for a walk', 'Do not disturb', 'Sleeping') then
      raise exception 'A schedule block has an invalid status';
    end if;
    if jsonb_typeof(v_schedule -> 'days') <> 'array' then
      raise exception 'Choose at least one day for every schedule block';
    end if;

    select array_agg(day_value::smallint order by ordinal)
    into v_days
    from jsonb_array_elements_text(v_schedule -> 'days') with ordinality as day_values(day_value, ordinal);

    if v_days is null or cardinality(v_days) not between 1 and 7 then
      raise exception 'Choose at least one day for every schedule block';
    end if;
    if cardinality(v_days) <> (select count(distinct day_value) from unnest(v_days) as day_values(day_value)) then
      raise exception 'A schedule block cannot repeat the same weekday';
    end if;
    if not (v_days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]) then
      raise exception 'A schedule block has an invalid weekday';
    end if;

    v_start_time := nullif(v_schedule ->> 'start_time', '')::time;
    v_end_time := nullif(v_schedule ->> 'end_time', '')::time;
    if v_start_time is null or v_end_time is null or v_start_time = v_end_time then
      raise exception 'Choose a valid time range for every schedule block';
    end if;

    insert into public.status_schedules (user_id, status, days_of_week, start_time, end_time, enabled, position)
    values (auth.uid(), v_schedule_status, v_days, v_start_time, v_end_time, true, v_position);
    v_position := v_position + 1;
  end loop;
end;
$$;

commit;
