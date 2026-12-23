import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight, Heart, Star, Vote } from 'lucide-react';
import { listJournalEntries, type JournalEntry, type JournalEntryType } from '../services/journal';
import type { AccountProfile, WorldSnapshot } from '../types';

interface JournalPageProps {
  profile?: AccountProfile;
  world?: WorldSnapshot;
  onBack: () => void;
}

const filters = ['All', 'Quests', 'Polls', 'Little Moments'] as const;
type JournalFilter = typeof filters[number];

function getEntryType(filter: JournalFilter): JournalEntryType | null {
  if (filter === 'Quests') return 'Quest';
  if (filter === 'Polls') return 'Poll';
  if (filter === 'Little Moments') return 'Little Moment';
  return null;
}

function getIcon(type: JournalEntryType) {
  if (type === 'Quest') return <Star size={20} />;
  if (type === 'Poll') return <Vote size={20} />;
  return <Heart size={20} />;
}

export function JournalPage({ profile, world, onBack }: JournalPageProps) {
  const [filter, setFilter] = useState<JournalFilter>('All');
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!profile || !world) return;
    let active = true;
    setLoading(true);
    void listJournalEntries(world.id, profile.id)
      .then((nextEntries) => { if (active) { setEntries(nextEntries); setError(''); } })
      .catch((loadError: unknown) => { if (active) setError(loadError instanceof Error ? loadError.message : 'Could not open your journal.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [profile?.id, world?.id]);

  const selectedType = getEntryType(filter);
  const visibleEntries = entries.filter((entry) => selectedType === null || entry.type === selectedType);

  return (
    <div className="standard-page journal-page">
      <button className="back-link" type="button" onClick={onBack}><ArrowLeft size={17} /> More</button>
      <header className="page-heading"><div><h1>Memory Journal</h1><p className="page-subtitle">Your story, kept together.</p></div></header>
      <div className="filter-row segmented-filters journal-filters" role="group" aria-label="Filter journal entries">
        {filters.map((option) => (
          <button className={`filter-chip ${filter === option ? 'selected' : ''}`} type="button" key={option} aria-pressed={filter === option} onClick={() => setFilter(option)}>{option}</button>
        ))}
      </div>
      {error && <p className="auth-error" role="alert">{error}</p>}
      {loading && <p className="feature-loading" aria-live="polite">Gathering your memories…</p>}
      {!profile || !world ? <p className="list-empty">Your shared memories appear here after you connect to a world.</p> : (
        <div className="journal-timeline">
          {visibleEntries.map((entry) => (
            <article className="journal-timeline-row" key={entry.id}>
              <time className="journal-date" dateTime={entry.occurredAt}>
                <strong>{new Date(entry.occurredAt).toLocaleDateString(undefined, { day: 'numeric' })}</strong>
                <span>{new Date(entry.occurredAt).toLocaleDateString(undefined, { month: 'short' }).toUpperCase()}</span>
              </time>
              <span className={`journal-entry-icon ${entry.type.toLowerCase().replace(' ', '-')}`}>{getIcon(entry.type)}</span>
              <div className="journal-timeline-copy"><span className="eyebrow">{entry.byline}</span><strong>{entry.title}</strong>{entry.detail && <small>{entry.detail}</small>}</div>
              <ChevronRight size={18} />
            </article>
          ))}
          {visibleEntries.length === 0 && !loading && <p className="list-empty">No memories in this chapter yet.</p>}
        </div>
      )}
    </div>
  );
}
