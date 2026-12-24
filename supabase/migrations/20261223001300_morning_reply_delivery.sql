begin;

create or replace function public.submit_moment_response(
  p_prompt_notification_id uuid,
  p_response_text text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_notification public.user_notifications%rowtype;
  v_prompt_id uuid;
  v_prompt_kind text;
  v_prompt_text text;
  v_prompt_date date;
  v_world_id uuid;
  v_recipient_id uuid;
  v_sender_time_zone text;
  v_recipient_time_zone text;
  v_recipient_morning_time time;
  v_recipient_bedtime time;
  v_recipient_delivery_time time;
  v_local_now timestamp without time zone;
  v_delivery_date date;
  v_scheduled_delivery_at timestamptz;
  v_moment_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if char_length(btrim(coalesce(p_response_text, ''))) not between 1 and 4000 then
    raise exception 'Responses must be between 1 and 4000 characters';
  end if;

  select * into v_notification
  from public.user_notifications
  where id = p_prompt_notification_id
    and user_id = auth.uid()
    and kind = 'moment'
    and payload ->> 'event' = 'scheduled_prompt';

  if not found then
    raise exception 'This prompt is not available to your account';
  end if;

  v_prompt_id := (v_notification.payload ->> 'prompt_id')::uuid;
  v_prompt_kind := v_notification.payload ->> 'prompt_kind';
  if v_prompt_kind not in ('morning', 'night') then
    raise exception 'This prompt type is not supported';
  end if;

  select prompt into v_prompt_text
  from public.prompt_templates
  where id = v_prompt_id and kind = v_prompt_kind;
  if not found then
    raise exception 'The prompt could not be found';
  end if;

  select member.world_id into v_world_id
  from public.world_members as member
  join public.worlds as world on world.id = member.world_id
  where member.user_id = auth.uid()
    and member.left_at is null
    and world.archived_at is null
  limit 1;
  if v_world_id is null then
    raise exception 'An active shared world is required';
  end if;

  select user_id into v_recipient_id
  from public.world_members
  where world_id = v_world_id and left_at is null and user_id <> auth.uid()
  limit 1;
  if v_recipient_id is null then
    raise exception 'Your person is not an active member of this world';
  end if;

  select time_zone into v_sender_time_zone
  from public.profiles
  where id = auth.uid();

  select time_zone, morning_time, bedtime
  into v_recipient_time_zone, v_recipient_morning_time, v_recipient_bedtime
  from public.profiles
  where id = v_recipient_id;
  if v_recipient_time_zone is null or v_recipient_morning_time is null or v_recipient_bedtime is null then
    raise exception 'Your person’s reminder settings are unavailable';
  end if;

  v_prompt_date := (v_notification.created_at at time zone v_sender_time_zone)::date;
  if exists (
    select 1 from public.moments
    where sender_id = auth.uid()
      and prompt_template_id = v_prompt_id
      and prompt_date = v_prompt_date
  ) then
    raise exception 'You have already answered this prompt';
  end if;

  v_recipient_delivery_time := case
    when v_prompt_kind = 'morning' then v_recipient_morning_time
    else v_recipient_bedtime
  end;
  v_local_now := now() at time zone v_recipient_time_zone;
  v_delivery_date := v_local_now::date;
  if v_delivery_date + v_recipient_delivery_time <= v_local_now then
    v_delivery_date := v_delivery_date + 1;
  end if;
  v_scheduled_delivery_at := (v_delivery_date + v_recipient_delivery_time) at time zone v_recipient_time_zone;

  insert into public.moments (
    world_id, sender_id, recipient_id, prompt_template_id, prompt_date,
    kind, prompt_text, response_text, scheduled_delivery_at
  ) values (
    v_world_id, auth.uid(), v_recipient_id, v_prompt_id, v_prompt_date,
    v_prompt_kind, v_prompt_text, btrim(p_response_text), v_scheduled_delivery_at
  ) returning id into v_moment_id;

  return v_moment_id;
end;
$$;

revoke all on function public.submit_moment_response(uuid, text) from public;
grant execute on function public.submit_moment_response(uuid, text) to authenticated;

commit;
