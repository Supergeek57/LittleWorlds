import { getSupabaseClient } from '../lib/supabase';
import type { AccountProfile, CharacterSpecies } from '../types';

const profileFields = 'id, display_name, character_species, time_zone, morning_time, bedtime, status, status_note, onboarding_completed_at';

export interface OnboardingProfileInput {
  displayName: string;
  species: CharacterSpecies;
  timeZone: string;
  morningTime: string;
  bedtime: string;
}

export async function getProfile(userId: string): Promise<AccountProfile | null> {
  const { data, error } = await getSupabaseClient()
    .from('profiles')
    .select(profileFields)
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;
  return data as AccountProfile | null;
}

export async function saveOnboardingProfile(userId: string, input: OnboardingProfileInput): Promise<AccountProfile> {
  const { data, error } = await getSupabaseClient()
    .from('profiles')
    .upsert({
      id: userId,
      display_name: input.displayName.trim(),
      character_species: input.species,
      time_zone: input.timeZone,
      morning_time: input.morningTime,
      bedtime: input.bedtime,
      onboarding_completed_at: new Date().toISOString(),
    }, { onConflict: 'id' })
    .select(profileFields)
    .single();

  if (error) throw error;
  return data as AccountProfile;
}
