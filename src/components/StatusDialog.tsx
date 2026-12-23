import { useState, type FormEvent } from 'react';
import { Clock3, X } from 'lucide-react';
import { formatSchedule } from '../services/participantStatus';
import type { ParticipantPreview, ParticipantStatus, StatusSchedule } from '../types';

const statusOptions: ParticipantStatus[] = [
  'Available',
  'At work',
  'Taking a break',
  'Out for a walk',
  'Do not disturb',
  'Sleeping',
];

const weekDays = [
  { label: 'M', day: 1, name: 'Monday' },
  { label: 'T', day: 2, name: 'Tuesday' },
  { label: 'W', day: 3, name: 'Wednesday' },
  { label: 'T', day: 4, name: 'Thursday' },
  { label: 'F', day: 5, name: 'Friday' },
  { label: 'S', day: 6, name: 'Saturday' },
  { label: 'S', day: 0, name: 'Sunday' },
];

interface StatusDialogProps {
  participant: ParticipantPreview;
  onClose: () => void;
  persisted: boolean;
  onSave: (participant: ParticipantPreview) => Promise<void> | void;
}

export function StatusDialog({ participant, persisted, onClose, onSave }: StatusDialogProps) {
  const [status, setStatus] = useState(participant.status);
  const [statusNote, setStatusNote] = useState(participant.statusNote);
  const [scheduleEnabled, setScheduleEnabled] = useState(participant.schedule !== null);
  const [scheduleStatus, setScheduleStatus] = useState(participant.schedule?.status ?? 'At work');
  const [days, setDays] = useState<number[]>(participant.schedule?.days ?? [1, 2, 3, 4, 5]);
  const [startTime, setStartTime] = useState(participant.schedule?.startTime ?? '09:00');
  const [endTime, setEndTime] = useState(participant.schedule?.endTime ?? '18:00');
  const [scheduleError, setScheduleError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  function toggleDay(day: number) {
    setDays((selectedDays) => selectedDays.includes(day)
      ? selectedDays.filter((selectedDay) => selectedDay !== day)
      : [...selectedDays, day]);
    setScheduleError('');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setScheduleError('');
    setSaveError('');
    if (scheduleEnabled && days.length === 0) {
      setScheduleError('Choose at least one day for this schedule.');
      return;
    }
    if (scheduleEnabled && startTime === endTime) {
      setScheduleError('The start and end times must be different.');
      return;
    }

    const schedule: StatusSchedule | null = scheduleEnabled
      ? { status: scheduleStatus, days, startTime, endTime }
      : null;

    setSaving(true);
    try {
      await onSave({ ...participant, status, statusNote: statusNote.trim(), schedule });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save your status. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="dialog-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !saving) onClose();
      }}
    >
      <section className="status-dialog" role="dialog" aria-modal="true" aria-labelledby="status-dialog-title">
        <header className="dialog-heading">
          <div>
            <p className="eyebrow">A LITTLE CHECK-IN</p>
            <h2 id="status-dialog-title">{participant.displayName}'s status</h2>
          </div>
          <button className="dialog-close" type="button" aria-label="Close status editor" onClick={onClose} disabled={saving}>
            <X size={19} />
          </button>
        </header>

        <form onSubmit={handleSubmit}>
          <label className="field-label" htmlFor="current-status">Right now</label>
          <select id="current-status" value={status} onChange={(event) => setStatus(event.target.value as ParticipantStatus)}>
            {statusOptions.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>

          <label className="field-label" htmlFor="status-note">A few words (optional)</label>
          <input
            id="status-note"
            maxLength={70}
            value={statusNote}
            onChange={(event) => setStatusNote(event.target.value)}
            placeholder="Reading in the sun"
          />

          <section className="schedule-editor">
            <label className="schedule-toggle" htmlFor="schedule-enabled">
              <span className="schedule-toggle-icon"><Clock3 size={18} /></span>
              <span><strong>Set a repeating schedule</strong><small>Automatically show a status at these times</small></span>
              <input
                id="schedule-enabled"
                type="checkbox"
                checked={scheduleEnabled}
                onChange={(event) => setScheduleEnabled(event.target.checked)}
              />
            </label>

            {scheduleEnabled && (
              <div className="schedule-fields">
                <label className="field-label" htmlFor="scheduled-status">Scheduled status</label>
                <select id="scheduled-status" value={scheduleStatus} onChange={(event) => setScheduleStatus(event.target.value as ParticipantStatus)}>
                  {statusOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>

                <fieldset className="weekday-fieldset">
                  <legend className="field-label">Repeat on</legend>
                  <div className="weekday-picker">
                    {weekDays.map(({ label, day, name }) => (
                      <button
                        className={`weekday-choice ${days.includes(day) ? 'is-selected' : ''}`}
                        type="button"
                        key={day}
                        aria-label={name}
                        aria-pressed={days.includes(day)}
                        onClick={() => toggleDay(day)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <div className="time-fields">
                  <label><span className="field-label">From</span><input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} /></label>
                  <span className="time-separator" aria-hidden="true">to</span>
                  <label><span className="field-label">Until</span><input type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} /></label>
                </div>
                <p className="timezone-note">Times use {participant.displayName}'s time zone: {participant.timeZone}</p>
                {scheduleError && <p className="schedule-error" role="alert">{scheduleError}</p>}
                {participant.schedule && <p className="schedule-preview">Current schedule: {formatSchedule(participant.schedule)}</p>}
              </div>
            )}
          </section>

          {saveError && <p className="schedule-error" role="alert">{saveError}</p>}
          <p className="dialog-preview-note">{persisted ? 'Saved to your profile and visible to your partner.' : 'Preview only. This status is not shared with another device yet.'}</p>
          <footer className="dialog-actions">
            <button className="secondary-action" type="button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-action" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save status'}</button>
          </footer>
        </form>
      </section>
    </div>
  );
}