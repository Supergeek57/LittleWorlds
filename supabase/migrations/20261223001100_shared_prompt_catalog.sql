begin;

alter table public.prompt_templates
  add column world_id uuid references public.worlds (id) on delete cascade,
  add column created_by uuid references public.profiles (id) on delete set null;

create unique index prompt_templates_unique_world_prompt
  on public.prompt_templates (world_id, kind, lower(prompt))
  where world_id is not null;

drop policy if exists prompt_templates_select on public.prompt_templates;
create policy prompt_templates_select on public.prompt_templates
for select to authenticated
using (
  active
  and (world_id is null or public.is_world_participant(world_id))
);

create or replace function public.add_shared_prompt(p_kind text, p_prompt text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_world_id uuid;
  v_prompt_id uuid;
  v_clean_prompt text := btrim(coalesce(p_prompt, ''));
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if p_kind not in ('morning', 'night') then
    raise exception 'Choose a morning or bedtime prompt';
  end if;
  if char_length(v_clean_prompt) not between 1 and 500 then
    raise exception 'Prompts must be between 1 and 500 characters';
  end if;

  select member.world_id into v_world_id
  from public.world_members as member
  join public.worlds as world on world.id = member.world_id
  where member.user_id = auth.uid()
    and member.left_at is null
    and world.archived_at is null
  limit 1;

  if v_world_id is null or not public.is_world_member(v_world_id) then
    raise exception 'Join an active shared world before adding a prompt';
  end if;
  if (
    select count(*) from public.world_members
    where world_id = v_world_id and left_at is null
  ) <> 2 then
    raise exception 'Shared prompts need two active world members';
  end if;
  if exists (
    select 1 from public.prompt_templates
    where kind = p_kind
      and lower(prompt) = lower(v_clean_prompt)
      and (world_id is null or world_id = v_world_id)
  ) then
    raise exception 'That prompt is already in your shared library';
  end if;

  insert into public.prompt_templates (world_id, created_by, kind, prompt)
  values (v_world_id, auth.uid(), p_kind, v_clean_prompt)
  returning id into v_prompt_id;

  return v_prompt_id;
end;
$$;

revoke all on function public.add_shared_prompt(text, text) from public;
grant execute on function public.add_shared_prompt(text, text) to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'prompt_templates'
  ) then
    alter publication supabase_realtime add table public.prompt_templates;
  end if;
end;
$$;

commit;
