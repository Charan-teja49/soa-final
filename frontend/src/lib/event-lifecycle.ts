import type {EventRecord} from './demo-store';

export function eventStart(event: EventRecord): number {
  const match = event.time.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  const hour = match ? Number(match[1]) % 12 + (match[3].toUpperCase() === 'PM' ? 12 : 0) : 19;
  return Date.parse(`${event.date.slice(0,10)}T${String(hour).padStart(2,'0')}:${match?.[2] || '00'}:00+05:30`);
}
export function eventFinished(event: EventRecord, now = Date.now()): boolean {
  const duration = Number.parseFloat(event.duration) || 3;
  const hours = /minute/i.test(event.duration) ? duration / 60 : duration;
  return eventStart(event) + hours * 3600000 <= now;
}
export function eventBookable(event: EventRecord, now = Date.now()): boolean {
  return event.status === 'ON_SALE' && eventStart(event) > now;
}
export function eventLabel(event: EventRecord): string {
  if (event.status === 'DRAFT' || event.status === 'CANCELLED') return event.status.replaceAll('_',' ');
  if (eventFinished(event)) return 'FINISHED';
  if (eventStart(event) <= Date.now()) return 'IN PROGRESS';
  return event.status.replaceAll('_',' ');
}
