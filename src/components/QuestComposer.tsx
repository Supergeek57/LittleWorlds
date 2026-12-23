import { useState, type FormEvent } from 'react';
import { ArrowRight, X } from 'lucide-react';
import type { QuestCategory } from '../services/quests';

export interface QuestDraft {
  title: string;
  description: string;
  category: QuestCategory;
  dueAt: string | null;
}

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
