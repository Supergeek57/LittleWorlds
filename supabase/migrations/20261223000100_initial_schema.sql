begin;

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  character_species text not null default 'cat' check (character_species in ('cat', 'corgi')),
  time_zone text not null default 'UTC' check (char_length(time_zone) between 1 and 80),
  morning_time time not null default '08:00',
  bedtime time not null default '21:00',
  status text not null default 'Available' check (status in ('Available', 'At work', 'Taking a break', 'Out for a walk', 'Do not disturb', 'Sleeping')),
  status_note text not null default '' check (char_length(status_note) <= 140),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.worlds (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Cloudberry Island' check (char_length(name) between 1 and 60),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  archived_at timestamptz
);

create table public.world_members (
  world_id uuid not null references public.worlds (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (world_id, user_id)
);

create unique index world_members_one_active_world_per_user
  on public.world_members (user_id)
  where left_at is null;

create index world_members_by_user on public.world_members (user_id);

create table public.world_invites (
  id uuid primary key default gen_random_uuid(),
  world_id uuid not null references public.worlds (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  code_hash bytea not null unique,
  expires_at timestamptz not null,
  redeemed_by uuid references public.profiles (id) on delete set null,
  redeemed_at timestamptz,
  created_at timestamptz not null default now()
);

create index world_invites_pending_by_world
  on public.world_invites (world_id, expires_at)
  where redeemed_at is null;

create table public.status_schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('Available', 'At work', 'Taking a break', 'Out for a walk', 'Do not disturb', 'Sleeping')),
  days_of_week smallint[] not null check (
    cardinality(days_of_week) between 1 and 7
    and days_of_week <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]
  ),
  start_time time not null,
  end_time time not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (start_time <> end_time)
);

create index status_schedules_by_user on public.status_schedules (user_id) where enabled;

create table public.quests (
  id uuid primary key default gen_random_uuid(),
  world_id uuid not null references public.worlds (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  assigned_to uuid references public.profiles (id) on delete set null,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  scope text not null check (scope in ('shared', 'personal')),
  category text not null check (category in ('daily', 'weekly', 'special')),
  due_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (scope <> 'personal' or assigned_to is not null)
);

create index quests_by_world on public.quests (world_id, created_at desc);
create index quests_by_assignee on public.quests (assigned_to, due_at) where completed_at is null;

create table public.polls (
  id uuid primary key default gen_random_uuid(),
  world_id uuid not null references public.worlds (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  question text not null check (char_length(question) between 1 and 300),
  status text not null default 'active' check (status in ('active', 'closed')),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

create index polls_by_world on public.polls (world_id, created_at desc);

create table public.poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 160),
  position smallint not null check (position >= 0),
  created_at timestamptz not null default now(),
  unique (poll_id, position),
  unique (id, poll_id)
);

create table public.poll_votes (
  poll_id uuid not null references public.polls (id) on delete cascade,
  option_id uuid not null,
  voter_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (poll_id, voter_id),
  foreign key (option_id, poll_id) references public.poll_options (id, poll_id) on delete cascade
);

create table public.prompt_templates (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('morning', 'night')),
  prompt text not null check (char_length(prompt) between 1 and 500),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (kind, prompt)
);

insert into public.prompt_templates (kind, prompt) values
  ('morning', 'What is one small thing you are looking forward to today?'),
  ('morning', 'What would make today feel like a good day?'),
  ('morning', 'What is on your mind this morning?'),
  ('night', 'What felt like home today?'),
  ('night', 'What made you smile today?'),
  ('night', 'What is one thing you want to remember from today?')
on conflict (kind, prompt) do nothing;

create table public.moments (
  id uuid primary key default gen_random_uuid(),
  world_id uuid not null references public.worlds (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  prompt_template_id uuid references public.prompt_templates (id) on delete set null,
  kind text not null check (kind in ('morning', 'night', 'custom')),
  prompt_text text not null check (char_length(prompt_text) between 1 and 500),
  response_text text not null default '' check (char_length(response_text) <= 4000),
  scheduled_delivery_at timestamptz,
  delivered_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);

create index moments_inbox_by_recipient on public.moments (recipient_id, delivered_at desc);
create index moments_by_sender on public.moments (sender_id, created_at desc);

create table public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  world_id uuid references public.worlds (id) on delete set null,
  kind text not null check (kind in ('moment', 'quest', 'poll', 'system')),
  title text not null check (char_length(title) between 1 and 160),
  body text not null default '' check (char_length(body) <= 1000),
  payload jsonb not null default '{}'::jsonb,
  scheduled_at timestamptz,
  delivered_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index user_notifications_unread_by_user on public.user_notifications (user_id, created_at desc) where read_at is null;

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique,
  p256dh_key text not null,
  auth_key text not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create index push_subscriptions_by_user on public.push_subscriptions (user_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger status_schedules_set_updated_at
before update on public.status_schedules
for each row execute function public.set_updated_at();

create trigger quests_set_updated_at
before update on public.quests
for each row execute function public.set_updated_at();

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Friend'
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

create or replace function public.is_world_participant(p_world_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.world_members as member
    where member.world_id = p_world_id
      and member.user_id = auth.uid()
  );
$$;

create or replace function public.is_world_member(p_world_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.world_members as member
    join public.worlds as world on world.id = member.world_id
    where member.world_id = p_world_id
      and member.user_id = auth.uid()
      and member.left_at is null
      and world.archived_at is null
  );
$$;

create or replace function public.are_active_worldmates(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.world_members as viewer
    join public.world_members as subject on subject.world_id = viewer.world_id
    join public.worlds as world on world.id = viewer.world_id
    where viewer.user_id = auth.uid()
      and subject.user_id = p_user_id
      and viewer.left_at is null
      and subject.left_at is null
      and world.archived_at is null
  );
$$;

create or replace function public.can_view_poll_vote(p_poll_id uuid, p_voter_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.polls as poll
    where poll.id = p_poll_id
      and public.is_world_participant(poll.world_id)
      and (
        p_voter_id = auth.uid()
        or (
          (select count(*) from public.world_members as member where member.world_id = poll.world_id) = 2
          and (select count(*) from public.poll_votes as vote where vote.poll_id = poll.id) = 2
        )
      )
  );
$$;

create or replace function public.create_world(p_name text default 'Cloudberry Island')
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  new_world_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if exists (
    select 1 from public.world_members as member
    join public.worlds as world on world.id = member.world_id
    where member.user_id = auth.uid()
      and member.left_at is null
      and world.archived_at is null
  ) then
    raise exception 'You already belong to an active world';
  end if;

  insert into public.worlds (name, created_by)
  values (coalesce(nullif(btrim(p_name), ''), 'Cloudberry Island'), auth.uid())
  returning id into new_world_id;

  insert into public.world_members (world_id, user_id)
  values (new_world_id, auth.uid());

  return new_world_id;
end;
$$;

create or replace function public.create_world_invite(p_world_id uuid)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  invite_code text;
  active_members integer;
  pending_invites integer;
begin
  if auth.uid() is null or not public.is_world_member(p_world_id) then
    raise exception 'Active world membership required';
  end if;

  perform 1 from public.worlds where id = p_world_id and archived_at is null for update;
  if not found then
    raise exception 'World not found';
  end if;

  select count(*) into active_members
  from public.world_members
  where world_id = p_world_id and left_at is null;
  if active_members >= 2 then
    raise exception 'This world already has two members';
  end if;

  select count(*) into pending_invites
  from public.world_invites
  where world_id = p_world_id and redeemed_at is null and expires_at > now();
  if pending_invites >= 5 then
    raise exception 'Too many active invite codes';
  end if;

  invite_code := upper(encode(extensions.gen_random_bytes(12), 'hex'));
  insert into public.world_invites (world_id, created_by, code_hash, expires_at)
  values (
    p_world_id,
    auth.uid(),
    extensions.digest(convert_to(invite_code, 'UTF8'), 'sha256'),
    now() + interval '7 days'
  );

  return invite_code;
end;
$$;

create or replace function public.accept_world_invite(p_code text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_invite public.world_invites%rowtype;
  v_world_id uuid;
  active_members integer;
  v_code text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if nullif(btrim(p_code), '') is null then
    raise exception 'Invalid or expired invite code';
  end if;

  if exists (
    select 1 from public.world_members as member
    join public.worlds as world on world.id = member.world_id
    where member.user_id = auth.uid()
      and member.left_at is null
      and world.archived_at is null
  ) then
    raise exception 'Leave your active world before joining another';
  end if;

  v_code := upper(btrim(p_code));
  select * into v_invite
  from public.world_invites
  where code_hash = extensions.digest(convert_to(v_code, 'UTF8'), 'sha256')
    and redeemed_at is null
    and expires_at > now()
  for update;

  if not found then
    raise exception 'Invalid or expired invite code';
  end if;

  perform 1 from public.worlds
  where id = v_invite.world_id and archived_at is null
  for update;
  if not found then
    raise exception 'This world is no longer accepting members';
  end if;

  select count(*) into active_members
  from public.world_members
  where world_id = v_invite.world_id and left_at is null;
  if active_members >= 2 then
    raise exception 'This world already has two members';
  end if;

  insert into public.world_members (world_id, user_id)
  values (v_invite.world_id, auth.uid());

  update public.world_invites
  set redeemed_by = auth.uid(), redeemed_at = now()
  where id = v_invite.id;

  return v_invite.world_id;
end;
$$;

alter table public.profiles enable row level security;
alter table public.worlds enable row level security;
alter table public.world_members enable row level security;
alter table public.world_invites enable row level security;
alter table public.status_schedules enable row level security;
alter table public.quests enable row level security;
alter table public.polls enable row level security;
alter table public.poll_options enable row level security;
alter table public.poll_votes enable row level security;
alter table public.prompt_templates enable row level security;
alter table public.moments enable row level security;
alter table public.user_notifications enable row level security;
alter table public.push_subscriptions enable row level security;

create policy profiles_select on public.profiles
for select to authenticated
using (id = auth.uid() or public.are_active_worldmates(id));

create policy profiles_update on public.profiles
for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

create policy worlds_select on public.worlds
for select to authenticated
using (public.is_world_participant(id));

create policy world_members_select on public.world_members
for select to authenticated
using (user_id = auth.uid() or public.is_world_participant(world_id));

create policy world_invites_select on public.world_invites
for select to authenticated
using (public.is_world_member(world_id));

create policy status_schedules_select on public.status_schedules
for select to authenticated
using (user_id = auth.uid() or public.are_active_worldmates(user_id));

create policy status_schedules_insert on public.status_schedules
for insert to authenticated
with check (user_id = auth.uid());

create policy status_schedules_update on public.status_schedules
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy status_schedules_delete on public.status_schedules
for delete to authenticated
using (user_id = auth.uid());

create policy quests_select on public.quests
for select to authenticated
using (
  public.is_world_participant(world_id)
  and (scope = 'shared' or created_by = auth.uid() or assigned_to = auth.uid())
);

create policy quests_insert on public.quests
for insert to authenticated
with check (
  created_by = auth.uid()
  and public.is_world_member(world_id)
  and (scope = 'shared' or assigned_to = auth.uid())
);

create policy quests_update on public.quests
for update to authenticated
using (
  public.is_world_member(world_id)
  and (scope = 'shared' or created_by = auth.uid() or assigned_to = auth.uid())
)
with check (
  public.is_world_member(world_id)
  and (scope = 'shared' or created_by = auth.uid() or assigned_to = auth.uid())
);

create policy quests_delete on public.quests
for delete to authenticated
using (created_by = auth.uid() and public.is_world_member(world_id));

create policy polls_select on public.polls
for select to authenticated
using (public.is_world_participant(world_id));

create policy polls_insert on public.polls
for insert to authenticated
with check (created_by = auth.uid() and public.is_world_member(world_id));

create policy polls_update on public.polls
for update to authenticated
using (created_by = auth.uid() and public.is_world_member(world_id))
with check (created_by = auth.uid() and public.is_world_member(world_id));

create policy polls_delete on public.polls
for delete to authenticated
using (created_by = auth.uid() and public.is_world_member(world_id));

create policy poll_options_select on public.poll_options
for select to authenticated
using (
  exists (
    select 1 from public.polls as poll
    where poll.id = poll_id and public.is_world_participant(poll.world_id)
  )
);

create policy poll_options_insert on public.poll_options
for insert to authenticated
with check (
  exists (
    select 1 from public.polls as poll
    where poll.id = poll_id
      and poll.created_by = auth.uid()
      and poll.status = 'active'
      and public.is_world_member(poll.world_id)
  )
);

create policy poll_votes_select on public.poll_votes
for select to authenticated
using (public.can_view_poll_vote(poll_id, voter_id));

create policy poll_votes_insert on public.poll_votes
for insert to authenticated
with check (
  voter_id = auth.uid()
  and exists (
    select 1 from public.polls as poll
    where poll.id = poll_id
      and poll.status = 'active'
      and public.is_world_member(poll.world_id)
  )
);

create policy prompt_templates_select on public.prompt_templates
for select to authenticated
using (active);

create policy moments_select on public.moments
for select to authenticated
using (
  public.is_world_participant(world_id)
  and (
    sender_id = auth.uid()
    or (recipient_id = auth.uid() and delivered_at is not null and delivered_at <= now())
  )
);

create policy moments_insert on public.moments
for insert to authenticated
with check (
  sender_id = auth.uid()
  and sender_id <> recipient_id
  and public.is_world_member(world_id)
  and exists (
    select 1 from public.world_members as recipient
    where recipient.world_id = moments.world_id
      and recipient.user_id = moments.recipient_id
      and recipient.left_at is null
  )
);

create policy moments_update on public.moments
for update to authenticated
using (sender_id = auth.uid() and delivered_at is null and public.is_world_member(world_id))
with check (sender_id = auth.uid() and delivered_at is null and public.is_world_member(world_id));

create policy user_notifications_select on public.user_notifications
for select to authenticated
using (user_id = auth.uid());

create policy push_subscriptions_select on public.push_subscriptions
for select to authenticated
using (user_id = auth.uid());

create policy push_subscriptions_insert on public.push_subscriptions
for insert to authenticated
with check (user_id = auth.uid());

create policy push_subscriptions_update on public.push_subscriptions
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy push_subscriptions_delete on public.push_subscriptions
for delete to authenticated
using (user_id = auth.uid());

revoke all on function public.handle_new_auth_user() from public;
revoke all on function public.set_updated_at() from public;
revoke all on function public.is_world_participant(uuid) from public;
revoke all on function public.is_world_member(uuid) from public;
revoke all on function public.are_active_worldmates(uuid) from public;
revoke all on function public.can_view_poll_vote(uuid, uuid) from public;
revoke all on function public.create_world(text) from public;
revoke all on function public.create_world_invite(uuid) from public;
revoke all on function public.accept_world_invite(text) from public;

grant execute on function public.is_world_participant(uuid) to authenticated;
grant execute on function public.is_world_member(uuid) to authenticated;
grant execute on function public.are_active_worldmates(uuid) to authenticated;
grant execute on function public.can_view_poll_vote(uuid, uuid) to authenticated;
grant execute on function public.create_world(text) to authenticated;
grant execute on function public.create_world_invite(uuid) to authenticated;
grant execute on function public.accept_world_invite(text) to authenticated;

grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.worlds, public.world_members, public.world_invites to authenticated;
grant select, insert, update, delete on public.status_schedules to authenticated;
grant select, insert, update, delete on public.quests to authenticated;
grant select, insert, update, delete on public.polls to authenticated;
grant select, insert on public.poll_options to authenticated;
grant select, insert on public.poll_votes to authenticated;
grant select on public.prompt_templates to authenticated;
grant select, insert, update on public.moments to authenticated;
grant select on public.user_notifications to authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

commit;
