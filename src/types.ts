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
  schedule: StatusSchedule | null;
}

export interface AccountProfile {
  id: string;
  display_name: string;
  character_species: CharacterSpecies;
  time_zone: string;
  morning_time: string;
  bedtime: string;
  status: ParticipantStatus;
  status_note: string;
  onboarding_completed_at: string | null;
}

export interface WorldMemberProfile {
  id: string;
  display_name: string;
  character_species: CharacterSpecies;
  time_zone: string;
  morning_time: string;
  bedtime: string;
  status: ParticipantStatus;
  status_note: string;
}

export interface WorldSnapshot {
  id: string;
  name: string;
  members: WorldMemberProfile[];
}

export interface QuestPreview {
  id: string;
  title: string;
  description: string;
  category: 'Daily' | 'Weekly' | 'Special';
  scope: 'Shared' | 'Personal';
  dueLabel: string;
  completed: boolean;
}

export interface JournalEntryPreview {
  id: string;
  type: 'Little Moment' | 'Quest' | 'Poll';
  title: string;
  dateLabel: string;
}