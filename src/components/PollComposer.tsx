import { useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';

interface PollComposerProps {
  onClose: () => void;
  onCreate: (question: string, options: string[]) => Promise<void>;
}

export function PollComposer({ onClose, onCreate }: PollComposerProps) {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function updateOption(index: number, value: string) {
    setOptions((current) => current.map((option, optionIndex) => optionIndex === index ? value : option));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onCreate(question, options);
      onClose();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Could not create this poll. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section className="feature-dialog" role="dialog" aria-modal="true" aria-labelledby="poll-composer-title">
        <header className="dialog-heading">
          <div><p className="auth-eyebrow">A LITTLE DECISION FOR TWO</p><h2 id="poll-composer-title">Create a poll</h2></div>
          <button className="dialog-close" type="button" aria-label="Close poll composer" disabled={busy} onClick={onClose}><X size={19} /></button>
        </header>
        <form className="auth-form" onSubmit={(event) => void handleSubmit(event)}>
          <label htmlFor="poll-question">Question</label>
          <input id="poll-question" required maxLength={300} value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="What should we do this weekend?" />
          <fieldset className="poll-option-editor">
            <legend>Answer choices</legend>
            {options.map((option, index) => (
              <div className="poll-option-input" key={index}>
                <label className="sr-only" htmlFor={`poll-option-${index}`}>Choice {index + 1}</label>
                <input id={`poll-option-${index}`} required maxLength={160} value={option} onChange={(event) => updateOption(index, event.target.value)} placeholder={`Choice ${index + 1}`} />
                {options.length > 2 && <button className="icon-action muted-icon-action" type="button" aria-label={`Remove choice ${index + 1}`} onClick={() => setOptions((current) => current.filter((_, optionIndex) => optionIndex !== index))}><X size={16} /></button>}
              </div>
            ))}
          </fieldset>
          {options.length < 6 && <button className="inline-action" type="button" onClick={() => setOptions((current) => [...current, ''])}><Plus size={16} /> Add a choice</button>}
          <p className="feature-form-note">Results stay private until both of you vote.</p>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <div className="quest-composer-actions">
            <button className="auth-secondary-button" type="button" disabled={busy} onClick={onClose}>Cancel</button>
            <button className="auth-primary-button" type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create poll'}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
