import { getSupabaseClient } from '../lib/supabase';

export type QuestCategory = 'daily' | 'weekly' | 'special';

export interface QuestRecord {
  id: string;
  world_id: string;
  sender_id: string;
  recipient_id: string | null;
  title: string;
  description: string;
  category: QuestCategory;
  due_at: string | null;
  completed_at: string | null;
  completed_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface QuestNotification {
  id: string;
  user_id: string;
  world_id: string | null;
  kind: 'moment' | 'quest' | 'poll' | 'system';
  title: string;
  body: string;
  payload: { quest_id?: string; moment_id?: string; poll_id?: string; event?: 'quest_received' | 'quest_completed' | 'scheduled_prompt' | 'moment_delivered' | 'poll_created' | 'poll_partner_voted' | 'poll_completed'; prompt_kind?: 'morning' | 'night' };
  read_at: string | null;
  created_at: string;
}

export interface QuestChangeEvent {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  new: QuestRecord;
  old: Partial<QuestRecord>;
}

export interface CreateQuestInput {
  worldId: string;
  senderId: string;
  recipientId: string;
  title: string;
  description: string;
  category: QuestCategory;
  dueAt: string | null;
}

const questFields = 'id, world_id, sender_id, recipient_id, title, description, category, due_at, completed_at, completed_by, created_at, updated_at';
const recentQuestNotificationCutoff = () => new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

export async function listWorldQuests(worldId: string): Promise<QuestRecord[]> {
  const { data, error } = await getSupabaseClient()
    .from('quests')
    .select(questFields)
    .eq('world_id', worldId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as QuestRecord[];
}

export async function createQuest(input: CreateQuestInput): Promise<QuestRecord> {
  const { data, error } = await getSupabaseClient()
    .from('quests')
    .insert({
      world_id: input.worldId,
      sender_id: input.senderId,
      recipient_id: input.recipientId,
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      due_at: input.dueAt,
    })
    .select(questFields)
    .single();

  if (error) throw error;
  return data as QuestRecord;
}

export async function completeQuest(questId: string): Promise<QuestRecord> {
  const { data, error } = await getSupabaseClient().rpc('complete_quest', { p_quest_id: questId });
  if (error) throw error;
  return data as QuestRecord;
}

export async function listQuestNotifications(userId: string, worldId: string): Promise<QuestNotification[]> {
  const { data, error } = await getSupabaseClient()
    .from('user_notifications')
    .select('id, user_id, world_id, kind, title, body, payload, read_at, created_at')
    .eq('user_id', userId)
    .eq('world_id', worldId)
    .eq('kind', 'quest')
    .gte('created_at', recentQuestNotificationCutoff())
    .order('created_at', { ascending: false })
    .limit(10);

  if (error) throw error;
  return (data ?? []) as QuestNotification[];
}

export async function listUnreadNotifications(userId: string, worldId: string): Promise<QuestNotification[]> {
  const { data, error } = await getSupabaseClient()
    .from('user_notifications')
    .select('id, user_id, world_id, kind, title, body, payload, read_at, created_at')
    .eq('user_id', userId)
    .or(`world_id.is.null,world_id.eq.${worldId}`)
    .is('read_at', null)
    .gte('created_at', recentQuestNotificationCutoff())
    .order('created_at', { ascending: false })
    .limit(10);

  if (error) throw error;
  return (data ?? []) as QuestNotification[];
}

export async function markQuestNotificationRead(notificationId: string) {
  const { error } = await getSupabaseClient().rpc('mark_user_notification_read', {
    p_notification_id: notificationId,
  });
  if (error) throw error;
}

export function subscribeToQuestChanges(worldId: string, onChange: (event: QuestChangeEvent) => void) {
  const channel = getSupabaseClient()
    .channel(`world-quests-${worldId}`)
    .on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'quests',
      filter: `world_id=eq.${worldId}`,
    }, (payload) => onChange(payload as unknown as QuestChangeEvent))
    .subscribe();

  return () => { void getSupabaseClient().removeChannel(channel); };
}

export function subscribeToNotifications(userId: string, onInsert: (notification: QuestNotification) => void) {
  const channel = getSupabaseClient()
    .channel(`quest-notifications-${userId}`)
    .on('postgres_changes', {
      event: 'INSERT',
      schema: 'public',
      table: 'user_notifications',
      filter: `user_id=eq.${userId}`,
    }, (payload) => onInsert(payload.new as QuestNotification))
    .subscribe();

  return () => { void getSupabaseClient().removeChannel(channel); };
}
