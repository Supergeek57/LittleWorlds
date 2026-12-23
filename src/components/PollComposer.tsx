import { useState, type FormEvent } from 'react';
import { ChevronRight, Plus, Sparkles, X } from 'lucide-react';
import { pollOptionIcons, PollOptionIcon, type PollOptionIconName } from './PollOptionIcon';

interface PollDraftOption {
  label: string;
  icon: PollOptionIconName;
}

const funPolls: Array<{ title: string; question: string; options: PollDraftOption[] }> = [
  {
    title: 'Cozy night',
    question: 'What should our next cozy night be?',
    options: [
      { label: 'Movie marathon', icon: 'movie' },
      { label: 'Cook together', icon: 'food' },
      { label: 'Game night', icon: 'game' },
    ],
  },
  {
    title: 'Tiny adventure',
    question: 'Where should we wander next?',
    options: [
      { label: 'A sunny park', icon: 'sun' },
      { label: 'A little cafe', icon: 'coffee' },
      { label: 'A bookshop', icon: 'book' },
    ],
  },
  {
    title: 'Pick a treat',
    question: 'What treat sounds best right now?',
    options: [
      { label: 'Something sweet', icon: 'pizza' },
      { label: 'Something cozy', icon: 'coffee' },
      { label: 'Surprise me', icon: 'sparkle' },
    ],
  },
  {
    title: 'Dream trip',
    question: 'Choose our next dream getaway.',
    options: [
      { label: 'Mountain cabin', icon: 'mountain' },
      { label: 'Beach escape', icon: 'waves' },
      { label: 'City adventure', icon: 'plane' },
    ],
  },
];

interface PollComposerProps {
  onClose: () => void;
  onCreate: (question: string, options: string[], icons: PollOptionIconName[]) => Promise<void>;
}

export function PollComposer({ onClose, onCreate }: PollComposerProps) {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<PollDraftOption[]>([
    { label: '', icon: 'sun' },
    { label: '', icon: 'heart' },
  ]);
  const [iconPickerIndex, setIconPickerIndex] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function updateOption(index: number, value: string) {
    setOptions((current) => current.map((option, optionIndex) => optionIndex === index ? { ...option, label: value } : option));
  }

  function chooseFunPoll(template: typeof funPolls[number]) {
    setQuestion(template.question);
    setOptions(template.options.map((option) => ({ ...option })));
    setIconPickerIndex(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onCreate(question, options.map(({ label }) => label), options.map(({ icon }) => icon));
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
          <fieldset className="poll-presets">
            <legend><Sparkles size={15} /> Start with a fun poll</legend>
            <div className="poll-preset-grid">
              {funPolls.map((template) => (
                <button className="poll-preset" type="button" key={template.title} onClick={() => chooseFunPoll(template)}>
                  <span><strong>{template.title}</strong><small>{template.question}</small></span>
                  <ChevronRight size={16} />
                </button>
              ))}
            </div>
          </fieldset>
          <label htmlFor="poll-question">Question</label>
          <input id="poll-question" required maxLength={300} value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="What should we do this weekend?" />
          <fieldset className="poll-option-editor">
            <legend>Answer choices</legend>
            {options.map((option, index) => (
              <div className="poll-option-editor-item" key={index}>
                <div className="poll-option-input">
                  <button
                    className="poll-icon-trigger"
                    type="button"
                    aria-label={`Choose an icon for choice ${index + 1}`}
                    aria-expanded={iconPickerIndex === index}
                    onClick={() => setIconPickerIndex((current) => current === index ? null : index)}
                  >
                    <PollOptionIcon name={option.icon} />
                  </button>
                  <label className="sr-only" htmlFor={`poll-option-${index}`}>Choice {index + 1}</label>
                  <input id={`poll-option-${index}`} required maxLength={160} value={option.label} onChange={(event) => updateOption(index, event.target.value)} placeholder={`Choice ${index + 1}`} />
                  {options.length > 2 && <button className="icon-action muted-icon-action" type="button" aria-label={`Remove choice ${index + 1}`} onClick={() => { setOptions((current) => current.filter((_, optionIndex) => optionIndex !== index)); setIconPickerIndex(null); }}><X size={16} /></button>}
                </div>
                {iconPickerIndex === index && (
                  <div className="poll-icon-picker" role="group" aria-label={`Choose an icon for choice ${index + 1}`}>
                    {Object.entries(pollOptionIcons).map(([name, Icon]) => {
                      const iconName = name as PollOptionIconName;
                      return (
                        <button className={`poll-icon-choice ${option.icon === iconName ? 'is-selected' : ''}`} type="button" key={name} aria-label={name} aria-pressed={option.icon === iconName} title={name} onClick={() => { setOptions((current) => current.map((item, optionIndex) => optionIndex === index ? { ...item, icon: iconName } : item)); setIconPickerIndex(null); }}>
                          <Icon size={18} aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </fieldset>
          {options.length < 6 && <button className="inline-action" type="button" onClick={() => setOptions((current) => [...current, { label: '', icon: 'sparkle' }])}><Plus size={16} /> Add a choice</button>}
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
