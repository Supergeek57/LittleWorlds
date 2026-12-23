import { getSupabaseClient } from '../lib/supabase';

export type MomentKind = 'morning' | 'night';

export interface ScheduledMomentPrompt {
  notificationId: string;
  promptId: string;
  kind: MomentKind;
  prompt: string;
  createdAt: string;
  promptDate: string;
  answered: boolean;
}

export interface MomentRecord {
  id: string;
  world_id: string;
  sender_id: string;
  recipient_id: string;
  prompt_template_id: string | null;
  prompt_date: string | null;
  kind: 'morning' | 'night' | 'custom';
  prompt_text: string;
  response_text: string;
  scheduled_delivery_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  created_at: string;
}

export interface PromptTemplateRecord {
  id: string;
  world_id: string | null;
  kind: MomentKind;
  prompt: string;
}

let momentSubscriptionSequence = 0;

function localDate(value: string | Date, timeZone: string) {
  const date = typeof value === 'string' ? new Date(value) : value;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const fields = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${fields.year}-${fields.month}-${fields.day}`;
}

export async function listAvailableMomentPrompts(userId: string, timeZone: string): Promise<ScheduledMomentPrompt[]> {
  const client = getSupabaseClient();
  const today = localDate(new Date(), timeZone);
  const { data: notices, error: noticesError } = await client
    .from('user_notifications')
    .select('id, payload, body, created_at')
    .eq('user_id', userId)
    .eq('kind', 'moment')
    .contains('payload', { event: 'scheduled_prompt' })
    .order('created_at', { ascending: false })
    .limit(20);
  if (noticesError) throw noticesError;

  const { data: responses, error: responsesError } = await client
    .from('moments')
    .select('prompt_template_id, prompt_date')
    .eq('sender_id', userId)
    .eq('prompt_date', today);
  if (responsesError) throw responsesError;

  const answeredPrompts = new Set((responses ?? []).map(({ prompt_template_id }) => prompt_template_id));
  return (notices ?? [])
    .filter((notice) => localDate(notice.created_at, timeZone) === today)
    .map((notice) => {
      const payload = notice.payload as { prompt_id?: string; prompt_kind?: string };
      if (!payload.prompt_id || (payload.prompt_kind !== 'morning' && payload.prompt_kind !== 'night')) return null;
      return {
        notificationId: notice.id,
        promptId: payload.prompt_id,
        kind: payload.prompt_kind,
        prompt: notice.body,
        createdAt: notice.created_at,
        promptDate: today,
        answered: answeredPrompts.has(payload.prompt_id),
      } satisfies ScheduledMomentPrompt;
    })
    .filter((prompt): prompt is ScheduledMomentPrompt => prompt !== null);
}

export async function listPromptCatalog(worldId: string): Promise<PromptTemplateRecord[]> {
  const { data, error } = await getSupabaseClient()
    .from('prompt_templates')
    .select('id, world_id, kind, prompt')
    .eq('active', true)
    .or(`world_id.is.null,world_id.eq.${worldId}`)
    .order('kind')
    .order('created_at');
  if (error) throw error;
  return (data ?? []) as PromptTemplateRecord[];
}

export async function addSharedPrompt(kind: MomentKind, prompt: string): Promise<void> {
  const { error } = await getSupabaseClient().rpc('add_shared_prompt', {
    p_kind: kind,
    p_prompt: prompt.trim(),
  });
  if (error) throw error;
}

export function subscribeToPromptCatalog(worldId: string, onInsert: () => void) {
  const client = getSupabaseClient();
  const channel = client
    .channel(`shared-prompt-catalog-${worldId}-${++momentSubscriptionSequence}`)
    .on('postgres_changes', {
      event: 'INSERT', schema: 'public', table: 'prompt_templates', filter: `world_id=eq.${worldId}`,
    }, onInsert)
    .subscribe();

  return () => { void client.removeChannel(channel); };
}

export async function listMyMoments(userId: string): Promise<MomentRecord[]> {
  const client = getSupabaseClient();
  const [sentResult, receivedResult] = await Promise.all([
    client.from('moments')
      .select('id, world_id, sender_id, recipient_id, prompt_template_id, prompt_date, kind, prompt_text, response_text, scheduled_delivery_at, delivered_at, read_at, created_at')
      .eq('sender_id', userId)
      .order('created_at', { ascending: false })
      .limit(100),
    client.from('moments')
      .select('id, world_id, sender_id, recipient_id, prompt_template_id, prompt_date, kind, prompt_text, response_text, scheduled_delivery_at, delivered_at, read_at, created_at')
      .eq('recipient_id', userId)
      .not('delivered_at', 'is', null)
      .order('delivered_at', { ascending: false })
      .limit(100),
  ]);
  if (sentResult.error) throw sentResult.error;
  if (receivedResult.error) throw receivedResult.error;

  const unique = new Map<string, MomentRecord>();
  for (const moment of [...(sentResult.data ?? []), ...(receivedResult.data ?? [])]) {
    unique.set(moment.id, moment as MomentRecord);
  }
  return [...unique.values()].sort((left, right) => (right.delivered_at ?? right.created_at).localeCompare(left.delivered_at ?? left.created_at));
}

export async function submitMomentResponse(promptNotificationId: string, responseText: string): Promise<string> {
  const { data, error } = await getSupabaseClient().rpc('submit_moment_response', {
    p_prompt_notification_id: promptNotificationId,
    p_response_text: responseText.trim(),
  });
  if (error) throw error;
  return data as string;
}

export async function markMomentRead(momentId: string): Promise<void> {
  const { error } = await getSupabaseClient().rpc('mark_received_moment_read', { p_moment_id: momentId });
  if (error) throw error;
}

export function subscribeToMomentChanges(userId: string, onChange: () => void) {
  const channel = getSupabaseClient()
    .channel(`user-moments-${userId}-${++momentSubscriptionSequence}`)
    .on('postgres_changes', {
      event: '*', schema: 'public', table: 'moments', filter: `sender_id=eq.${userId}`,
    }, onChange)
    .on('postgres_changes', {
      event: '*', schema: 'public', table: 'moments', filter: `recipient_id=eq.${userId}`,
    }, onChange)
    .subscribe();

  return () => { void getSupabaseClient().removeChannel(channel); };
}
