import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { DashboardError, objectId, hasStarted } from '../utils/request.js';

export function validateListing(body, existing = {}) {
  const fields = ['kind', 'title', 'description', 'cause', 'location', 'region', 'capacity', 'signup', 'date', 'startTime', 'endTime', 'parentId', 'bring', 'status'];
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(key => !fields.includes(key))) throw new DashboardError(400, 'Invalid listing fields.');
  const result = { ...existing, ...body };
  if (!['opportunity', 'shift'].includes(result.kind) || (existing.kind && result.kind !== existing.kind)) throw new DashboardError(400, 'Choose opportunity or shift; listing kind cannot be changed.');
  for (const key of ['title', 'description', 'cause', 'location', 'region']) {
    if (typeof result[key] !== 'string' || !result[key].trim() || result[key].length > (key === 'description' ? 4000 : 200)) throw new DashboardError(400, `Enter a valid ${key}.`);
    result[key] = result[key].trim();
  }
  if (!Number.isInteger(result.capacity) || result.capacity < 1 || result.capacity > 100000) throw new DashboardError(400, 'Capacity must be a positive integer up to 100000.');
  if (!['open', 'approval'].includes(result.signup) || !['Draft', 'Published', 'Closed'].includes(result.status || 'Published')) throw new DashboardError(400, 'Invalid signup or publication status.');
  result.status ||= 'Published';
  if (result.date) {
    const date = typeof result.date === 'string' ? result.date.slice(0, 10) : result.date.toISOString().slice(0, 10);
    const parsed = new Date(date + 'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(+parsed) || parsed.toISOString().slice(0, 10) !== date) throw new DashboardError(400, 'Choose a valid date.');
    const validTime = value => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
    if (!validTime(result.startTime) || !validTime(result.endTime) || result.endTime <= result.startTime) throw new DashboardError(400, 'End time must be after start time.');
    if (date < new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Beirut' }).format(new Date())) throw new DashboardError(400, 'Choose a current or future date.');
    result.date = parsed;
    if (hasStarted(result)) throw new DashboardError(400, 'Choose a future start time.');
  } else {
    if (result.kind === 'shift') throw new DashboardError(400, 'A shift needs a date.');
    result.date = null;
  }
  if (result.bring !== undefined && (typeof result.bring !== 'string' || result.bring.length > 2000)) throw new DashboardError(400, 'Preparation notes must be text up to 2000 characters.');
  result.parentId = result.parentId ? objectId(String(result.parentId)) : null;
  if (result.kind !== 'shift' && result.parentId) throw new DashboardError(400, 'Only shifts can belong to a parent program.');
  return Object.fromEntries(fields.filter(key => result[key] !== undefined).map(key => [key, result[key]]));
}

export function listingWrites(getDb, getClient) {
  const router = Router();
  async function write(req, res, operation) {
    if (req.actor.role !== 'organizations') throw new DashboardError(403, 'Organizations only.');
    const database = getDb();
    const session = getClient().startSession();
    try {
      const result = await session.withTransaction(async () => {
        const account = await database.collection('users').updateOne({ _id: req.actor._id, role: 'organizations' }, { $inc: { dashboardVersion: 1 } }, { session });
        if (!account.matchedCount) throw new DashboardError(401, 'Please log in again.');
        const listings = database.collection('listings');
        let existing;
        const id = operation === 'create' ? new ObjectId() : objectId(req.params.id);
        if (operation !== 'create') {
          existing = await listings.findOneAndUpdate({ _id: id }, { $inc: { applicationVersion: 1 } }, { session, returnDocument: 'after' });
          if (!existing) throw new DashboardError(404, 'Listing not found.');
          if (!existing.organizationId.equals(req.actor._id)) throw new DashboardError(403, 'You do not own this listing.');
        }
        if (operation === 'delete') {
          await database.collection('applications').deleteMany({ listingId: id }, { session });
          await database.collection('plans').deleteMany({ listingId: id }, { session });
          await listings.updateMany({ parentId: id }, { $set: { parentId: null } }, { session });
          await listings.deleteOne({ _id: id }, { session });
          return null;
        }
        if (operation === 'close') {
          await listings.updateOne({ _id: id }, { $set: {
            status: 'Closed', closed: true, cancelled: existing.kind === 'shift', updatedAt: new Date(),
          } }, { session });
          return { id: String(id), status: 'Closed' };
        }
        const listing = validateListing(req.body, existing);
        const count = await database.collection('applications').countDocuments({ listingId: id, status: { $in: ['Reserved', 'Accepted'] } }, { session });
        if (listing.capacity < count) throw new DashboardError(409, 'Capacity cannot be less than confirmed participants.');
        if (listing.parentId) {
          if (listing.parentId.equals(id)) throw new DashboardError(400, 'A listing cannot be its own parent.');
          const parent = await listings.findOneAndUpdate({ _id: listing.parentId, kind: 'opportunity', organizationId: req.actor._id }, { $inc: { applicationVersion: 1 } }, { session, returnDocument: 'after' });
          if (!parent || parent.status === 'Closed' || (parent.date && listing.date < parent.date)) throw new DashboardError(400, 'Choose an open program you own with a compatible schedule.');
        }
        if (listing.kind === 'opportunity' && listing.date) {
          const child = await listings.findOne({ parentId: id, status: 'Published', date: { $lt: listing.date } }, { session });
          if (child) throw new DashboardError(409, 'A program cannot start after one of its scheduled shifts.');
        }
        if (operation === 'create') await listings.insertOne({ ...listing, _id: id, organizationId: req.actor._id, createdAt: new Date(), updatedAt: new Date() }, { session });
        else await listings.updateOne({ _id: id }, { $set: { ...listing, updatedAt: new Date() } }, { session });
        return { id: String(id), ...listing, organizationId: String(req.actor._id) };
      });
      if (operation === 'delete') res.status(204).end();
      else res.status(operation === 'create' ? 201 : 200).json({ data: result });
    } finally { await session.endSession(); }
  }
  router.post('/listings', (req, res) => write(req, res, 'create'));
  router.patch('/listings/:id', (req, res) => write(req, res, 'update'));
  router.patch('/listings/:id/close', (req, res) => write(req, res, 'close'));
  router.delete('/listings/:id', (req, res) => write(req, res, 'delete'));
  return router;
}
