import { useState, type FormEvent } from 'react';
import { Clock3, Plus, Trash2, X } from 'lucide-react';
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
  const [schedules, setSchedules] = useState<StatusSchedule[]>(participant.schedules.map((schedule) => ({ ...schedule, days: [...schedule.days] })));
  const [scheduleError, setScheduleError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  function updateSchedule(index: number, patch: Partial<StatusSchedule>) {
    setSchedules((current) => current.map((schedule, scheduleIndex) => scheduleIndex === index ? { ...schedule, ...patch } : schedule));
    setScheduleError('');
  }

  function toggleDay(scheduleIndex: number, day: number) {
    const schedule = schedules[scheduleIndex];
    if (!schedule) return;
    updateSchedule(scheduleIndex, {
      days: schedule.days.includes(day)
        ? schedule.days.filter((selectedDay) => selectedDay !== day)
        : [...schedule.days, day],
    });
  }

  function addSchedule() {
    if (schedules.length >= 12) return;
    setSchedules((current) => [...current, {
      status: 'At work',
      days: [1, 2, 3, 4, 5],
      startTime: '09:00',
      endTime: '18:00',
    }]);
    setScheduleError('');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setScheduleError('');
    setSaveError('');
    if (schedules.some((schedule) => schedule.days.length === 0)) {
      setScheduleError('Choose at least one day for every schedule block.');
      return;
    }
    if (schedules.some((schedule) => schedule.startTime === schedule.endTime)) {
      setScheduleError('Each schedule block needs different start and end times.');
      return;
    }

    setSaving(true);
    try {
      await onSave({ ...participant, status, statusNote: statusNote.trim(), schedules });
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
            <div className="schedule-list-heading">
              <span className="schedule-toggle-icon"><Clock3 size={18} /></span>
              <span><strong>Repeating routines</strong><small>Add the parts of a usual day you want to share.</small></span>
              <button className="schedule-add-button" type="button" disabled={schedules.length >= 12} onClick={addSchedule} aria-label="Add a repeating routine"><Plus size={17} /> Add</button>
            </div>
            <p className="schedule-list-hint">If routine times overlap, the first block in this list takes priority.</p>

            <div className="schedule-fields">
              {schedules.length === 0 && <p className="schedule-empty">No repeating routines yet.</p>}
              {schedules.map((schedule, index) => (
                <article className="schedule-block" key={index}>
                  <header className="schedule-block-heading">
                    <strong>Routine {index + 1}</strong>
                    <button className="schedule-remove-button" type="button" aria-label={`Remove routine ${index + 1}`} onClick={() => setSchedules((current) => current.filter((_, blockIndex) => blockIndex !== index))}><Trash2 size={16} /></button>
                  </header>
                  <label className="field-label" htmlFor={`scheduled-status-${index}`}>Status</label>
                  <select id={`scheduled-status-${index}`} value={schedule.status} onChange={(event) => updateSchedule(index, { status: event.target.value as ParticipantStatus })}>
                    {statusOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>

                <fieldset className="weekday-fieldset">
                  <legend className="field-label">Days</legend>
                  <div className="weekday-picker">
                    {weekDays.map(({ label, day, name }) => (
                      <button
                        className={`weekday-choice ${schedule.days.includes(day) ? 'is-selected' : ''}`}
                        type="button"
                        key={day}
                        aria-label={name}
                        aria-pressed={schedule.days.includes(day)}
                        onClick={() => toggleDay(index, day)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <div className="time-fields">
                  <label><span className="field-label">From</span><input type="time" value={schedule.startTime} onChange={(event) => updateSchedule(index, { startTime: event.target.value })} /></label>
                  <span className="time-separator" aria-hidden="true">to</span>
                  <label><span className="field-label">Until</span><input type="time" value={schedule.endTime} onChange={(event) => updateSchedule(index, { endTime: event.target.value })} /></label>
                </div>
                <p className="schedule-preview">{formatSchedule(schedule)}</p>
                </article>
              ))}
              <p className="timezone-note">Times use {participant.displayName}'s time zone: {participant.timeZone}.</p>
              {scheduleError && <p className="schedule-error" role="alert">{scheduleError}</p>}
            </div>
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