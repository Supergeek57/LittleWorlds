import { getSupabaseClient } from '../lib/supabase';
import type { AccountProfile, CharacterSpecies, ParticipantStatus, StatusSchedule } from '../types';

const profileFields = 'id, display_name, first_name, character_species, time_zone, morning_prompt_time, bedtime_prompt_time, morning_time, bedtime, status, status_note, onboarding_completed_at';

export interface OnboardingProfileInput {
  firstName: string;
  petName: string;
  species: CharacterSpecies;
  timeZone: string;
  morningPromptTime: string;
  bedtimePromptTime: string;
  morningTime: string;
  bedtime: string;
}

export interface SaveParticipantStatusInput {
  status: ParticipantStatus;
  statusNote: string;
  schedules: StatusSchedule[];
}

export interface AccountSettingsInput {
  firstName: string;
  petName: string;
  timeZone: string;
  morningPromptTime: string;
  bedtimePromptTime: string;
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
  const firstName = input.firstName.trim();
  const petName = input.petName.trim();
  if (!firstName || firstName.length > 60) throw new Error('First name must be between 1 and 60 characters.');
  if (!petName || petName.length > 60) throw new Error('Pet name must be between 1 and 60 characters.');

  const { data, error } = await getSupabaseClient()
    .from('profiles')
    .upsert({
      id: userId,
      display_name: petName,
      first_name: firstName,
      character_species: input.species,
      time_zone: input.timeZone,
      morning_prompt_time: input.morningPromptTime,
      bedtime_prompt_time: input.bedtimePromptTime,
      morning_time: input.morningTime,
      bedtime: input.bedtime,
      onboarding_completed_at: new Date().toISOString(),
    }, { onConflict: 'id' })
    .select(profileFields)
    .single();

  if (error) throw error;
  return data as AccountProfile;
}

export async function saveParticipantStatus(input: SaveParticipantStatusInput): Promise<void> {
  const { error } = await getSupabaseClient().rpc('save_own_status_and_schedules', {
    p_status: input.status,
    p_status_note: input.statusNote,
    p_schedules: input.schedules.map((schedule) => ({
      status: schedule.status,
      days: schedule.days,
      start_time: schedule.startTime,
      end_time: schedule.endTime,
    })),
  });

  if (error) throw error;
}

export async function saveAccountSettings(userId: string, input: AccountSettingsInput): Promise<AccountProfile> {
  const firstName = input.firstName.trim();
  const petName = input.petName.trim();
  if (!petName || petName.length > 60) throw new Error('Pet name must be between 1 and 60 characters.');
  if (firstName.length > 60) throw new Error('First name must be 60 characters or fewer.');

  try {
    new Intl.DateTimeFormat('en-US', { timeZone: input.timeZone }).format(new Date());
  } catch {
    throw new Error('Choose a valid time zone.');
  }

  const { data, error } = await getSupabaseClient()
    .from('profiles')
    .update({
      display_name: petName,
      first_name: firstName,
      time_zone: input.timeZone,
      morning_prompt_time: input.morningPromptTime,
      bedtime_prompt_time: input.bedtimePromptTime,
      morning_time: input.morningTime,
      bedtime: input.bedtime,
    })
    .eq('id', userId)
    .select(profileFields)
    .single();

  if (error) throw error;
  return data as AccountProfile;
}

export async function saveCharacterSpecies(userId: string, species: CharacterSpecies): Promise<AccountProfile> {
  const { data, error } = await getSupabaseClient()
    .from('profiles')
    .update({ character_species: species })
    .eq('id', userId)
    .select(profileFields)
    .single();

  if (error) throw error;
  return data as AccountProfile;
}
