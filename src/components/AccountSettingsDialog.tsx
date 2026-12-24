import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { TimeZoneSelect } from './TimeZoneSelect';
import { TimeFieldInfo } from './TimeFieldInfo';
import type { AccountSettingsInput } from '../services/profiles';
import type { AccountProfile } from '../types';

interface AccountSettingsDialogProps {
  profile: AccountProfile;
  email: string;
  onClose: () => void;
  onSaveProfile: (input: AccountSettingsInput) => Promise<void>;
  onChangeEmail: (email: string) => Promise<void>;
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

export function AccountSettingsDialog({ profile, email, onClose, onSaveProfile, onChangeEmail }: AccountSettingsDialogProps) {
  const [firstName, setFirstName] = useState(profile.first_name);
  const [petName, setPetName] = useState(profile.display_name);
  const [timeZone, setTimeZone] = useState(profile.time_zone);
  const [morningPromptTime, setMorningPromptTime] = useState(profile.morning_prompt_time.slice(0, 5));
  const [bedtimePromptTime, setBedtimePromptTime] = useState(profile.bedtime_prompt_time.slice(0, 5));
  const [morningTime, setMorningTime] = useState(profile.morning_time.slice(0, 5));
  const [bedtime, setBedtime] = useState(profile.bedtime.slice(0, 5));
  const [nextEmail, setNextEmail] = useState(email);
  const [profileBusy, setProfileBusy] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileMessage, setProfileMessage] = useState('');
  const [emailError, setEmailError] = useState('');
  const [emailMessage, setEmailMessage] = useState('');

  useEffect(() => {
    setNextEmail(email);
  }, [email]);

  async function handleProfileSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileBusy(true);
    setProfileError('');
    setProfileMessage('');
    try {
      await onSaveProfile({ firstName, petName, timeZone, morningPromptTime, bedtimePromptTime, morningTime, bedtime });
      setProfileMessage('Your profile and prompt times are saved.');
    } catch (error) {
      setProfileError(getErrorMessage(error));
    } finally {
      setProfileBusy(false);
    }
  }

  async function handleEmailSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailBusy(true);
    setEmailError('');
    setEmailMessage('');
    try {
      await onChangeEmail(nextEmail);
      setEmailMessage('Check your email for a confirmation message. Your sign-in address changes after confirmation.');
    } catch (error) {
      setEmailError(getErrorMessage(error));
    } finally {
      setEmailBusy(false);
    }
  }

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !profileBusy && !emailBusy) onClose(); }}>
      <section className="feature-dialog settings-dialog" role="dialog" aria-modal="true" aria-labelledby="account-settings-title">
        <header className="dialog-heading">
          <div><p className="auth-eyebrow">YOUR ACCOUNT</p><h2 id="account-settings-title">Settings</h2></div>
          <button className="dialog-close" type="button" aria-label="Close settings" disabled={profileBusy || emailBusy} onClick={onClose}><X size={19} /></button>
        </header>

        <form className="auth-form settings-form" onSubmit={(event) => void handleProfileSave(event)}>
          <h3>Names and prompts</h3>
          <label htmlFor="settings-first-name">Your first name</label>
          <input id="settings-first-name" maxLength={60} value={firstName} onChange={(event) => setFirstName(event.target.value)} />

          <label htmlFor="settings-pet-name">Your pet’s name</label>
          <input id="settings-pet-name" required maxLength={60} value={petName} onChange={(event) => setPetName(event.target.value)} />

          <label htmlFor="settings-time-zone">Time zone</label>
          <TimeZoneSelect id="settings-time-zone" value={timeZone} onChange={setTimeZone} />
          <p className="auth-field-hint">Reminder times use this time zone and adjust for daylight saving time.</p>

          <p className="settings-time-group-label">When your prompts appear</p>
          <div className="auth-time-grid">
            <label htmlFor="settings-morning-prompt-time">Tomorrow morning prompt<input id="settings-morning-prompt-time" type="time" required value={morningPromptTime} onChange={(event) => setMorningPromptTime(event.target.value)} /></label>
            <label htmlFor="settings-bedtime-prompt-time">Bedtime reflection<input id="settings-bedtime-prompt-time" type="time" required value={bedtimePromptTime} onChange={(event) => setBedtimePromptTime(event.target.value)} /></label>
          </div>
          <p className="auth-field-hint">Times use your timezone. The morning prompt defaults to 6:00 PM; bedtime reflections default to noon.</p>

          <div className="auth-time-grid">
            <div className="time-setting-field">
              <span className="time-setting-heading"><label htmlFor="settings-morning-time">Wake up</label><TimeFieldInfo id="settings-wake-up" label="wake up">This is when you usually get out of bed. Your companion will wake up and your morning prompt from your partner will be delivered then.</TimeFieldInfo></span>
              <input id="settings-morning-time" type="time" required value={morningTime} onChange={(event) => setMorningTime(event.target.value)} />
            </div>
            <div className="time-setting-field">
              <span className="time-setting-heading"><label htmlFor="settings-bedtime">Bedtime</label><TimeFieldInfo id="settings-bedtime-info" label="bedtime">This is when you usually put down your phone for the night. Your companion will go to sleep and your bedtime prompt from your partner will be delivered then.</TimeFieldInfo></span>
              <input id="settings-bedtime" type="time" required value={bedtime} onChange={(event) => setBedtime(event.target.value)} />
            </div>
          </div>
          {profileError && <p className="auth-error" role="alert">{profileError}</p>}
          {profileMessage && <p className="settings-success" role="status">{profileMessage}</p>}
          <button className="auth-primary-button" type="submit" disabled={profileBusy}>{profileBusy ? 'Saving…' : 'Save settings'}</button>
        </form>

        <form className="auth-form settings-email-form" onSubmit={(event) => void handleEmailSave(event)}>
          <h3>Sign-in email</h3>
          <label htmlFor="settings-email">Email address</label>
          <input id="settings-email" type="email" autoComplete="email" required value={nextEmail} onChange={(event) => setNextEmail(event.target.value)} />
          <p className="auth-field-hint">Supabase will email a confirmation link before changing your sign-in address.</p>
          {emailError && <p className="auth-error" role="alert">{emailError}</p>}
          {emailMessage && <p className="settings-success" role="status">{emailMessage}</p>}
          <button className="auth-secondary-button" type="submit" disabled={emailBusy || nextEmail.trim().toLowerCase() === email.trim().toLowerCase()}>{emailBusy ? 'Sending…' : 'Change email'}</button>
        </form>
      </section>
    </div>
  );
}
