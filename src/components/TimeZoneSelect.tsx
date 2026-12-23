interface TimeZoneSelectProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}

const fallbackTimeZones = [
  'Africa/Cairo', 'Africa/Johannesburg', 'America/Anchorage', 'America/Chicago',
  'America/Denver', 'America/Los_Angeles', 'America/Mexico_City', 'America/New_York',
  'America/Phoenix', 'America/Sao_Paulo', 'Asia/Dubai', 'Asia/Hong_Kong',
  'Asia/Kolkata', 'Asia/Seoul', 'Asia/Shanghai', 'Asia/Singapore', 'Asia/Tokyo',
  'Australia/Brisbane', 'Australia/Melbourne', 'Australia/Perth', 'Australia/Sydney',
  'Europe/Berlin', 'Europe/Istanbul', 'Europe/London', 'Europe/Paris', 'Pacific/Auckland',
];

const intlWithTimeZoneList = Intl as typeof Intl & {
  supportedValuesOf?: (key: 'timeZone') => string[];
};

const timeZones = Array.from(new Set([
  'UTC',
  ...(intlWithTimeZoneList.supportedValuesOf?.('timeZone') ?? fallbackTimeZones),
])).sort((left, right) => left.localeCompare(right));

function getRegion(timeZone: string) {
  return timeZone.includes('/') ? timeZone.split('/')[0].replaceAll('_', ' ') : 'Other';
}

function getPlaceName(timeZone: string) {
  const place = timeZone.split('/').slice(1).join(' / ') || 'Coordinated Universal Time';
  return place.replaceAll('_', ' ');
}

export function TimeZoneSelect({ id, value, onChange, required = true }: TimeZoneSelectProps) {
  const availableZones = timeZones.includes(value) ? timeZones : [...timeZones, value].sort((left, right) => left.localeCompare(right));
  const regions = Array.from(new Set(availableZones.map(getRegion)));

  return (
    <select id={id} required={required} value={value} onChange={(event) => onChange(event.target.value)}>
      {regions.map((region) => (
        <optgroup label={region} key={region}>
          {availableZones.filter((timeZone) => getRegion(timeZone) === region).map((timeZone) => (
            <option value={timeZone} key={timeZone}>{getPlaceName(timeZone)}{timeZone !== 'UTC' ? ` · ${timeZone}` : ''}</option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
