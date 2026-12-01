import { Router } from 'express';
import { db, client } from '../config/db.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

export { DashboardError, objectId } from '../utils/request.js';
import { DashboardError, objectId, hasStarted } from '../utils/request.js';
import { fileReads } from './files.js';
import { profileFiles } from './profileFiles.js';
import { activity } from './activity.js';
import { listingWrites } from './listingWrites.js';

export function assertOpen(listing, now = new Date()) {
  if (!listing) throw new DashboardError(404, 'Listing not found.');
  if (listing.status !== 'Published' || listing.closed || listing.cancelled) {
    throw new DashboardError(409, 'This listing is closed.');
  }
  if (hasStarted(listing, now)) throw new DashboardError(409, 'This listing has already started.');
}

export function assertCapacity(listing, confirmed) {
  if (!Number.isInteger(listing.capacity) || listing.capacity <= confirmed) {
    throw new DashboardError(409, 'No places are available.');
  }
}

const confirmedStatuses = ['Reserved', 'Accepted'];
const activeStatuses = ['Pending', ...confirmedStatuses];
const present = ({ _id, ...row }) => ({ ...row, id: String(_id) });
const presentListing = ({ _id, date, organizationId, parentId, ...row }) => ({
  ...Object.fromEntries(['kind', 'title', 'description', 'cause', 'region', 'location', 'startTime', 'endTime', 'capacity', 'signup', 'status', 'bring', 'cancelled'].filter(key => row[key] !== undefined).map(key => [key, row[key]])),
  id: String(_id), organizationId: String(organizationId),
  ...(parentId && { parentId: String(parentId) }),
  ...(date && { date: new Date(date).toISOString().slice(0, 10) }),
  closed: row.status !== 'Published',
});

export function createDashboardRouter(getDb = () => db, getClient = () => client) {
  const router = Router();
  router.use(authMiddleware);
  router.use(async (req, res, next) => {
    try {
      // Use the current database role so deleted accounts and changed roles cannot reuse a JWT.
      const user = await getDb().collection('users').findOne({ _id: objectId(req.user.id) },
        { projection: { passwordHash: 0 } });
      if (!user) throw new DashboardError(401, 'Please log in again.');
      if (!['volunteer', 'organizations'].includes(user.role)) throw new DashboardError(403, 'Unsupported account role.');
      req.actor = user;
      next();
    } catch (error) { next(error); }
  });

  const requireRole = (req, role) => {
    if (req.actor.role !== role) throw new DashboardError(403, 'This action is not available for your role.');
  };

  router.use(fileReads(getDb));
  router.use(profileFiles(getDb, getClient));
  router.use(activity(getDb));
  router.use(listingWrites(getDb, getClient));

  async function mutate(req, operation) {
    const database = getDb();
    const session = getClient().startSession();
    try {
      return await session.withTransaction(async () => {
        const activeUser = await database.collection('users').updateOne({ _id: req.actor._id, role: req.actor.role },
          { $inc: { dashboardVersion: 1 } }, { session });
        if (!activeUser.matchedCount) throw new DashboardError(401, 'Please log in again.');
        const listings = database.collection('listings');
        const applications = database.collection('applications');
        let application;
        if (operation !== 'create') {
          application = await applications.findOne({ _id: objectId(req.params.id) }, { session });
          if (!application) throw new DashboardError(404, 'Application not found.');
          const owner = operation === 'cancel' ? application.volunteerId : application.organizationId;
          if (!owner.equals(req.actor._id)) throw new DashboardError(403, 'You cannot change this application.');
        }
        const listingId = application?.listingId || objectId(req.body?.listingId);
        // Every signup/review/cancellation writes the same listing first. Concurrent transactions
        // then conflict and retry before counting places, preventing two users taking the last spot.
        const listing = await listings.findOneAndUpdate({ _id: listingId },
          { $inc: { applicationVersion: 1 } }, { session, returnDocument: 'after' });
        if (!listing) throw new DashboardError(404, 'Listing not found.');
        if (operation === 'review' && !listing.organizationId.equals(req.actor._id)) {
          throw new DashboardError(403, 'You do not own this listing.');
        }
        const now = new Date();
        if (operation === 'cancel') {
          if (application.status === 'Withdrawn') return present(application);
          if (!activeStatuses.includes(application.status)) throw new DashboardError(409, 'This application cannot be withdrawn.');
          await applications.updateOne({ _id: application._id }, { $set: { status: 'Withdrawn', updatedAt: now } }, { session });
          return present({ ...application, status: 'Withdrawn', updatedAt: now });
        }
        assertOpen(listing);
        if (operation === 'review') {
          if (application.status !== 'Pending') throw new DashboardError(409, 'Only pending applications can be reviewed.');
          const status = req.body?.status;
          if (!['Accepted', 'Declined'].includes(status)) throw new DashboardError(400, 'Choose Accepted or Declined.');
          if (status === 'Accepted') assertCapacity(listing, await applications.countDocuments(
            { listingId, status: { $in: confirmedStatuses } }, { session }));
          await applications.updateOne({ _id: application._id }, { $set: { status, updatedAt: now } }, { session });
          return present({ ...application, status, updatedAt: now });
        }
        const previous = await applications.findOne({ listingId, volunteerId: req.actor._id }, { session });
        if (previous && previous.status !== 'Withdrawn') throw new DashboardError(409, 'You have already applied or reserved a place.');
        assertCapacity(listing, await applications.countDocuments({ listingId, status: { $in: confirmedStatuses } }, { session }));
        const record = {
          listingId, volunteerId: req.actor._id, organizationId: listing.organizationId,
          status: listing.signup === 'approval' ? 'Pending' : 'Reserved',
          createdAt: previous?.createdAt || now, updatedAt: now,
        };
        if (previous) {
          await applications.updateOne({ _id: previous._id }, { $set: record }, { session });
          return present({ ...record, _id: previous._id });
        }
        const result = await applications.insertOne(record, { session });
        return present({ ...record, _id: result.insertedId });
      }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
    } finally { await session.endSession(); }
  }

  router.post('/applications', async (req, res) => {
    requireRole(req, 'volunteer');
    res.status(201).json({ data: await mutate(req, 'create') });
  });
  router.patch('/applications/:id/cancel', async (req, res) => {
    requireRole(req, 'volunteer');
    res.json({ data: await mutate(req, 'cancel') });
  });
  router.patch('/applications/:id/review', async (req, res) => {
    requireRole(req, 'organizations');
    res.json({ data: await mutate(req, 'review') });
  });

  router.get('/applications', async (req, res) => {
    const filter = req.actor.role === 'volunteer' ? { volunteerId: req.actor._id } : { organizationId: req.actor._id };
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 50);
    if (!Number.isSafeInteger(page) || page < 1 || page > 10000 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      throw new DashboardError(400, 'Use page >= 1 and limit between 1 and 100.');
    }
    const applications = getDb().collection('applications');
    const [records, total] = await Promise.all([
      applications.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
      applications.countDocuments(filter),
    ]);
    res.json({ data: records.map(present), pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  });

  router.get('/dashboard', async (req, res) => {
    const database = getDb();
    const organization = req.actor.role === 'organizations';
    const filter = organization ? { organizationId: req.actor._id } : { volunteerId: req.actor._id };
    const applications = await database.collection('applications').find(filter).toArray();
    const listings = await database.collection('listings').find(organization
      ? { organizationId: req.actor._id }
      : { $or: [{ status: 'Published' }, { _id: { $in: applications.map(row => row.listingId) } }] }).toArray();
    const organizers = await database.collection('users').find(
      { _id: { $in: listings.map(listing => listing.organizationId) }, role: { $in: ['organizations', 'organization'] } },
      { projection: { name: 1 } }).toArray();
    const organizerNames = new Map(organizers.map(user => [String(user._id), user.name]));
    const users = organization ? await database.collection('users').find({ _id: { $in: applications.map(row => row.volunteerId) } },
      { projection: { name: 1, location: 1, bio: 1, tags: 1, phone: 1, website: 1, photoFileId: 1, cvFileId: 1, cvName: 1 } }).toArray() : [];
    const counts = await database.collection('applications').aggregate([
      { $match: { listingId: { $in: listings.map(listing => listing._id) }, status: { $in: confirmedStatuses } } },
      { $group: { _id: '$listingId', total: { $sum: 1 } } },
    ]).toArray();
    const filled = new Map(counts.map(row => [String(row._id), row.total]));
    const open = listing => { try { assertOpen(listing); return true; } catch { return false; } };
    const hourEntries = req.actor.role === 'volunteer' ? await database.collection('hours').find({ volunteerId: req.actor._id }).sort({ date: -1 }).toArray() : [];
    const plans = req.actor.role === 'volunteer' ? await database.collection('plans').find({ volunteerId: req.actor._id }).toArray() : [];
    const ratings = await database.collection('ratings').find({ volunteerId: { $in: organization ? users.map(user => user._id) : [req.actor._id] } }).toArray();
    const ratingsByVolunteer = {};
    for (const rating of ratings) (ratingsByVolunteer[String(rating.volunteerId)] ||= {})[String(rating.organizationId)] = rating.stars;
    const withFiles = user => ({ ...user,
      photo: user.photoFileId ? { path: `files/${user.photoFileId}`, version: String(user.photoFileId) } : null,
      cv: user.cvFileId ? { path: `files/${user.cvFileId}`, name: user.cvName, version: String(user.cvFileId) } : null,
    });
    const profile = withFiles(req.actor);
    const names = new Map(users.map(user => [String(user._id), withFiles(user)]));
    const confirmed = applications.filter(row => confirmedStatuses.includes(row.status));
    const confirmedShifts = listings.filter(listing => listing.kind === 'shift' && open(listing) &&
      confirmed.some(application => application.listingId.equals(listing._id))).length;
    res.json({ data: {
      profile: present({ _id: req.actor._id, name: req.actor.name, role: req.actor.role,
        location: req.actor.location || '', phone: req.actor.phone || '', website: req.actor.website || '', bio: req.actor.bio || '', tags: req.actor.tags || [], description: req.actor.description || '', contactName: req.actor.contactName || '',
        photo: profile.photo, cv: profile.cv, photoFileId: req.actor.photoFileId || null, cvFileId: req.actor.cvFileId || null, cvName: req.actor.cvName || null }),
      opportunities: listings.map(listing => ({ ...presentListing(listing), organizer: organizerNames.get(String(listing.organizationId)) || null, confirmedCount: filled.get(String(listing._id)) || 0 })),
      signups: applications.filter(row => row.status !== 'Withdrawn').map(row => ({
        id: String(row._id), opportunityId: String(row.listingId), volunteerId: String(row.volunteerId), status: row.status,
        volunteer: names.get(String(row.volunteerId))?.name || req.actor.name,
        ...(organization && { photoFileId: names.get(String(row.volunteerId))?.photoFileId || null, cvFileId: names.get(String(row.volunteerId))?.cvFileId || null, cvName: names.get(String(row.volunteerId))?.cvName || null, phone: names.get(String(row.volunteerId))?.phone, website: names.get(String(row.volunteerId))?.website, photo: names.get(String(row.volunteerId))?.photo, cv: names.get(String(row.volunteerId))?.cv, location: names.get(String(row.volunteerId))?.location, bio: names.get(String(row.volunteerId))?.bio, tags: names.get(String(row.volunteerId))?.tags }),
      })),
      hoursByVolunteer: { [String(req.actor._id)]: hourEntries.map(({ _id, ...entry }) => ({ ...entry, id: String(_id) })) },
      plannedByVolunteer: { [String(req.actor._id)]: plans.map(plan => String(plan.listingId)) },
      volunteerRatings: ratingsByVolunteer,
      summary: { pending: applications.filter(row => row.status === 'Pending').length,
        confirmed: confirmed.length, confirmedShifts, openListings: listings.filter(open).length,
        scheduledShifts: listings.filter(listing => listing.kind === 'shift' && open(listing)).length },
    } });
  });

  router.patch('/users/me', async (req, res) => {
    const allowed = { name: 100, location: 200, phone: 30, website: 500, bio: 2000, description: 2000 };
    if (!req.body || Array.isArray(req.body) || typeof req.body !== 'object' || !Object.keys(req.body).length) {
      throw new DashboardError(400, 'Provide profile fields to update.');
    }
    const changes = {};
    for (const [key, value] of Object.entries(req.body)) {
      if (key === 'tags' && Array.isArray(value) && value.length <= 10 && value.every(tag => typeof tag === 'string' && tag.length <= 40)) {
        changes.tags = value.map(tag => tag.trim()).filter(Boolean);
      } else if (key in allowed && typeof value === 'string' && value.length <= allowed[key]) changes[key] = value.trim();
      else throw new DashboardError(400, 'Unsupported or invalid profile field.');
    }
    if (changes.name !== undefined && !changes.name) throw new DashboardError(400, 'Name is required.');
    if (changes.website && !/^https?:\/\/[^\s]+$/i.test(changes.website)) throw new DashboardError(400, 'Use an http or https website URL.');
    if (changes.website) {
      try { if (!new URL(changes.website).hostname) throw new Error(); }
      catch { throw new DashboardError(400, 'Use a valid website URL.'); }
    }
    if (changes.phone && (!/^\+?[0-9().\s-]+$/.test(changes.phone) || !/^\d{7,15}$/.test(changes.phone.replace(/\D/g, '')))) throw new DashboardError(400, 'Use a valid phone number.');
    await getDb().collection('users').updateOne({ _id: req.actor._id }, { $set: changes });
    res.json({ data: { id: String(req.actor._id), ...changes } });
  });

  router.delete('/users/me', async (req, res) => {
    const database = getDb();
    const session = getClient().startSession();
    try {
      await session.withTransaction(async () => {
        await database.collection('files').deleteMany({ ownerId: req.actor._id }, { session });
        await database.collection('hours').deleteMany({ volunteerId: req.actor._id }, { session });
        await database.collection('plans').deleteMany({ volunteerId: req.actor._id }, { session });
        await database.collection('ratings').deleteMany({ $or: [{ volunteerId: req.actor._id }, { organizationId: req.actor._id }] }, { session });
        await database.collection('users').deleteOne({ _id: req.actor._id }, { session });
        await database.collection('applications').deleteMany(req.actor.role === 'organizations'
          ? { organizationId: req.actor._id } : { volunteerId: req.actor._id }, { session });
        if (req.actor.role === 'organizations') await database.collection('listings').deleteMany({ organizationId: req.actor._id }, { session });
      });
    } finally { await session.endSession(); }
    res.status(204).end();
  });

  router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.type === 'entity.too.large') return res.status(413).json({ message: 'File exceeds the upload size limit.' });
    if (error instanceof DashboardError) return res.status(error.status).json({ message: error.message });
    if (error.code === 11000) return res.status(409).json({ message: 'You have already applied or reserved a place.' });
    console.error('Dashboard request failed:', error.message);
    res.status(500).json({ message: 'The dashboard request could not be completed.' });
  });
  return router;
}

export const dashboard = createDashboardRouter();
