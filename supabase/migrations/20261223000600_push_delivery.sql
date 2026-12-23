begin;

alter table public.user_notifications
  add column dedupe_key text;

create unique index user_notifications_dedupe_key
  on public.user_notifications (dedupe_key)
  where dedupe_key is not null;

drop policy if exists user_notifications_select on public.user_notifications;
create policy user_notifications_select on public.user_notifications
for select to authenticated
using (
  user_id = auth.uid()
  and (scheduled_at is null or scheduled_at <= now())
);

create table public.push_notification_deliveries (
  notification_id uuid not null references public.user_notifications (id) on delete cascade,
  subscription_id uuid not null references public.push_subscriptions (id) on delete cascade,
  sent_at timestamptz not null default now(),
  primary key (notification_id, subscription_id)
);

alter table public.push_notification_deliveries enable row level security;

create or replace function public.register_own_push_subscription(
  p_endpoint text,
  p_p256dh_key text,
  p_auth_key text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if p_endpoint is null or p_endpoint !~ '^https://' then
    raise exception 'Invalid push endpoint';
  end if;
  if coalesce(p_p256dh_key, '') = '' or coalesce(p_auth_key, '') = '' then
    raise exception 'Push encryption keys are required';
  end if;

  insert into public.push_subscriptions (user_id, endpoint, p256dh_key, auth_key, last_used_at)
  values (auth.uid(), p_endpoint, p_p256dh_key, p_auth_key, now())
  on conflict (endpoint) do update
    set user_id = excluded.user_id,
        p256dh_key = excluded.p256dh_key,
        auth_key = excluded.auth_key,
        last_used_at = now();
end;
$$;

create or replace function public.remove_own_push_subscription(p_endpoint text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  delete from public.push_subscriptions
  where endpoint = p_endpoint and user_id = auth.uid();
end;
$$;

revoke all on function public.register_own_push_subscription(text, text, text) from public;
revoke all on function public.remove_own_push_subscription(text) from public;
grant execute on function public.register_own_push_subscription(text, text, text) to authenticated;
grant execute on function public.remove_own_push_subscription(text) to authenticated;

commit;
