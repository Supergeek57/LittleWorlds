begin;

create or replace function public.unlink_current_world()
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_world_id uuid;
  v_archived_at timestamptz := now();
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select world.id into v_world_id
  from public.world_members as member
  join public.worlds as world on world.id = member.world_id
  where member.user_id = auth.uid()
    and member.left_at is null
    and world.archived_at is null
  for update of world;

  if v_world_id is null then
    raise exception 'You are not in an active world';
  end if;

  update public.worlds
  set archived_at = v_archived_at
  where id = v_world_id and archived_at is null;

  if not found then
    raise exception 'This world is already archived';
  end if;

  update public.world_members
  set left_at = v_archived_at
  where world_id = v_world_id and left_at is null;

  update public.world_invites
  set expires_at = least(expires_at, v_archived_at)
  where world_id = v_world_id and redeemed_at is null;

  return v_world_id;
end;
$$;

revoke all on function public.unlink_current_world() from public;
grant execute on function public.unlink_current_world() to authenticated;

commit;
