export type PageId = 'home' | 'quests' | 'polls' | 'moments' | 'more';

export type CharacterSpecies = 'cat' | 'corgi';

export type CharacterPose =
  | 'front'
  | 'threeQuarter'
  | 'side'
  | 'celebrating'
  | 'sad'
  | 'surprised'
  | 'sleeping';

export interface QuestPreview {
  id: string;
  title: string;
  category: 'Daily' | 'Weekly' | 'Special';
  dueLabel: string;
  completed: boolean;
}

export interface JournalEntryPreview {
  id: string;
  type: 'Little Moment' | 'Quest' | 'Poll';
  title: string;
  dateLabel: string;
}