begin;

create schema if not exists vault;
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create extension if not exists supabase_vault with schema vault;

create or replace function public.invoke_scheduled_push_dispatch()
returns void
language plpgsql
security definer
set search_path = public, vault, net, pg_temp
as $$
declare
  v_project_url text;
  v_cron_secret text;
begin
  select decrypted_secret into v_project_url
  from vault.decrypted_secrets
  where name = 'push_project_url'
  limit 1;

  select decrypted_secret into v_cron_secret
  from vault.decrypted_secrets
  where name = 'push_cron_secret'
  limit 1;

  if coalesce(v_project_url, '') = '' or coalesce(v_cron_secret, '') = '' then
    raise log 'Push dispatcher is not configured in Supabase Vault';
    return;
  end if;

  perform net.http_post(
    url := rtrim(v_project_url, '/') || '/functions/v1/dispatch-notifications',
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-cron-secret', v_cron_secret
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  );
end;
$$;

revoke all on function public.invoke_scheduled_push_dispatch() from public, anon, authenticated;

select cron.schedule(
  'little-worlds-push-dispatch',
  '* * * * *',
  'select public.invoke_scheduled_push_dispatch();'
);

commit;
