begin;

create index if not exists quests_completed_by_world
  on public.quests (world_id, completed_at)
  where completed_at is not null;

create index if not exists polls_closed_by_world
  on public.polls (world_id, closed_at)
  where closed_at is not null;

create index if not exists moments_delivered_by_world
  on public.moments (world_id, delivered_at)
  where delivered_at is not null;

create or replace function public.get_world_streak(p_world_id uuid)
returns table (current_streak integer, activity_week boolean[])
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_today date := (now() at time zone 'UTC')::date;
  v_week_start date;
  v_anchor date;
  v_current_streak integer;
  v_activity_week boolean[];
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if not public.is_world_member(p_world_id) then
    raise exception 'Active world membership required';
  end if;

  v_week_start := date_trunc('week', v_today::timestamp)::date;

  with activity_dates as (
    select (quest.completed_at at time zone 'UTC')::date as activity_date
    from public.quests as quest
    where quest.world_id = p_world_id and quest.completed_at is not null
    union
    select (poll.closed_at at time zone 'UTC')::date
    from public.polls as poll
    where poll.world_id = p_world_id and poll.closed_at is not null
    union
    select (moment.delivered_at at time zone 'UTC')::date
    from public.moments as moment
    where moment.world_id = p_world_id and moment.delivered_at is not null
  )
  select case
    when exists (select 1 from activity_dates where activity_date = v_today) then v_today
    when exists (select 1 from activity_dates where activity_date = v_today - 1) then v_today - 1
    else null
  end into v_anchor;

  if v_anchor is null then
    v_current_streak := 0;
  else
    with recursive activity_dates as (
      select (quest.completed_at at time zone 'UTC')::date as activity_date
      from public.quests as quest
      where quest.world_id = p_world_id and quest.completed_at is not null
      union
      select (poll.closed_at at time zone 'UTC')::date
      from public.polls as poll
      where poll.world_id = p_world_id and poll.closed_at is not null
      union
      select (moment.delivered_at at time zone 'UTC')::date
      from public.moments as moment
      where moment.world_id = p_world_id and moment.delivered_at is not null
    ), streak_days(activity_date) as (
      select v_anchor
      union all
      select streak_days.activity_date - 1
      from streak_days
      where exists (
        select 1 from activity_dates
        where activity_date = streak_days.activity_date - 1
      )
    )
    select count(*)::integer into v_current_streak
    from streak_days;
  end if;

  with activity_dates as (
    select (quest.completed_at at time zone 'UTC')::date as activity_date
    from public.quests as quest
    where quest.world_id = p_world_id and quest.completed_at is not null
    union
    select (poll.closed_at at time zone 'UTC')::date
    from public.polls as poll
    where poll.world_id = p_world_id and poll.closed_at is not null
    union
    select (moment.delivered_at at time zone 'UTC')::date
    from public.moments as moment
    where moment.world_id = p_world_id and moment.delivered_at is not null
  )
  select array_agg(
    exists (select 1 from activity_dates where activity_date = days.activity_day::date)
    order by days.activity_day
  ) into v_activity_week
  from generate_series(
    v_week_start::timestamp,
    (v_week_start + 6)::timestamp,
    interval '1 day'
  ) as days(activity_day);

  return query select v_current_streak, v_activity_week;
end;
$$;

revoke all on function public.get_world_streak(uuid) from public;
grant execute on function public.get_world_streak(uuid) to authenticated;

commit;
