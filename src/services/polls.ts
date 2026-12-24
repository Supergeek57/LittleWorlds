import { getSupabaseClient } from '../lib/supabase';
import type { PollOptionIconName } from '../components/PollOptionIcon';

export interface PollOption {
  id: string;
  poll_id: string;
  label: string;
  position: number;
  icon: PollOptionIconName;
}

export interface PollVote {
  poll_id: string;
  option_id: string;
  voter_id: string;
}

interface PollStatus {
  poll_id: string;
  partner_has_voted: boolean;
}

export interface PollRecord {
  id: string;
  world_id: string;
  created_by: string;
  question: string;
  status: 'active' | 'closed';
  created_at: string;
  closed_at: string | null;
  options: PollOption[];
  votes: PollVote[];
  myVoteOptionId: string | null;
  partnerHasVoted: boolean;
}

export type PollOutcome = 'same' | 'different';

export async function listWorldPolls(worldId: string, userId: string): Promise<PollRecord[]> {
  const client = getSupabaseClient();
  const { data: polls, error: pollsError } = await client
    .from('polls')
    .select('id, world_id, created_by, question, status, created_at, closed_at')
    .eq('world_id', worldId)
    .order('created_at', { ascending: false });
  if (pollsError) throw pollsError;
  if (!polls?.length) return [];

  const pollIds = polls.map(({ id }) => id);
  const [{ data: options, error: optionsError }, { data: votes, error: votesError }, { data: statuses, error: statusesError }] = await Promise.all([
    client.from('poll_options').select('id, poll_id, label, position, icon').in('poll_id', pollIds).order('position'),
    client.from('poll_votes').select('poll_id, option_id, voter_id').in('poll_id', pollIds),
    client.rpc('get_own_poll_statuses', { p_world_id: worldId }),
  ]);
  if (optionsError) throw optionsError;
  if (votesError) throw votesError;
  if (statusesError) throw statusesError;
  const pollStatuses = (statuses ?? []) as PollStatus[];

  return polls.map((poll) => {
    const pollOptions = (options ?? []).filter((option) => option.poll_id === poll.id) as PollOption[];
    const pollVotes = (votes ?? []).filter((vote) => vote.poll_id === poll.id) as PollVote[];
    return {
      ...poll,
      options: pollOptions,
      votes: pollVotes,
      myVoteOptionId: pollVotes.find((vote) => vote.voter_id === userId)?.option_id ?? null,
      partnerHasVoted: pollStatuses.some((status) => status.poll_id === poll.id && status.partner_has_voted),
    } as PollRecord;
  });
}

export async function createPoll(worldId: string, question: string, options: string[], icons: PollOptionIconName[]): Promise<string> {
  const { data, error } = await getSupabaseClient().rpc('create_poll', {
    p_world_id: worldId,
    p_question: question.trim(),
    p_options: options.map((option) => option.trim()),
    p_icons: icons,
  });
  if (error) throw error;
  return data as string;
}

export async function castPollVote(pollId: string, optionId: string): Promise<void> {
  const { error } = await getSupabaseClient().rpc('cast_poll_vote', {
    p_poll_id: pollId,
    p_option_id: optionId,
  });
  if (error) throw error;
}

export async function getPollOutcome(pollId: string): Promise<PollOutcome | null> {
  const client = getSupabaseClient();
  const { data: poll, error: pollError } = await client
    .from('polls')
    .select('status')
    .eq('id', pollId)
    .maybeSingle();
  if (pollError) throw pollError;
  if (!poll || poll.status !== 'closed') return null;

  const { data: votes, error: votesError } = await client
    .from('poll_votes')
    .select('option_id')
    .eq('poll_id', pollId);
  if (votesError) throw votesError;
  if (votes?.length !== 2) return null;
  return votes[0].option_id === votes[1].option_id ? 'same' : 'different';
}

export function subscribeToPollChanges(worldId: string, userId: string, onChange: () => void) {
  const channel = getSupabaseClient()
    .channel(`world-polls-${worldId}`)
    .on('postgres_changes', {
      event: '*', schema: 'public', table: 'polls', filter: `world_id=eq.${worldId}`,
    }, onChange)
    .on('postgres_changes', {
      event: 'INSERT', schema: 'public', table: 'poll_votes',
    }, onChange)
    .on('postgres_changes', {
      event: 'INSERT', schema: 'public', table: 'user_notifications', filter: `user_id=eq.${userId}`,
    }, onChange)
    .subscribe();

  return () => { void getSupabaseClient().removeChannel(channel); };
}
