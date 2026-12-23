import type { JournalEntryPreview, ParticipantPreview, QuestPreview } from './types';

export const participants: ParticipantPreview[] = [
  {
    id: 'miso',
    displayName: 'Miso',
    relationship: 'You',
    species: 'corgi',
    pose: 'front',
    timeZone: 'America/Los_Angeles',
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
    status: 'Available',
    statusNote: 'Reading in the sun',
    schedule: null,
  },
];

export const quests: QuestPreview[] = [
  { id: 'walk', title: 'Take the long way home', category: 'Daily', dueLabel: 'Today', completed: false },
  { id: 'recipe', title: 'Try the cloudberry toast recipe', category: 'Weekly', dueLabel: 'By Sunday', completed: false },
  { id: 'photo', title: 'Make a tiny photo album', category: 'Special', dueLabel: 'Whenever', completed: true },
];

export const journalEntries: JournalEntryPreview[] = [
  { id: 'moment-1', type: 'Little Moment', title: 'Something that made us laugh', dateLabel: 'Yesterday' },
  { id: 'quest-1', type: 'Quest', title: 'Make Sunday pancakes together', dateLabel: 'Sunday' },
  { id: 'poll-1', type: 'Poll', title: 'Next movie night', dateLabel: 'Saturday' },
];

export const samplePoll = {
  question: 'Where should our next slow morning be?',
  options: ['At the little cafe', 'Under the blankets'],
  votesLabel: 'Waiting for one more vote',
};

export const dailyPrompt = "What's one small thing you're looking forward to today?";

export const bedtimePrompt = 'What felt like home today?';