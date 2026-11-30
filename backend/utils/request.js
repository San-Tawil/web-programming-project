import { ObjectId } from 'mongodb';

export class DashboardError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function objectId(value) {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) {
    throw new DashboardError(400, 'Expected a 24-character hexadecimal ID.');
  }
  return new ObjectId(value);
}


export function hasStarted(listing, now = new Date()) {
  if (!listing.date) return false;
  const day = new Date(listing.date).toISOString().slice(0, 10);
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Beirut', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(part => [part.type, part.value]));
  return `${day}T${listing.startTime || '00:00'}` <= `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}
