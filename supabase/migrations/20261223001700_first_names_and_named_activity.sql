begin;

alter table public.profiles
  add column first_name text not null default '' check (char_length(first_name) <= 60);

create or replace function public.person_and_pet_label(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when nullif(btrim(profile.display_name), '') is not null
      and nullif(btrim(profile.first_name), '') is not null
      then btrim(profile.display_name) || ' and ' || btrim(profile.first_name)
    when nullif(btrim(profile.display_name), '') is not null
      then btrim(profile.display_name) || ' and your person'
    when nullif(btrim(profile.first_name), '') is not null
      then btrim(profile.first_name)
    else 'Your person'
  end
  from public.profiles as profile
  where profile.id = p_user_id;
$$;

create or replace function public.decorate_named_activity_notification()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event text := new.payload ->> 'event';
  v_actor_id uuid;
  v_actor_label text;
  v_title text;
  v_kind text;
begin
  if new.kind = 'quest' and v_event in ('quest_received', 'quest_completed') then
    select
      case when v_event = 'quest_received' then quest.sender_id else quest.completed_by end,
      quest.title
    into v_actor_id, v_title
    from public.quests as quest
    where quest.id = (new.payload ->> 'quest_id')::uuid;

    if v_actor_id is not null then
      v_actor_label := public.person_and_pet_label(v_actor_id);
      if v_event = 'quest_received' then
        new.title := v_actor_label || ' sent a quest';
        new.body := v_actor_label || ' sent you a new quest: ' || v_title;
      else
        new.title := v_actor_label || ' completed a quest';
        new.body := v_actor_label || ' completed the quest you sent: ' || v_title || '. Let''s celebrate!';
      end if;
    end if;
  elsif new.kind = 'poll' and v_event in ('poll_created', 'poll_partner_voted', 'poll_completed') then
    select poll.created_by, poll.question into v_actor_id, v_title
    from public.polls as poll
    where poll.id = (new.payload ->> 'poll_id')::uuid;

    if v_event <> 'poll_created' then
      v_actor_id := auth.uid();
    end if;
    if v_actor_id is not null then
      v_actor_label := public.person_and_pet_label(v_actor_id);
      new.title := case v_event
        when 'poll_created' then v_actor_label || ' created a poll'
        when 'poll_partner_voted' then v_actor_label || ' voted'
        else v_actor_label || ' finished a poll'
      end;
      new.body := v_title;
    end if;
  elsif new.kind = 'moment' and v_event = 'moment_delivered' then
    select moment.sender_id, moment.kind into v_actor_id, v_kind
    from public.moments as moment
    where moment.id = (new.payload ->> 'moment_id')::uuid;

    if v_actor_id is not null then
      v_actor_label := public.person_and_pet_label(v_actor_id);
      if v_kind = 'morning' then
        new.title := 'Morning reply from ' || v_actor_label;
        new.body := v_actor_label || ' replied to the morning prompt.';
      else
        new.title := 'Little Moment from ' || v_actor_label;
        new.body := v_actor_label || ' sent you a bedtime reflection.';
      end if;
    end if;
  end if;

  return new;
end;
$$;

create trigger user_notifications_decorate_names_before_insert
before insert on public.user_notifications
for each row execute function public.decorate_named_activity_notification();

revoke all on function public.person_and_pet_label(uuid) from public;
revoke all on function public.decorate_named_activity_notification() from public;

commit;
