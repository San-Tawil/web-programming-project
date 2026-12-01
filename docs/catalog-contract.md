# Phase 2 catalog integration contract

Proposed against the shared Express/login branch at 7751ee7. Team confirmation is pending.

- Tarek: import Listing from backend/models/Listing.js for both kinds. MongoDB stores listings in one collection with kind opportunity or shift, organizationId pointing to users._id, and status Draft, Published or Closed. Public catalog and organization listing reads require Published status and exclude records marked closed or cancelled, including from totals and filter choices. Scheduled dates use BSON Date and UTC calendar-day bounds. A shift needs a date. Ongoing opportunities can omit it.
- Melissa: GET /api/opportunities/:id and /api/shifts/:id return {data: listing}. The public DTO uses a string id, kind, organizationId, organizer (display name), date and the public listing fields. Organization links use /organizations/:id.
- Hassan: keep MONGO_URI and the existing users collection. Login's native collection and the Mongoose models share a client. Public contact fields are opt-in publicEmail and publicPhone. The API never uses the login email as a public contact fallback. Frontend configuration uses VITE_API_URL.
- Collections return {data: [], pagination: {page, limit, total, totalPages}}. Errors return {error: {message}}. These public reads accept no ownership filter from the signed-in user. The partner owns the public organization page.
