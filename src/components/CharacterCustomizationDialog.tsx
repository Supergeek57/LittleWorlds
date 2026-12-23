import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { Character } from './Character';
import type { AccountProfile, CharacterSpecies } from '../types';

interface CharacterCustomizationDialogProps {
  profile: AccountProfile;
  onClose: () => void;
  onSave: (species: CharacterSpecies) => Promise<void>;
}

export function CharacterCustomizationDialog({ profile, onClose, onSave }: CharacterCustomizationDialogProps) {
  const [species, setSpecies] = useState<CharacterSpecies>(profile.character_species);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSave() {
    setBusy(true);
    setError('');
    try {
      await onSave(species);
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save your character.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section className="feature-dialog character-customization-dialog" role="dialog" aria-modal="true" aria-labelledby="character-customization-title">
        <header className="dialog-heading">
          <div><p className="auth-eyebrow">YOUR ISLAND COMPANION</p><h2 id="character-customization-title">Customize character</h2></div>
          <button className="dialog-close" type="button" aria-label="Close character customization" disabled={busy} onClick={onClose}><X size={19} /></button>
        </header>
        <p className="feature-form-note">Choose the animal that represents you on Cloudberry Island.</p>
        <div className="character-species-grid" role="group" aria-label="Choose your animal">
          {(['cat', 'corgi'] as const).map((choice) => (
            <button className={`character-species-choice ${species === choice ? 'is-selected' : ''}`} type="button" key={choice} aria-pressed={species === choice} onClick={() => setSpecies(choice)}>
              <span className={`character-preview ${choice}-avatar`}><Character species={choice} pose={choice === 'cat' ? 'threeQuarter' : 'front'} label={`${choice === 'cat' ? 'Cat' : 'Corgi'} character preview`} /></span>
              <strong>{choice === 'cat' ? 'Cat' : 'Corgi'}</strong>
              {species === choice && <Check className="character-selected-mark" size={17} aria-label="Selected" />}
            </button>
          ))}
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <div className="quest-composer-actions">
          <button className="auth-secondary-button" type="button" disabled={busy} onClick={onClose}>Cancel</button>
          <button className="auth-primary-button" type="button" disabled={busy || species === profile.character_species} onClick={() => void handleSave()}>{busy ? 'Saving…' : 'Save character'}</button>
        </div>
      </section>
    </div>
  );
}
