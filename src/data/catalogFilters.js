export function listingRegion(listing) {
  return listing.region || listing.location?.split(',').at(-1).trim() || '';
}

export function filterListings(listings, { search = '', cause, region, date, organizationId } = {}) {
  const query = search.trim().toLowerCase();
  // A program matches a date when one of its linked shifts runs that day.
  return listings.filter(item => !item.parentId &&
    (!organizationId || item.organizationId === organizationId) &&
    (!cause || item.cause === cause) &&
    (!region || listingRegion(item) === region) &&
    (!date || item.date === date || listings.some(shift => shift.parentId === item.id && shift.date === date)) &&
    [item.title, item.cause, item.location].some(value => value?.toLowerCase().includes(query)));
}
