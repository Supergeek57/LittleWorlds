import { useEffect, useState, type FormEvent } from 'react';
import { ChevronRight, Heart, Moon, Plus, Sun, X } from 'lucide-react';
import { MomentComposer } from './MomentComposer';
import { addSharedPrompt, listAvailableMomentPrompts, listMyMoments, listPromptCatalog, markMomentRead, submitMomentResponse, subscribeToMomentChanges, subscribeToPromptCatalog, type MomentKind, type MomentRecord, type PromptTemplateRecord, type ScheduledMomentPrompt } from '../services/moments';
import type { AccountProfile, WorldSnapshot } from '../types';

interface MomentsPageProps {
  profile?: AccountProfile;
  world?: WorldSnapshot;
  onOpenJournal: () => void;
}

function formatMomentDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatDeliveryTime(value: string | null) {
  if (!value) return 'bedtime';
  return new Date(value).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function MomentsPage({ profile, world, onOpenJournal }: MomentsPageProps) {
  const [tab, setTab] = useState<'today' | 'past'>('today');
  const [prompts, setPrompts] = useState<ScheduledMomentPrompt[]>([]);
  const [catalog, setCatalog] = useState<PromptTemplateRecord[]>([]);
  const [moments, setMoments] = useState<MomentRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [answering, setAnswering] = useState<ScheduledMomentPrompt | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [newPromptKind, setNewPromptKind] = useState<MomentKind>('morning');
  const [newPromptText, setNewPromptText] = useState('');
  const [savingPrompt, setSavingPrompt] = useState(false);

  useEffect(() => {
    if (!profile || !world) return;
    let active = true;
    const refresh = async () => {
      try {
        const [nextPrompts, nextMoments, nextCatalog] = await Promise.all([
          listAvailableMomentPrompts(profile.id, profile.time_zone),
          listMyMoments(profile.id),
          listPromptCatalog(world.id),
        ]);
        if (active) {
          setPrompts(nextPrompts);
          setMoments(nextMoments);
          setCatalog(nextCatalog);
          setError('');
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load Little Moments.');
      } finally {
        if (active) setLoading(false);
      }
    };
    setLoading(true);
    void refresh();
    const unsubscribe = subscribeToMomentChanges(profile.id, () => { void refresh(); });
    const unsubscribeCatalog = subscribeToPromptCatalog(world.id, () => { void refresh(); });
    return () => { active = false; unsubscribe(); unsubscribeCatalog(); };
  }, [profile?.id, profile?.time_zone, world?.id]);

  const partner = world?.members.find((member) => member.id !== profile?.id);
  const receivedMoments = moments.filter((moment) => moment.recipient_id === profile?.id && moment.delivered_at);
  const sentMoments = moments.filter((moment) => moment.sender_id === profile?.id);

  async function handleAnswer(prompt: ScheduledMomentPrompt, response: string) {
    await submitMomentResponse(prompt.notificationId, response);
    setAnswering(null);
    setMessage(prompt.kind === 'night'
      ? `Saved for ${partner?.display_name ?? 'your person'}’s bedtime.`
      : `Saved for ${partner?.display_name ?? 'your person'}’s morning.`);
    const [nextPrompts, nextMoments] = await Promise.all([
      listAvailableMomentPrompts(profile!.id, profile!.time_zone),
      listMyMoments(profile!.id),
    ]);
    setPrompts(nextPrompts);
    setMoments(nextMoments);
  }

  async function handleAddPrompt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!world || !newPromptText.trim()) return;
    setSavingPrompt(true);
    setError('');
    setMessage('');
    try {
      await addSharedPrompt(newPromptKind, newPromptText);
      setCatalog(await listPromptCatalog(world.id));
      setNewPromptText('');
      setMessage('Added to your shared library. It can be selected for future prompts.');
    } catch (addError) {
      setError(addError instanceof Error ? addError.message : 'Could not add this prompt.');
    } finally {
      setSavingPrompt(false);
    }
  }

  async function handleRead(moment: MomentRecord) {
    if (moment.read_at) return;
    try {
      await markMomentRead(moment.id);
      setMoments((current) => current.map((item) => item.id === moment.id ? { ...item, read_at: new Date().toISOString() } : item));
    } catch (readError) {
      setError(readError instanceof Error ? readError.message : 'Could not update this moment.');
    }
  }

  return (
    <div className="standard-page moments-page">
      <header className="page-heading">
        <div><h1>Little Moments</h1><p className="page-subtitle">Small questions. Big connection.</p></div>
        {profile && world && <button className="prompt-library-action" type="button" onClick={() => setLibraryOpen(true)}><Plus size={17} /> Shared prompts</button>}
      </header>
      <div className="filter-row segmented-filters" role="tablist" aria-label="Little Moments views">
        <button className={`filter-chip ${tab === 'today' ? 'selected' : ''}`} type="button" role="tab" aria-selected={tab === 'today'} onClick={() => { setTab('today'); setMessage(''); }}>For today</button>
        <button className={`filter-chip ${tab === 'past' ? 'selected' : ''}`} type="button" role="tab" aria-selected={tab === 'past'} onClick={() => { setTab('past'); setMessage(''); }}>Past moments</button>
      </div>
      {error && <p className="auth-error" role="alert">{error}</p>}
      {message && <p className="settings-success" role="status">{message}</p>}
      {loading && <p className="feature-loading" aria-live="polite">Opening the mailbox…</p>}
      {!profile || !world ? (
        <p className="list-empty">Connect your account to a shared world to exchange Little Moments.</p>
      ) : tab === 'today' ? (
        <>
          <section className="moment-prompts-section">
            <div className="section-label-row"><h2>Your prompts</h2><span className="section-count">{prompts.filter((prompt) => !prompt.answered).length} to answer</span></div>
            {prompts.map((prompt) => (
              <article className={`moment-live-card ${prompt.kind === 'night' ? 'is-night' : ''}`} key={prompt.notificationId}>
                <span className="moment-live-icon">{prompt.kind === 'night' ? <Moon size={23} /> : <Sun size={23} />}</span>
                <div className="moment-live-copy"><span className="prompt-kind">{prompt.kind === 'night' ? 'BEDTIME REFLECTION' : 'TOMORROW MORNING'}</span><strong>{prompt.prompt}</strong><small>{prompt.answered ? prompt.kind === 'night' ? `Your response is saved for ${partner?.display_name ?? 'your person'}’s bedtime.` : `Your response is saved for ${partner?.display_name ?? 'your person'}’s morning.` : prompt.kind === 'night' ? `Your person’s bedtime is ${partner?.bedtime.slice(0, 5) ?? 'set in Settings'}.` : `Your person’s morning prompt time is ${partner?.morning_time.slice(0, 5) ?? 'set in Settings'}.`}</small></div>
                {!prompt.answered && <button className="moment-answer-button" type="button" onClick={() => setAnswering(prompt)}>Answer</button>}
              </article>
            ))}
            {prompts.length === 0 && !loading && <p className="list-empty">Your next prompt will arrive at your saved morning or bedtime.</p>}
          </section>
          <section className="moment-prompts-section">
            <div className="section-label-row"><h2>In your mailbox</h2><span className="section-count">{receivedMoments.filter((moment) => !moment.read_at).length} new</span></div>
            {receivedMoments.slice(0, 5).map((moment) => (
              <button className={`received-moment-card ${moment.read_at ? '' : 'is-unread'}`} type="button" aria-label={`Read moment from ${partner?.display_name ?? 'your person'}: ${moment.prompt_text}`} key={moment.id} onClick={() => void handleRead(moment)}>
                <span className="past-moment-icon"><Heart size={18} /></span>
                <div><span className="prompt-kind">FROM {partner?.display_name.toUpperCase() ?? 'YOUR PERSON'}</span><strong>{moment.prompt_text}</strong><p>{moment.response_text}</p><small>{formatMomentDate(moment.delivered_at ?? moment.created_at)}</small></div>
                {!moment.read_at && <span className="unread-indicator" aria-label="Unread" />}
              </button>
            ))}
            {receivedMoments.length === 0 && !loading && <p className="list-empty">Nothing in the mailbox just yet.</p>}
          </section>
        </>
      ) : (
        <section className="past-moments-list">
          {[...receivedMoments, ...sentMoments].sort((left, right) => (right.delivered_at ?? right.created_at).localeCompare(left.delivered_at ?? left.created_at)).map((moment) => (
            <article className="past-moment-row journal-moment-row" key={moment.id}>
              <span className="past-moment-icon"><Heart size={18} /></span>
              <span><strong>{moment.prompt_text}</strong><small>{moment.sender_id === profile.id ? `You · ${moment.delivered_at ? `delivered ${formatMomentDate(moment.delivered_at)}` : `scheduled ${formatDeliveryTime(moment.scheduled_delivery_at)}`}` : `${partner?.display_name ?? 'Your person'} · ${formatMomentDate(moment.delivered_at ?? moment.created_at)}`}</small><small>{moment.response_text}</small></span>
              {!moment.delivered_at && <span className="pending-label">Waiting</span>}
              {moment.delivered_at && <ChevronRight size={17} />}
            </article>
          ))}
          {receivedMoments.length + sentMoments.length === 0 && !loading && <p className="list-empty">Shared moments will be saved here.</p>}
        </section>
      )}
      <button className="journal-entry-link" type="button" onClick={onOpenJournal}><span className="journal-icon"><Heart size={21} /></span><span><strong>Memory Journal</strong><small>See your shared story</small></span><ChevronRight size={19} /></button>
      {answering && partner && <MomentComposer prompt={answering} recipientName={partner.display_name} recipientMorningTime={partner.morning_time.slice(0, 5)} recipientBedtime={partner.bedtime.slice(0, 5)} onClose={() => setAnswering(null)} onSubmit={handleAnswer} />}
      {libraryOpen && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !savingPrompt) setLibraryOpen(false); }}>
          <section className="feature-dialog prompt-library-dialog" role="dialog" aria-modal="true" aria-labelledby="prompt-library-title">
            <header className="dialog-heading">
              <div><p className="auth-eyebrow">JUST FOR YOUR LITTLE WORLD</p><h2 id="prompt-library-title">Shared prompt library</h2></div>
              <button className="dialog-close" type="button" aria-label="Close prompt library" disabled={savingPrompt} onClick={() => setLibraryOpen(false)}><X size={19} /></button>
            </header>
            <p className="feature-form-note">Your additions are shared with {partner?.display_name ?? 'your person'} and can be selected for future morning or bedtime prompts.</p>
            <form className="auth-form prompt-library-form" onSubmit={(event) => void handleAddPrompt(event)}>
              <div className="prompt-kind-picker" role="group" aria-label="Prompt time of day">
                <button className={newPromptKind === 'morning' ? 'is-selected' : ''} type="button" aria-pressed={newPromptKind === 'morning'} onClick={() => setNewPromptKind('morning')}><Sun size={16} /> Morning</button>
                <button className={newPromptKind === 'night' ? 'is-selected' : ''} type="button" aria-pressed={newPromptKind === 'night'} onClick={() => setNewPromptKind('night')}><Moon size={16} /> Bedtime</button>
              </div>
              <label htmlFor="shared-prompt-text">New prompt</label>
              <textarea id="shared-prompt-text" required maxLength={500} rows={3} value={newPromptText} onChange={(event) => setNewPromptText(event.target.value)} placeholder={newPromptKind === 'morning' ? 'What little thing would make today brighter?' : 'What do you want to remember about today?'} />
              {error && <p className="auth-error" role="alert">{error}</p>}
              {message && <p className="settings-success" role="status">{message}</p>}
              <button className="auth-primary-button" type="submit" disabled={savingPrompt || !newPromptText.trim()}>{savingPrompt ? 'Adding…' : 'Add to our library'}</button>
            </form>
            <div className="prompt-catalog-list">
              {(['morning', 'night'] as const).map((kind) => (
                <section className="prompt-catalog-group" key={kind}>
                  <h3>{kind === 'morning' ? 'Morning prompts' : 'Bedtime reflections'} <span>{catalog.filter((item) => item.kind === kind).length}</span></h3>
                  {catalog.filter((item) => item.kind === kind).map((item) => (
                    <article className="prompt-catalog-row" key={item.id}>
                      <p>{item.prompt}</p>
                      <span>{item.world_id ? 'YOUR SHARED PROMPT' : 'LITTLE WORLDS PROMPT'}</span>
                    </article>
                  ))}
                </section>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
