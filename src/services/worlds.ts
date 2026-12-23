import { getSupabaseClient } from '../lib/supabase';
import type { WorldMemberProfile, WorldSnapshot } from '../types';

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
  const { data: profiles, error: profilesError } = await client
    .from('profiles')
    .select('id, display_name, character_species, time_zone, morning_time, bedtime, status, status_note')
    .in('id', memberIds);

  if (profilesError) throw profilesError;

  return {
    id: worldResult.data.id,
    name: worldResult.data.name,
    members: (profiles ?? []) as WorldMemberProfile[],
  };
}

export async function createWorld(name = 'Cloudberry Island'): Promise<string> {
  const { data, error } = await getSupabaseClient().rpc('create_world', { p_name: name });
  if (error) throw error;
  return data as string;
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
