begin;

alter table public.poll_options
  add column icon text not null default 'sparkle'
  check (icon in (
    'heart', 'sun', 'moon', 'coffee', 'food', 'movie', 'music', 'paw',
    'pizza', 'plane', 'book', 'game', 'tree', 'waves', 'mountain', 'home',
    'sparkle', 'star'
  ));

create or replace function public.create_poll(
  p_world_id uuid,
  p_question text,
  p_options text[],
  p_icons text[]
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
  if p_icons is null or cardinality(p_icons) <> cardinality(p_options) then
    raise exception 'Choose an icon for every answer choice';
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
  if exists (
    select 1
    from unnest(p_icons) as choices(icon_name)
    where coalesce(icon_name, '') not in (
      'heart', 'sun', 'moon', 'coffee', 'food', 'movie', 'music', 'paw',
      'pizza', 'plane', 'book', 'game', 'tree', 'waves', 'mountain', 'home',
      'sparkle', 'star'
    )
  ) then
    raise exception 'One or more answer icons are not supported';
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

  insert into public.poll_options (poll_id, label, position, icon)
  select v_poll_id, btrim(option_value), (ordinal - 1)::smallint, icon_name
  from unnest(p_options, p_icons) with ordinality as choices(option_value, icon_name, ordinal);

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

revoke all on function public.create_poll(uuid, text, text[], text[]) from public;
grant execute on function public.create_poll(uuid, text, text[], text[]) to authenticated;

commit;
