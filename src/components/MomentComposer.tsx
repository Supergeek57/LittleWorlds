import { useState, type FormEvent } from 'react';
import { ArrowRight, X } from 'lucide-react';
import type { ScheduledMomentPrompt } from '../services/moments';

interface MomentComposerProps {
  prompt: ScheduledMomentPrompt;
  recipientName: string;
  recipientMorningTime: string;
  recipientBedtime: string;
  onClose: () => void;
  onSubmit: (prompt: ScheduledMomentPrompt, response: string) => Promise<void>;
}

export function MomentComposer({ prompt, recipientName, recipientMorningTime, recipientBedtime, onClose, onSubmit }: MomentComposerProps) {
  const [response, setResponse] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSubmit(prompt, response);
      onClose();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Could not send this moment. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section className="feature-dialog moment-composer" role="dialog" aria-modal="true" aria-labelledby="moment-composer-title">
        <header className="dialog-heading">
          <div><p className="auth-eyebrow">A LITTLE NOTE FOR {recipientName.toUpperCase()}</p><h2 id="moment-composer-title">Write your moment</h2></div>
          <button className="dialog-close" type="button" aria-label="Close moment composer" disabled={busy} onClick={onClose}><X size={19} /></button>
        </header>
        <div className="moment-prompt-quote"><span>{prompt.kind === 'morning' ? 'TOMORROW MORNING' : 'BEDTIME REFLECTION'}</span><p>{prompt.prompt}</p></div>
        <form className="auth-form" onSubmit={(event) => void handleSubmit(event)}>
          <label htmlFor="moment-response">Your response</label>
          <textarea id="moment-response" required maxLength={4000} rows={5} value={response} onChange={(event) => setResponse(event.target.value)} placeholder="Write a few words from your day…" />
          <p className="feature-form-note">{prompt.kind === 'night'
            ? `Only you can see this until it arrives at ${recipientName}’s bedtime (${recipientBedtime}).`
            : `Only you can see this until it arrives at ${recipientName}’s morning time (${recipientMorningTime}).`}</p>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <div className="quest-composer-actions">
            <button className="auth-secondary-button" type="button" disabled={busy} onClick={onClose}>Cancel</button>
            <button className="auth-primary-button" type="submit" disabled={busy || !response.trim()}>{busy ? 'Saving…' : prompt.kind === 'night' ? 'Save for bedtime' : 'Save for morning'} <ArrowRight size={17} /></button>
          </div>
        </form>
      </section>
    </div>
  );
}
