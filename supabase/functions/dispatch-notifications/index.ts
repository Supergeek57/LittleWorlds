import { createClient } from 'supabase';
import webPush from 'web-push';

interface UserNotification {
  id: string;
  user_id: string;
  world_id: string | null;
  kind: 'moment' | 'quest' | 'poll' | 'system';
  title: string;
  body: string;
  payload: Record<string, unknown>;
  scheduled_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  created_at: string;
}

interface PushSubscriptionRow {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh_key: string;
  auth_key: string;
}

const supabaseUrl = Deno.env.get('SUPABASE_URL');
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const cronSecret = Deno.env.get('PUSH_CRON_SECRET');
const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY');
const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY');
const vapidSubject = Deno.env.get('VAPID_SUBJECT');

const supabase = supabaseUrl && serviceRoleKey
  ? createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

function getLocalParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const localDate = `${values.year}-${values.month}-${values.day}`;
  const minuteOfDay = Number(values.hour) * 60 + Number(values.minute);
  return { localDate, minuteOfDay };
}

function shiftDate(date: string, days: number) {
  const [year, month, day] = date.split('-').map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  return shifted.toISOString().slice(0, 10);
}

function localTimeToMinutes(value: string) {
  const [hour, minute] = value.slice(0, 5).split(':').map(Number);
  return hour * 60 + minute;
}

function choosePrompt<T extends { id: string }>(items: T[], key: string): T | null {
  if (items.length === 0) return null;
  const seed = Array.from(key).reduce((sum, character) => sum + character.charCodeAt(0), 0);
  return items[seed % items.length];
}

async function createScheduledPromptNotifications(now: Date) {
  if (!supabase) throw new Error('Supabase service configuration is missing');

  const { data: activeMembers, error: membersError } = await supabase
    .from('world_members')
    .select('world_id, user_id')
    .is('left_at', null);
  if (membersError) throw membersError;

  const worldByUser = new Map((activeMembers ?? []).map(({ world_id, user_id }) => [user_id, world_id]));
  const userIds = [...worldByUser.keys()];
  if (userIds.length === 0) return 0;

  const [{ data: profiles, error: profilesError }, { data: templates, error: templatesError }] = await Promise.all([
    supabase.from('profiles').select('id, time_zone, morning_prompt_time, bedtime_prompt_time').in('id', userIds),
    supabase.from('prompt_templates').select('id, world_id, kind, prompt').eq('active', true),
  ]);
  if (profilesError) throw profilesError;
  if (templatesError) throw templatesError;

  const nowIso = now.toISOString();
  let created = 0;
  for (const profile of profiles ?? []) {
    const { localDate, minuteOfDay } = getLocalParts(now, profile.time_zone);
    for (const kind of ['morning', 'night'] as const) {
      const target = kind === 'morning' ? profile.morning_prompt_time : profile.bedtime_prompt_time;
      const targetMinute = localTimeToMinutes(target);
      const elapsed = (minuteOfDay - targetMinute + 1440) % 1440;
      if (elapsed > 5) continue;

      const occurrenceDate = minuteOfDay < targetMinute ? shiftDate(localDate, -1) : localDate;
      const profileWorldId = worldByUser.get(profile.id);
      const template = choosePrompt(
        (templates ?? []).filter((item) => item.kind === kind && (item.world_id === null || item.world_id === profileWorldId)),
        `${profileWorldId}:${occurrenceDate}:${kind}`,
      );
      if (!template) continue;

      const { error } = await supabase.from('user_notifications').insert({
        user_id: profile.id,
        world_id: worldByUser.get(profile.id),
        kind: 'moment',
        title: kind === 'morning' ? 'Tomorrow morning’s prompt is ready' : 'Your bedtime reflection is ready',
        body: template.prompt,
        payload: { event: 'scheduled_prompt', prompt_id: template.id, prompt_kind: kind },
        scheduled_at: nowIso,
        dedupe_key: `prompt:${profile.id}:${kind}:${occurrenceDate}`,
      });

      if (!error) created += 1;
      else if (error.code !== '23505') throw error;
    }
  }
  return created;
}

async function releaseDueMoments(now: Date) {
  if (!supabase) throw new Error('Supabase service configuration is missing');

  const { data: moments, error } = await supabase
    .from('moments')
    .select('id, world_id, recipient_id, kind, scheduled_delivery_at')
    .is('delivered_at', null)
    .not('scheduled_delivery_at', 'is', null)
    .lte('scheduled_delivery_at', now.toISOString())
    .order('scheduled_delivery_at', { ascending: true })
    .limit(100);
  if (error) throw error;

  let released = 0;
  for (const moment of moments ?? []) {
    const { error: noticeError } = await supabase.from('user_notifications').insert({
      user_id: moment.recipient_id,
      world_id: moment.world_id,
      kind: 'moment',
      title: moment.kind === 'morning' ? 'A morning reply arrived' : 'A Little Moment is waiting',
      body: moment.kind === 'morning'
        ? 'Your person replied to today’s morning prompt.'
        : 'Your person sent you a bedtime reflection.',
      payload: { event: 'moment_delivered', moment_id: moment.id },
      scheduled_at: now.toISOString(),
      dedupe_key: `moment:${moment.id}`,
    });
    if (noticeError && noticeError.code !== '23505') throw noticeError;

    const { error: updateError } = await supabase
      .from('moments')
      .update({ delivered_at: now.toISOString() })
      .eq('id', moment.id)
      .is('delivered_at', null);
    if (updateError) throw updateError;
    released += 1;
  }
  return released;
}

async function sendDuePushes(now: Date) {
  if (!supabase) throw new Error('Supabase service configuration is missing');
  if (!vapidPublicKey || !vapidPrivateKey || !vapidSubject) throw new Error('VAPID secrets are not configured');

  webPush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
  const oldest = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data: notifications, error } = await supabase
    .from('user_notifications')
    .select('id, user_id, world_id, kind, title, body, payload, scheduled_at, delivered_at, read_at, created_at')
    .is('delivered_at', null)
    .gte('created_at', oldest)
    .or(`scheduled_at.is.null,scheduled_at.lte.${now.toISOString()}`)
    .order('created_at', { ascending: true })
    .limit(100);
  if (error) throw error;

  let sent = 0;
  let failed = 0;
  for (const notification of (notifications ?? []) as UserNotification[]) {
    const { data: subscriptions, error: subscriptionsError } = await supabase
      .from('push_subscriptions')
      .select('id, user_id, endpoint, p256dh_key, auth_key')
      .eq('user_id', notification.user_id);
    if (subscriptionsError) throw subscriptionsError;

    if (!subscriptions?.length || notification.read_at) {
      const { error: markError } = await supabase
        .from('user_notifications')
        .update({ delivered_at: now.toISOString() })
        .eq('id', notification.id)
        .is('delivered_at', null);
      if (markError) throw markError;
      continue;
    }

    const { data: priorDeliveries, error: deliveriesError } = await supabase
      .from('push_notification_deliveries')
      .select('subscription_id')
      .eq('notification_id', notification.id);
    if (deliveriesError) throw deliveriesError;
    const deliveredSubscriptionIds = new Set((priorDeliveries ?? []).map(({ subscription_id }) => subscription_id));
    let hasTemporaryFailure = false;

    for (const subscription of subscriptions as PushSubscriptionRow[]) {
      if (deliveredSubscriptionIds.has(subscription.id)) continue;
      const url = notification.kind === 'moment'
        ? '/?screen=moments'
        : notification.kind === 'poll'
          ? '/?screen=polls'
          : '/?screen=quests';
      const payload = JSON.stringify({
        notification_id: notification.id,
        title: notification.title,
        body: notification.body,
        url,
      });

      try {
        await webPush.sendNotification({
          endpoint: subscription.endpoint,
          keys: { p256dh: subscription.p256dh_key, auth: subscription.auth_key },
        }, payload, { TTL: 60 * 60 * 24, urgency: 'normal' });

        const { error: recordError } = await supabase
          .from('push_notification_deliveries')
          .insert({ notification_id: notification.id, subscription_id: subscription.id });
        if (recordError && recordError.code !== '23505') throw recordError;
        sent += 1;
      } catch (sendError) {
        const statusCode = Number((sendError as { statusCode?: number }).statusCode ?? 0);
        if (statusCode === 404 || statusCode === 410) {
          await supabase.from('push_subscriptions').delete().eq('id', subscription.id);
        } else {
          hasTemporaryFailure = true;
          console.error('Push delivery failed', { notificationId: notification.id, statusCode });
        }
      }
    }

    if (!hasTemporaryFailure) {
      const { error: markError } = await supabase
        .from('user_notifications')
        .update({ delivered_at: now.toISOString() })
        .eq('id', notification.id)
        .is('delivered_at', null);
      if (markError) throw markError;
    } else {
      failed += 1;
    }
  }
  return { sent, failed };
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!supabaseUrl || !serviceRoleKey || !supabase) return json({ error: 'Supabase function secrets are missing' }, 500);
  if (!cronSecret || request.headers.get('x-cron-secret') !== cronSecret) return json({ error: 'Unauthorized' }, 401);

  try {
    const now = new Date();
    const scheduledPrompts = await createScheduledPromptNotifications(now);
    const deliveredMoments = await releaseDueMoments(now);
    const pushes = await sendDuePushes(now);
    return json({ ok: true, scheduledPrompts, deliveredMoments, ...pushes });
  } catch (error) {
    console.error('Notification dispatch failed', error instanceof Error ? error.message : 'unknown error');
    return json({ error: 'Notification dispatch failed' }, 500);
  }
});
