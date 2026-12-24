import { useEffect, useState } from 'react';
import { Plus, Vote } from 'lucide-react';
import { PollComposer } from './PollComposer';
import { PollOptionIcon } from './PollOptionIcon';
import { Character } from './Character';
import { castPollVote, createPoll, listWorldPolls, subscribeToPollChanges, type PollRecord } from '../services/polls';
import type { PollOutcome } from '../services/polls';
import type { AccountProfile, WorldSnapshot } from '../types';
import { formatPetAndPersonName } from '../services/personNames';

interface PollsPageProps {
  profile?: AccountProfile;
  world?: WorldSnapshot;
  pollOutcome?: { pollId: string; outcome: PollOutcome } | null;
}

function formatPollDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function PollsPage({ profile, world, pollOutcome }: PollsPageProps) {
  const [polls, setPolls] = useState<PollRecord[]>([]);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [busyPollId, setBusyPollId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!profile || !world) return;
    let active = true;
    const refresh = async () => {
      try {
        const nextPolls = await listWorldPolls(world.id, profile.id);
        if (active) {
          setPolls(nextPolls);
          setError('');
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load polls.');
      } finally {
        if (active) setLoading(false);
      }
    };
    setLoading(true);
    void refresh();
    const unsubscribe = subscribeToPollChanges(world.id, profile.id, () => { void refresh(); });
    return () => { active = false; unsubscribe(); };
  }, [profile?.id, world?.id]);

  async function handleCreate(question: string, options: string[], icons: Parameters<typeof createPoll>[3]) {
    if (!world || !profile) return;
    await createPoll(world.id, question, options, icons);
    setPolls(await listWorldPolls(world.id, profile.id));
  }

  async function handleVote(poll: PollRecord) {
    const optionId = selectedOptions[poll.id] ?? poll.myVoteOptionId;
    if (!optionId || !profile || !world) return;
    setBusyPollId(poll.id);
    setError('');
    try {
      await castPollVote(poll.id, optionId);
      setPolls(await listWorldPolls(world.id, profile.id));
    } catch (voteError) {
      setError(voteError instanceof Error ? voteError.message : 'Could not save your vote.');
    } finally {
      setBusyPollId(null);
    }
  }

  const activePolls = polls.filter((poll) => poll.status === 'active');
  const completedPolls = polls.filter((poll) => poll.status === 'closed');
  const reactionPoll = completedPolls.find((poll) => poll.id === pollOutcome?.pollId);
  const partner = world?.members.find((member) => member.id !== profile?.id);
  const personLabel = profile ? formatPetAndPersonName(profile.display_name, profile.first_name) : 'Your person';
  const partnerLabel = partner ? formatPetAndPersonName(partner.display_name, partner.first_name) : 'your person';

  return (
    <div className="standard-page polls-page">
      <header className="page-heading">
        <div><h1>Polls</h1><p className="page-subtitle">Little decisions, made together.</p></div>
        {profile && world && <button className="icon-action" type="button" aria-label="Create a poll" onClick={() => setComposerOpen(true)}><Plus size={19} /></button>}
      </header>
      {error && <p className="auth-error" role="alert">{error}</p>}
      {loading && <p className="feature-loading" aria-live="polite">Gathering your polls…</p>}
      {!profile || !world ? (
        <p className="list-empty">Connect your account to a shared world to create and vote in polls.</p>
      ) : (
        <>
          <section className="list-section">
            <div className="section-label-row"><h2>Open polls</h2><span className="section-count">{activePolls.length}</span></div>
            {activePolls.map((poll) => {
              const selectedOption = selectedOptions[poll.id] ?? poll.myVoteOptionId ?? '';
              const hasVoted = Boolean(poll.myVoteOptionId);
              return (
                <article className="poll-live-card" key={poll.id}>
                  <div className="poll-live-meta"><span className="poll-live-state">OPEN</span><time>{formatPollDate(poll.created_at)}</time></div>
                  <h2>{poll.question}</h2>
                  <div className="poll-answer-list" role="group" aria-label={`Answers for ${poll.question}`}>
                    {poll.options.map((option, index) => (
                      <button className={`poll-answer ${selectedOption === option.id ? 'is-selected' : ''}`} type="button" key={option.id} aria-pressed={selectedOption === option.id} onClick={() => setSelectedOptions((current) => ({ ...current, [poll.id]: option.id }))}>
                        <span className={`poll-answer-icon tone-${index % 4}`}><PollOptionIcon name={option.icon} /></span><span>{option.label}</span><span className="option-radio" />
                      </button>
                    ))}
                  </div>
                  <div className="poll-live-footer">
                    <p>{poll.partnerHasVoted ? `${partnerLabel} has voted. Your choice will reveal the results.` : hasVoted ? `Your vote is private until ${partnerLabel} votes.` : 'Results stay private until both of you vote.'}</p>
                    <button className="poll-submit-button" type="button" disabled={!selectedOption || busyPollId === poll.id} onClick={() => void handleVote(poll)}>{busyPollId === poll.id ? 'Saving…' : hasVoted ? 'Update vote' : 'Vote'}</button>
                  </div>
                </article>
              );
            })}
            {activePolls.length === 0 && !loading && <p className="list-empty">No open polls. Start a little decision together.</p>}
          </section>

          <section className="list-section completed-section">
            <div className="section-label-row"><h2>Past polls</h2><span className="section-count">{completedPolls.length}</span></div>
            {pollOutcome && reactionPoll && profile && partner && (
              <div className={`poll-outcome-reaction is-${pollOutcome.outcome}`} role="status" aria-live="polite">
                <Character species={profile.character_species} pose={pollOutcome.outcome === 'same' ? 'celebrating' : 'surprised'} label={`${personLabel}, ${pollOutcome.outcome === 'same' ? 'celebrating' : 'surprised'}`} />
                <strong>{pollOutcome.outcome === 'same' ? 'Same pick!' : 'Different picks!'}</strong>
                <Character species={partner.character_species} pose={pollOutcome.outcome === 'same' ? 'celebrating' : 'surprised'} label={`${partnerLabel}, ${pollOutcome.outcome === 'same' ? 'celebrating' : 'surprised'}`} />
              </div>
            )}
            {completedPolls.map((poll) => {
              const totalVotes = poll.votes.length;
              return (
                <article className="poll-history-card" key={poll.id}>
                  <div className="past-poll-heading"><span className="past-poll-icon"><Vote size={20} /></span><span><strong>{poll.question}</strong><small>Both voted · {formatPollDate(poll.closed_at ?? poll.created_at)}</small></span></div>
                  {poll.options.map((option) => {
                    const optionVotes = poll.votes.filter((vote) => vote.option_id === option.id);
                    const count = optionVotes.length;
                    const voteShare = totalVotes ? (count / totalVotes) * 100 : 0;
                    return (
                      <div className="result-row" key={option.id}>
                        <div className="poll-result-label">
                          <span className={`poll-answer-icon tone-${option.position % 4}`}><PollOptionIcon name={option.icon} size={16} /></span>
                          <span className="poll-result-copy">
                            <strong>{option.label}</strong>
                            <span className="poll-voter-list">
                              {optionVotes.map((vote) => {
                                const voter = world.members.find((member) => member.id === vote.voter_id);
                                if (!voter) return null;
                                return (
                                  <span className="poll-voter" key={vote.voter_id} aria-label={`${formatPetAndPersonName(voter.display_name, voter.first_name)} voted for ${option.label}`}>
                                    <Character species={voter.character_species} pose={voter.character_species === 'cat' ? 'threeQuarter' : 'front'} label="" />
                                    <small>{formatPetAndPersonName(voter.display_name, voter.first_name)}</small>
                                  </span>
                                );
                              })}
                            </span>
                          </span>
                        </div>
                        <span className="result-track"><i style={{ width: `${voteShare}%` }} /></span>
                        <strong className="poll-vote-count">{count} {count === 1 ? 'vote' : 'votes'}</strong>
                      </div>
                    );
                  })}
                </article>
              );
            })}
            {completedPolls.length === 0 && !loading && <p className="list-empty">Completed polls and their results will live here.</p>}
          </section>
        </>
      )}
      {profile && world && <button className="feature-create-button" type="button" onClick={() => setComposerOpen(true)}><Plus size={18} /> Create a poll</button>}
      {composerOpen && <PollComposer onClose={() => setComposerOpen(false)} onCreate={handleCreate} />}
    </div>
  );
}
