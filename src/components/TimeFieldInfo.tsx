import { useState } from 'react';
import { Info } from 'lucide-react';

export function TimeFieldInfo({ id, label, children }: { id: string; label: string; children: string }) {
  const [open, setOpen] = useState(false);

  return (
    <span className="time-field-info">
      <button
        className="time-field-info-button"
        type="button"
        aria-label={`Information about ${label}`}
        aria-expanded={open}
        aria-controls={`${id}-help`}
        onClick={() => setOpen((current) => !current)}
      >
        <Info size={15} aria-hidden="true" />
      </button>
      {open && <span className="time-field-tooltip" id={`${id}-help`} role="tooltip">{children}</span>}
    </span>
  );
}
