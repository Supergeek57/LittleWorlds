import { listWorldPolls } from './polls';
import { listWorldQuests } from './quests';
import { listMyMoments } from './moments';

export type JournalEntryType = 'Little Moment' | 'Quest' | 'Poll';

export interface JournalEntry {
  id: string;
  type: JournalEntryType;
  title: string;
  detail: string;
  occurredAt: string;
  byline: string;
}

export async function listJournalEntries(worldId: string, userId: string): Promise<JournalEntry[]> {
  const [quests, polls, moments] = await Promise.all([
    listWorldQuests(worldId),
    listWorldPolls(worldId, userId),
    listMyMoments(userId),
  ]);

  const questEntries = quests
    .filter((quest) => quest.completed_at)
    .map((quest): JournalEntry => ({
      id: `quest-${quest.id}`,
      type: 'Quest',
      title: quest.title,
      detail: quest.description,
      occurredAt: quest.completed_at!,
      byline: 'COMPLETED QUEST',
    }));

  const pollEntries = polls
    .filter((poll) => poll.status === 'closed')
    .map((poll): JournalEntry => {
      const results = poll.options.map((option) => {
        const count = poll.votes.filter((vote) => vote.option_id === option.id).length;
        return `${option.label} · ${count} ${count === 1 ? 'vote' : 'votes'}`;
      }).join(' / ');
      return {
        id: `poll-${poll.id}`,
        type: 'Poll',
        title: poll.question,
        detail: results,
        occurredAt: poll.closed_at ?? poll.created_at,
        byline: 'POLL RESULTS',
      };
    });

  const momentEntries = moments
    .filter((moment) => moment.delivered_at)
    .map((moment): JournalEntry => ({
      id: `moment-${moment.id}`,
      type: 'Little Moment',
      title: moment.prompt_text,
      detail: moment.response_text,
      occurredAt: moment.delivered_at!,
      byline: moment.sender_id === userId ? 'YOUR LITTLE MOMENT' : 'FROM YOUR PERSON',
    }));

  return [...questEntries, ...pollEntries, ...momentEntries]
    .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt));
}
