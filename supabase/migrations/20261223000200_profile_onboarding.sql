begin;

alter table public.profiles
  add column onboarding_completed_at timestamptz;

create policy profiles_insert on public.profiles
for insert to authenticated
with check (id = auth.uid());

grant insert on public.profiles to authenticated;

commit;
