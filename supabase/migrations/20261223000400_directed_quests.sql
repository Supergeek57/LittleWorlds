begin;

-- Remove policies that still depend on the old shared/personal quest model.
drop policy if exists quests_select on public.quests;
drop policy if exists quests_insert on public.quests;
drop policy if exists quests_update on public.quests;
drop policy if exists quests_delete on public.quests;

alter table public.quests drop constraint if exists quests_scope_check;
alter table public.quests rename column created_by to sender_id;
alter table public.quests rename column assigned_to to recipient_id;
alter table public.quests drop column scope;
alter table public.quests add column completed_by uuid references public.profiles (id) on delete set null;

alter index if exists public.quests_by_assignee rename to quests_by_recipient;

update public.quests as quest
set recipient_id = (
  select member.user_id
  from public.world_members as member
  where member.world_id = quest.world_id
    and member.left_at is null
    and member.user_id <> quest.sender_id
  order by member.joined_at
  limit 1
)
where quest.recipient_id is null;

update public.quests
set completed_by = recipient_id
where completed_at is not null and recipient_id is not null;

alter table public.quests
  add constraint quests_no_self_recipient check (recipient_id is null or recipient_id <> sender_id);

create policy quests_select on public.quests
for select to authenticated
using (
  public.is_world_participant(world_id)
  and (sender_id = auth.uid() or recipient_id = auth.uid())
);

create policy quests_insert on public.quests
for insert to authenticated
with check (
  sender_id = auth.uid()
  and recipient_id is not null
  and recipient_id <> sender_id
  and public.is_world_member(world_id)
  and exists (
    select 1
    from public.world_members as recipient
    where recipient.world_id = quests.world_id
      and recipient.user_id = quests.recipient_id
      and recipient.left_at is null
  )
);

create policy quests_delete on public.quests
for delete to authenticated
using (sender_id = auth.uid() and public.is_world_member(world_id));

revoke update on public.quests from authenticated;

create or replace function public.notify_quest_recipient()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_sender_name text;
begin
  select nullif(btrim(profile.display_name), '') into v_sender_name
  from public.profiles as profile
  where profile.id = new.sender_id;

  insert into public.user_notifications (user_id, world_id, kind, title, body, payload)
  values (
    new.recipient_id,
    new.world_id,
    'quest',
    'New quest',
    coalesce(v_sender_name, 'Your person') || ' sent you a new quest: ' || new.title,
    jsonb_build_object('quest_id', new.id, 'event', 'quest_received')
  );

  return new;
end;
$$;

create trigger quests_notify_recipient_after_insert
after insert on public.quests
for each row execute function public.notify_quest_recipient();

create or replace function public.complete_quest(p_quest_id uuid)
returns public.quests
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_quest public.quests%rowtype;
  v_recipient_name text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into v_quest
  from public.quests
  where id = p_quest_id
  for update;

  if not found then
    raise exception 'Quest not found';
  end if;
  if v_quest.recipient_id <> auth.uid() then
    raise exception 'Only the recipient can complete this quest';
  end if;
  if v_quest.completed_at is not null then
    raise exception 'Quest is already complete';
  end if;
  if not public.is_world_member(v_quest.world_id) then
    raise exception 'Active world membership required';
  end if;

  update public.quests
  set completed_at = now(), completed_by = auth.uid(), updated_at = now()
  where id = p_quest_id
  returning * into v_quest;

  select nullif(btrim(profile.display_name), '') into v_recipient_name
  from public.profiles as profile
  where profile.id = auth.uid();

  insert into public.user_notifications (user_id, world_id, kind, title, body, payload)
  values (
    v_quest.sender_id,
    v_quest.world_id,
    'quest',
    'Quest complete!',
    coalesce(v_recipient_name, 'Your person') || ' completed the quest you sent them: ' || v_quest.title || '. Let''s celebrate!',
    jsonb_build_object('quest_id', v_quest.id, 'event', 'quest_completed')
  );

  return v_quest;
end;
$$;

create or replace function public.mark_user_notification_read(p_notification_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  update public.user_notifications
  set read_at = coalesce(read_at, now())
  where id = p_notification_id and user_id = auth.uid();

  if not found then
    raise exception 'Notification not found';
  end if;
end;
$$;

revoke all on function public.notify_quest_recipient() from public;
revoke all on function public.complete_quest(uuid) from public;
revoke all on function public.mark_user_notification_read(uuid) from public;
grant execute on function public.complete_quest(uuid) to authenticated;
grant execute on function public.mark_user_notification_read(uuid) to authenticated;

-- Make quest and notification changes available to active realtime subscribers.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'quests'
    ) then
      execute 'alter publication supabase_realtime add table public.quests';
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'user_notifications'
    ) then
      execute 'alter publication supabase_realtime add table public.user_notifications';
    end if;
  end if;
end;
$$;

commit;
