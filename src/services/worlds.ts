import { getSupabaseClient } from '../lib/supabase';
import type { StatusSchedule, WorldMemberProfile, WorldSnapshot } from '../types';

export async function getWorldSnapshot(userId: string): Promise<WorldSnapshot | null> {
  const client = getSupabaseClient();
  const { data: membership, error: membershipError } = await client
    .from('world_members')
    .select('world_id')
    .eq('user_id', userId)
    .is('left_at', null)
    .maybeSingle();

  if (membershipError) throw membershipError;
  if (!membership) return null;

  const [worldResult, membersResult] = await Promise.all([
    client.from('worlds').select('id, name').eq('id', membership.world_id).maybeSingle(),
    client.from('world_members').select('user_id').eq('world_id', membership.world_id).is('left_at', null),
  ]);

  if (worldResult.error) throw worldResult.error;
  if (membersResult.error) throw membersResult.error;
  if (!worldResult.data) return null;

  const memberIds = (membersResult.data ?? []).map(({ user_id }) => user_id);
  const [profilesResult, schedulesResult] = await Promise.all([
    client.from('profiles')
      .select('id, display_name, first_name, character_species, time_zone, morning_time, bedtime, status, status_note')
      .in('id', memberIds),
    client.from('status_schedules')
      .select('user_id, status, days_of_week, start_time, end_time, position')
      .in('user_id', memberIds)
      .eq('enabled', true)
      .order('position', { ascending: true }),
  ]);

  if (profilesResult.error) throw profilesResult.error;
  if (schedulesResult.error) throw schedulesResult.error;

  const schedulesByUser = new Map<string, StatusSchedule[]>();
  for (const schedule of schedulesResult.data ?? []) {
    const userSchedules = schedulesByUser.get(schedule.user_id) ?? [];
    userSchedules.push({
      status: schedule.status as StatusSchedule['status'],
      days: schedule.days_of_week,
      startTime: schedule.start_time.slice(0, 5),
      endTime: schedule.end_time.slice(0, 5),
    });
    schedulesByUser.set(schedule.user_id, userSchedules);
  }

  return {
    id: worldResult.data.id,
    name: worldResult.data.name,
    members: (profilesResult.data ?? []).map((member) => ({
      ...member,
      schedules: schedulesByUser.get(member.id) ?? [],
    })) as WorldMemberProfile[],
  };
}

export async function createWorld(name = 'Cloudberry Island'): Promise<string> {
  const { data, error } = await getSupabaseClient().rpc('create_world', { p_name: name });
  if (error) throw error;
  return data as string;
}

export async function renameWorld(worldId: string, name: string): Promise<void> {
  const normalizedName = name.trim();
  if (!normalizedName || normalizedName.length > 60) {
    throw new Error('Island name must be between 1 and 60 characters.');
  }

  const { error } = await getSupabaseClient().rpc('rename_world', {
    p_world_id: worldId,
    p_name: normalizedName,
  });
  if (error) throw error;
}

export function subscribeToWorldNameChanges(worldId: string, onChange: (name: string) => void) {
  const channel = getSupabaseClient()
    .channel(`world-name-${worldId}`)
    .on('postgres_changes', {
      event: 'UPDATE',
      schema: 'public',
      table: 'worlds',
      filter: `id=eq.${worldId}`,
    }, (payload) => onChange((payload.new as { name: string }).name))
    .subscribe();

  return () => { void getSupabaseClient().removeChannel(channel); };
}

export async function createWorldInvite(worldId: string): Promise<string> {
  const { data, error } = await getSupabaseClient().rpc('create_world_invite', { p_world_id: worldId });
  if (error) throw error;
  return data as string;
}

export async function acceptWorldInvite(code: string): Promise<string> {
  const { data, error } = await getSupabaseClient().rpc('accept_world_invite', { p_code: code.trim().toUpperCase() });
  if (error) throw error;
  return data as string;
}

export async function unlinkCurrentWorld(): Promise<void> {
  const { error } = await getSupabaseClient().rpc('unlink_current_world');
  if (error) throw error;
}
