begin;

alter table public.profiles
  add column morning_prompt_time time not null default '18:00',
  add column bedtime_prompt_time time not null default '12:00';

commit;
