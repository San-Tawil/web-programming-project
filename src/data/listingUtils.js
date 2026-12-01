export function shiftDate(date) {
  return new Date(date + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function shiftTime({ startTime, endTime }) {
  return `${startTime}–${endTime}`;
}

export function isClosed(listing) {
  return Boolean(listing.cancelled || listing.closed || listing.status === 'Closed') || Boolean(listing.date && new Date(`${String(listing.date).slice(0, 10)}T${listing.startTime || '00:00'}`) <= new Date());
}

export function listingScheduleError(listing, parent) {
  const start = new Date(`${listing.date}T${listing.startTime}`);
  const end = new Date(`${listing.date}T${listing.endTime}`);
  if (!Number.isFinite(+start) || start <= new Date()) return 'Choose a date and start time in the future.';
  if (!Number.isFinite(+end) || end <= start) return 'End time must be after the start time.';
  if (parent?.date && start < new Date(`${parent.date}T${parent.startTime}`)) return 'A shift cannot start before its program.';
  return '';
}

export function opportunityEditError(opportunity, opportunities) {
  if (!opportunity.date && !opportunity.startTime && !opportunity.endTime) return '';
  const error = listingScheduleError(opportunity);
  if (error) return error;
  const start = new Date(opportunity.date + 'T' + opportunity.startTime);
  if (opportunities.some(item => item.parentId === opportunity.id && !item.cancelled &&
    new Date(item.date + 'T' + item.startTime) < start)) {
    return 'The opportunity cannot start after one of its linked shifts.';
  }
  return '';
}

export function listingStatus(listing, signups) {
  if (listing.cancelled) return 'Cancelled';
  if (isClosed(listing)) return 'Closed';
  return Math.max(listing.confirmedCount || 0, spotsFilled(signups, listing.id)) >= listing.capacity ? 'Full' : 'Open';
}

function signupLabel(listing) {
  if (listing.signup === 'approval') return 'Apply for approval';
  return listing.kind === 'shift' ? 'Reserve a spot' : 'Join opportunity';
}

export function signupAction(listing, status, availability) {
  const pending = status === 'Pending';
  const reserved = isConfirmed({ status });
  if (pending || reserved) {
    return {
      type: 'leave',
      label: pending ? 'Withdraw application' : listing.kind === 'shift' ? 'Cancel reservation' : 'Leave opportunity',
      disabled: availability === 'Closed' || availability === 'Cancelled',
    };
  }
  return {
    type: 'join',
    label: signupLabel(listing),
    disabled: Boolean(status && status !== 'Withdrawn') || availability !== 'Open',
  };
}

export function isConfirmed({ status }) {
  return status === 'Reserved' || status === 'Accepted';
}

export function spotsFilled(signups, opportunityId) {
  return signups.filter(signup => signup.opportunityId === opportunityId && isConfirmed(signup)).length;
}


// Completion is derived from saved schedules; it is separate from volunteer time logs.
export function completedListings(listings, now = new Date()) {
  return listings.filter(item => item.kind === 'shift' && !item.cancelled && item.date && item.endTime &&
    new Date(item.date + 'T' + item.endTime) <= now).map(item => ({
      ...item,
      hours: (new Date(item.date + 'T' + item.endTime) - new Date(item.date + 'T' + item.startTime)) / 3600000,
      month: new Date(item.date + 'T00:00:00').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }),
    }));
}
