import { getSupabaseClient } from '../lib/supabase';

export interface WorldStreak {
  currentStreak: number;
  activityWeek: boolean[];
}

export async function getWorldStreak(worldId: string): Promise<WorldStreak> {
  const { data, error } = await getSupabaseClient().rpc('get_world_streak', {
    p_world_id: worldId,
  });
  if (error) throw error;

  const result = data?.[0] as { current_streak: number; activity_week: boolean[] } | undefined;
  return {
    currentStreak: result?.current_streak ?? 0,
    activityWeek: result?.activity_week ?? Array.from({ length: 7 }, () => false),
  };
}

export function subscribeToWorldStreak(worldId: string, onChange: () => void) {
  const channel = getSupabaseClient()
    .channel(`world-streak-${worldId}`)
    .on('postgres_changes', {
      event: 'UPDATE', schema: 'public', table: 'quests', filter: `world_id=eq.${worldId}`,
    }, onChange)
    .on('postgres_changes', {
      event: 'UPDATE', schema: 'public', table: 'polls', filter: `world_id=eq.${worldId}`,
    }, onChange)
    .on('postgres_changes', {
      event: 'UPDATE', schema: 'public', table: 'moments', filter: `world_id=eq.${worldId}`,
    }, onChange)
    .subscribe();

  return () => { void getSupabaseClient().removeChannel(channel); };
}
