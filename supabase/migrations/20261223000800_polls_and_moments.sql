begin;

alter table public.moments
  add column prompt_date date;

create unique index moments_one_response_per_prompt_day
  on public.moments (sender_id, prompt_template_id, prompt_date)
  where prompt_template_id is not null and prompt_date is not null;

create or replace function public.create_poll(
  p_world_id uuid,
  p_question text,
  p_options text[]
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_poll_id uuid;
  v_partner_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if not public.is_world_member(p_world_id) then
    raise exception 'Active world membership required';
  end if;
  if char_length(btrim(coalesce(p_question, ''))) not between 1 and 300 then
    raise exception 'Poll questions must be between 1 and 300 characters';
  end if;
  if p_options is null or cardinality(p_options) not between 2 and 6 then
    raise exception 'Polls need between 2 and 6 answer choices';
  end if;
  if exists (
    select 1 from unnest(p_options) as choices(option_value)
    where char_length(btrim(coalesce(option_value, ''))) not between 1 and 160
  ) then
    raise exception 'Answer choices must be between 1 and 160 characters';
  end if;
  if (
    select count(distinct lower(btrim(option_value)))
    from unnest(p_options) as choices(option_value)
  ) <> cardinality(p_options) then
    raise exception 'Answer choices must be unique';
  end if;
  if (
    select count(*) from public.world_members
    where world_id = p_world_id and left_at is null
  ) <> 2 then
    raise exception 'Polls need two active world members';
  end if;

  insert into public.polls (world_id, created_by, question)
  values (p_world_id, auth.uid(), btrim(p_question))
  returning id into v_poll_id;

  insert into public.poll_options (poll_id, label, position)
  select v_poll_id, btrim(option_value), (ordinal - 1)::smallint
  from unnest(p_options) with ordinality as options(option_value, ordinal);

  select user_id into v_partner_id
  from public.world_members
  where world_id = p_world_id and left_at is null and user_id <> auth.uid()
  limit 1;

  insert into public.user_notifications (user_id, world_id, kind, title, body, payload)
  values (
    v_partner_id,
    p_world_id,
    'poll',
    'A new poll is ready',
    btrim(p_question),
    jsonb_build_object('poll_id', v_poll_id, 'event', 'poll_created')
  );

  return v_poll_id;
end;
$$;

create or replace function public.cast_poll_vote(p_poll_id uuid, p_option_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_poll public.polls%rowtype;
  v_vote_count integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into v_poll
  from public.polls
  where id = p_poll_id
  for update;

  if not found then
    raise exception 'Poll not found';
  end if;
  if not public.is_world_member(v_poll.world_id) then
    raise exception 'Active world membership required';
  end if;
  if v_poll.status <> 'active' then
    raise exception 'This poll is already complete';
  end if;
  if not exists (
    select 1 from public.poll_options
    where id = p_option_id and poll_id = p_poll_id
  ) then
    raise exception 'Choose an answer from this poll';
  end if;

  insert into public.poll_votes (poll_id, option_id, voter_id)
  values (p_poll_id, p_option_id, auth.uid())
  on conflict (poll_id, voter_id) do update
    set option_id = excluded.option_id,
        created_at = now();

  select count(*) into v_vote_count
  from public.poll_votes
  where poll_id = p_poll_id;

  if v_vote_count = 1 then
    insert into public.user_notifications (user_id, world_id, kind, title, body, payload)
    select member.user_id, v_poll.world_id, 'poll', 'Your person voted', v_poll.question,
           jsonb_build_object('poll_id', p_poll_id, 'event', 'poll_partner_voted')
    from public.world_members as member
    where member.world_id = v_poll.world_id
      and member.left_at is null
      and member.user_id <> auth.uid();
  end if;

  if v_vote_count = 2 then
    update public.polls
    set status = 'closed', closed_at = now()
    where id = p_poll_id and status = 'active';

    if found then
      insert into public.user_notifications (user_id, world_id, kind, title, body, payload)
      select member.user_id, v_poll.world_id, 'poll', 'Poll results are ready', v_poll.question,
             jsonb_build_object('poll_id', p_poll_id, 'event', 'poll_completed')
      from public.world_members as member
      where member.world_id = v_poll.world_id
        and member.left_at is null;
    end if;
  end if;
end;
$$;

create or replace function public.get_own_poll_statuses(p_world_id uuid)
returns table (poll_id uuid, partner_has_voted boolean)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if not public.is_world_participant(p_world_id) then
    raise exception 'Active world membership required';
  end if;

  return query
  select poll.id,
         exists (
           select 1
           from public.poll_votes as vote
           join public.world_members as member
             on member.world_id = poll.world_id
            and member.user_id = vote.voter_id
            and member.left_at is null
           where vote.poll_id = poll.id
             and vote.voter_id <> auth.uid()
         )
  from public.polls as poll
  where poll.world_id = p_world_id and poll.status = 'active';
end;
$$;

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
  v_recipient_bedtime time;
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

  select time_zone, bedtime into v_recipient_time_zone, v_recipient_bedtime
  from public.profiles
  where id = v_recipient_id;
  if v_recipient_time_zone is null or v_recipient_bedtime is null then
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

  v_local_now := now() at time zone v_recipient_time_zone;
  v_delivery_date := v_local_now::date;
  if v_delivery_date + v_recipient_bedtime <= v_local_now then
    v_delivery_date := v_delivery_date + 1;
  end if;
  v_scheduled_delivery_at := (v_delivery_date + v_recipient_bedtime) at time zone v_recipient_time_zone;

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

create or replace function public.mark_received_moment_read(p_moment_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  update public.moments
  set read_at = coalesce(read_at, now())
  where id = p_moment_id
    and recipient_id = auth.uid()
    and delivered_at is not null
    and delivered_at <= now();

  if not found then
    raise exception 'Delivered moment not found';
  end if;
end;
$$;

revoke insert, update, delete on public.polls, public.poll_options, public.poll_votes from authenticated;
revoke insert, update on public.moments from authenticated;
grant select on public.polls, public.poll_options, public.poll_votes, public.moments to authenticated;

revoke all on function public.create_poll(uuid, text, text[]) from public;
revoke all on function public.cast_poll_vote(uuid, uuid) from public;
revoke all on function public.get_own_poll_statuses(uuid) from public;
revoke all on function public.submit_moment_response(uuid, text) from public;
revoke all on function public.mark_received_moment_read(uuid) from public;
grant execute on function public.create_poll(uuid, text, text[]) to authenticated;
grant execute on function public.cast_poll_vote(uuid, uuid) to authenticated;
grant execute on function public.get_own_poll_statuses(uuid) to authenticated;
grant execute on function public.submit_moment_response(uuid, text) to authenticated;
grant execute on function public.mark_received_moment_read(uuid) to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'polls'
  ) then
    alter publication supabase_realtime add table public.polls;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'poll_votes'
  ) then
    alter publication supabase_realtime add table public.poll_votes;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'moments'
  ) then
    alter publication supabase_realtime add table public.moments;
  end if;
end;
$$;

commit;