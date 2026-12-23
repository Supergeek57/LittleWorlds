import { useState, type FormEvent } from 'react';
import { ArrowRight, X } from 'lucide-react';
import type { QuestCategory } from '../services/quests';

export interface QuestDraft {
  title: string;
  description: string;
  category: QuestCategory;
  dueAt: string | null;
}

const questIdeas: Array<Pick<QuestDraft, 'title' | 'description' | 'category'>> = [
  { title: 'Take a stretch break', description: 'A little movement can feel good.', category: 'daily' },
  { title: 'Look away from the screen for 20 seconds', description: 'Give your eyes a short rest.', category: 'daily' },
  { title: 'Make a healthy dinner', description: 'Pick something nourishing and delicious.', category: 'daily' },
  { title: 'Do something that brings you joy', description: 'Make a little room for something you love.', category: 'special' },
  { title: 'Get some fresh air', description: 'Step outside for a few minutes.', category: 'daily' },
  { title: 'Share a song you love', description: 'Send one that feels like you today.', category: 'special' },
  { title: 'Drink a glass of water', description: 'A small pause to take care of yourself.', category: 'daily' },
  { title: 'Pick our next movie night', description: 'Find something we can watch together.', category: 'weekly' },
];

interface QuestComposerProps {
  recipientName: string;
  onClose: () => void;
  onCreate: (draft: QuestDraft) => Promise<void>;
}

export function QuestComposer({ recipientName, onClose, onCreate }: QuestComposerProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<QuestCategory>('daily');
  const [dueDate, setDueDate] = useState('');
  const [selectedIdea, setSelectedIdea] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');

    try {
      const dueAt = dueDate ? new Date(`${dueDate}T23:59:59`).toISOString() : null;
      await onCreate({ title: title.trim(), description: description.trim(), category, dueAt });
      onClose();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Could not send this quest. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section className="quest-composer" role="dialog" aria-modal="true" aria-labelledby="quest-composer-title">
        <header className="dialog-heading">
          <div>
            <p className="auth-eyebrow">A LITTLE PLAN FOR {recipientName.toUpperCase()}</p>
            <h2 id="quest-composer-title">Send a quest</h2>
          </div>
          <button className="dialog-close" type="button" aria-label="Close quest composer" onClick={onClose} disabled={busy}><X size={19} /></button>
        </header>
        <section className="quest-ideas" aria-label="Quest ideas">
          <div className="section-label-row"><h3>Quest ideas</h3></div>
          <div className="quest-idea-list">
            {questIdeas.map((idea) => (
              <button
                className={`quest-idea ${selectedIdea === idea.title ? 'is-selected' : ''}`}
                type="button"
                key={idea.title}
                onClick={() => {
                  setSelectedIdea(idea.title);
                  setTitle(idea.title);
                  setDescription(idea.description);
                  setCategory(idea.category);
                }}
              >
                <span className={`quest-idea-kind ${idea.category}`}>{idea.category}</span>
                <strong>{idea.title}</strong>
              </button>
            ))}
          </div>
        </section>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="quest-title">Quest</label>
          <input id="quest-title" required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Plan our next little adventure" />

          <label htmlFor="quest-description">A few details (optional)</label>
          <textarea id="quest-description" maxLength={1000} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Add a little more context" />

          <label htmlFor="quest-category">Kind of quest</label>
          <select id="quest-category" value={category} onChange={(event) => setCategory(event.target.value as QuestCategory)}>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="special">Special</option>
          </select>

          <label htmlFor="quest-due-date">Due date (optional)</label>
          <input id="quest-due-date" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
          <p className="auth-field-hint">The due date is set to the end of your device’s local day.</p>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <div className="quest-composer-actions">
            <button className="auth-secondary-button" type="button" onClick={onClose} disabled={busy}>Cancel</button>
            <button className="auth-primary-button" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send quest'} <ArrowRight size={17} /></button>
          </div>
        </form>
      </section>
    </div>
  );
}
