export type PageId = 'home' | 'quests' | 'polls' | 'moments' | 'more' | 'journal';

export type CharacterSpecies = 'cat' | 'corgi';

export type CharacterPose =
  | 'front'
  | 'threeQuarter'
  | 'side'
  | 'celebrating'
  | 'sad'
  | 'surprised'
  | 'sleeping';

export type ParticipantStatus =
  | 'Available'
  | 'At work'
  | 'Eating dinner'
  | 'Taking a break'
  | 'Out for a walk'
  | 'Do not disturb'
  | 'Sleeping';

export type IslandAmbience = 'day' | 'sunset' | 'night';

export interface StatusSchedule {
  status: ParticipantStatus;
  days: number[];
  startTime: string;
  endTime: string;
}

export interface ParticipantPreview {
  id: string;
  displayName: string;
  relationship: string;
  species: CharacterSpecies;
  pose: CharacterPose;
  timeZone: string;
  morningTime: string;
  bedtime: string;
  status: ParticipantStatus;
  statusNote: string;
  schedules: StatusSchedule[];
}

export interface AccountProfile {
  id: string;
  display_name: string;
  first_name: string;
  character_species: CharacterSpecies;
  time_zone: string;
  morning_prompt_time: string;
  bedtime_prompt_time: string;
  morning_time: string;
  bedtime: string;
  status: ParticipantStatus;
  status_note: string;
  onboarding_completed_at: string | null;
}

export interface WorldMemberProfile {
  id: string;
  display_name: string;
  first_name: string;
  character_species: CharacterSpecies;
  time_zone: string;
  morning_time: string;
  bedtime: string;
  status: ParticipantStatus;
  status_note: string;
  schedules: StatusSchedule[];
}

export interface WorldSnapshot {
  id: string;
  name: string;
  members: WorldMemberProfile[];
}

export interface JournalEntryPreview {
  id: string;
  type: 'Little Moment' | 'Quest' | 'Poll';
  title: string;
  dateLabel: string;
}