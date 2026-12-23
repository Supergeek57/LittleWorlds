import type { JournalEntryPreview, ParticipantPreview, QuestPreview } from './types';

export const participants: ParticipantPreview[] = [
  {
    id: 'miso',
    displayName: 'Miso',
    relationship: 'You',
    species: 'corgi',
    pose: 'front',
    timeZone: 'America/Los_Angeles',
    morningTime: '08:00',
    bedtime: '21:00',
    status: 'Available',
    statusNote: 'On the island',
    schedule: { status: 'At work', days: [1, 2, 3, 4, 5], startTime: '09:00', endTime: '18:00' },
  },
  {
    id: 'juniper',
    displayName: 'Juniper',
    relationship: 'Your person',
    species: 'cat',
    pose: 'threeQuarter',
    timeZone: 'America/New_York',
    morningTime: '07:30',
    bedtime: '22:30',
    status: 'Available',
    statusNote: 'Reading in the sun',
    schedule: null,
  },
];

export const quests: QuestPreview[] = [
  { id: 'walk', title: 'Plan our next trip', description: 'Dream big and pick a place.', category: 'Special', scope: 'Shared', dueLabel: 'Whenever', completed: false },
  { id: 'recipe', title: 'Try a new coffee shop', description: 'Find a cozy cafe nearby.', category: 'Daily', scope: 'Personal', dueLabel: 'Today', completed: false },
  { id: 'plants', title: 'Water the plants', description: 'Keep our island blooming.', category: 'Daily', scope: 'Shared', dueLabel: 'Today', completed: false },
  { id: 'photo', title: 'Take a weekend photo', description: 'Capture one little moment.', category: 'Weekly', scope: 'Personal', dueLabel: 'By Sunday', completed: true },
];

export const journalEntries: JournalEntryPreview[] = [
  { id: 'moment-1', type: 'Little Moment', title: 'Something that made us laugh', dateLabel: 'Yesterday' },
  { id: 'quest-1', type: 'Quest', title: 'Make Sunday pancakes together', dateLabel: 'Sunday' },
  { id: 'poll-1', type: 'Poll', title: 'Next movie night', dateLabel: 'Saturday' },
];

export const samplePoll = {
  question: 'Crunchy cookies or chewy cookies?',
  options: ['Crunchy', 'Chewy'],
  votesLabel: 'Waiting for one more vote',
};

export const pastPoll = {
  question: 'Beach or mountains?',
  options: [
    { label: 'Beach', percentage: 60 },
    { label: 'Mountains', percentage: 40 },
  ],
};

export const dailyPrompt = "What's one small thing you're looking forward to today?";

export const bedtimePrompt = 'What felt like home today?';