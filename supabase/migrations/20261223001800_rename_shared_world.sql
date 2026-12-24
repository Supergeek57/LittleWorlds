begin;

create or replace function public.rename_world(p_world_id uuid, p_name text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_world_id uuid;
  v_name text := btrim(coalesce(p_name, ''));
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if char_length(v_name) not between 1 and 60 then
    raise exception 'Island name must be between 1 and 60 characters';
  end if;

  select world.id into v_world_id
  from public.worlds as world
  where world.id = p_world_id and world.archived_at is null
  for update;

  if v_world_id is null or not public.is_world_member(v_world_id) then
    raise exception 'Active world membership required';
  end if;

  update public.worlds
  set name = v_name
  where id = v_world_id;
end;
$$;

revoke all on function public.rename_world(uuid, text) from public;
grant execute on function public.rename_world(uuid, text) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'worlds'
    ) then
      execute 'alter publication supabase_realtime add table public.worlds';
    end if;
  end if;
end;
$$;

commit;