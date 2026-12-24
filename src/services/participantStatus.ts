import type { IslandAmbience, ParticipantPreview, StatusSchedule, ParticipantStatus } from '../types';

const weekdayIndexes: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function getLocalTimeParts(timeZone: string, date: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));

  return {
    weekday: weekdayIndexes[values.weekday] ?? date.getUTCDay(),
    hour: Number(values.hour),
    minute: Number(values.minute),
  };
}

function toMinutes(value: string) {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

export function isScheduleActive(schedule: StatusSchedule, timeZone: string, date: Date) {
  const { weekday, hour, minute } = getLocalTimeParts(timeZone, date);
  const currentMinutes = hour * 60 + minute;
  const startMinutes = toMinutes(schedule.startTime);
  const endMinutes = toMinutes(schedule.endTime);

  if (startMinutes <= endMinutes) {
    return schedule.days.includes(weekday)
      && currentMinutes >= startMinutes
      && currentMinutes < endMinutes;
  }

  const previousWeekday = (weekday + 6) % 7;
  return (schedule.days.includes(weekday) && currentMinutes >= startMinutes)
    || (schedule.days.includes(previousWeekday) && currentMinutes < endMinutes);
}

export function isSleepingAt(participant: ParticipantPreview, date: Date) {
  const { hour, minute } = getLocalTimeParts(participant.timeZone, date);
  const currentMinutes = hour * 60 + minute;
  const bedtimeMinutes = toMinutes(participant.bedtime);
  const morningMinutes = toMinutes(participant.morningTime);

  if (bedtimeMinutes === morningMinutes) return false;
  if (bedtimeMinutes > morningMinutes) {
    return currentMinutes >= bedtimeMinutes || currentMinutes < morningMinutes;
  }

  return currentMinutes >= bedtimeMinutes && currentMinutes < morningMinutes;
}

export function getParticipantStatus(participant: ParticipantPreview, date: Date): ParticipantStatus {
  const activeSchedule = participant.schedules.find((schedule) => isScheduleActive(schedule, participant.timeZone, date));
  if (activeSchedule) return activeSchedule.status;

  if (isSleepingAt(participant, date)) return 'Sleeping';

  return participant.status;
}

export function isDaytimeAt(timeZone: string, date: Date) {
  const { hour } = getLocalTimeParts(timeZone, date);
  return hour >= 6 && hour < 18;
}

export function getIslandAmbience(timeZones: string[], date: Date): IslandAmbience {
  const daytime = timeZones.map((timeZone) => isDaytimeAt(timeZone, date));

  if (daytime.every(Boolean)) return 'day';
  if (daytime.every((isDay) => !isDay)) return 'night';
  return 'sunset';
}

export function formatSchedule(schedule: StatusSchedule) {
  const days = schedule.days.length === 5
    && [1, 2, 3, 4, 5].every((day) => schedule.days.includes(day))
    ? 'Weekdays'
    : schedule.days.map((day) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day]).join(', ');

  const formatTime = (time: string) => {
    const [hour, minute] = time.split(':').map(Number);
    const suffix = hour < 12 ? 'am' : 'pm';
    const twelveHour = hour % 12 || 12;
    return `${twelveHour}${minute ? `:${String(minute).padStart(2, '0')}` : ''}${suffix}`;
  };

  return `${days}, ${formatTime(schedule.startTime)}-${formatTime(schedule.endTime)}`;
}