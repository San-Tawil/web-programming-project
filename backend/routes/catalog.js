import { Router } from 'express';
import { Listing, publicListingFilter } from '../models/Listing.js';
import { PublicOrganization, organizationFields, organizationRoles } from '../models/PublicOrganization.js';
import mongoose from 'mongoose';

export const catalog = Router();
const fields = 'kind title description region cause location date startTime endTime capacity bring signup organizationId parentId status';
const allowed = ['q', 'region', 'cause', 'from', 'to', 'page', 'limit'];

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function checkId(id) {
  if (!/^[a-f\d]{24}$/i.test(id)) throw new RequestError(400, 'Expected a 24-character hexadecimal ID.');
}

function positiveInteger(value, fallback, max, key) {
  if (value === undefined) return fallback;
  if (!/^[1-9]\d*$/.test(value) || Number(value) > max)
    throw new RequestError(400, key + ' must be an integer between 1 and ' + max + '.');
  return Number(value);
}

function day(value) {
  const result = new Date(value + 'T00:00:00.000Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(+result) || result.toISOString().slice(0, 10) !== value)
    throw new RequestError(400, 'Dates must be valid YYYY-MM-DD calendar dates.');
  return result;
}

function parseQuery(query) {
  for (const [key, value] of Object.entries(query)) {
    if (!allowed.includes(key) || typeof value !== 'string' || value.length > 200)
      throw new RequestError(400, 'Unknown, repeated or oversized query parameter.');
  }
  const match = { ...publicListingFilter };
  if (query.q?.trim()) {
    const escaped = query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    match.$or = ['title','description','location'].map(field => ({ [field]: new RegExp(escaped, 'i') }));
  }
  for (const field of ['region','cause']) if (query[field]?.trim()) match[field] = query[field].trim();
  if (query.from !== undefined || query.to !== undefined) {
    match.date = {};
    if (query.from !== undefined) match.date.$gte = day(query.from);
    if (query.to !== undefined) {
      const end = day(query.to);
      if (end < match.date.$gte) throw new RequestError(400, 'End date must follow the start date.');
      end.setUTCDate(end.getUTCDate() + 1);
      match.date.$lt = end;
    }
  }
  return { match, page: positiveInteger(query.page, 1, 1000000, 'page'), limit: positiveInteger(query.limit, 12, 100, 'limit') };
}

function organization(id) {
  checkId(id);
  return PublicOrganization.findOne({ _id: id, role: { $in: organizationRoles } })
    .select(organizationFields).lean().orFail(() => new RequestError(404, 'Organization not found.'));
}

async function presentListings(records) {
    const orgs = await PublicOrganization.find({
        _id: { $in: records.map(row => row.organizationId) },
        role: { $in: organizationRoles }
    }).select('name').lean();

    const names = new Map(orgs.map(row => [String(row._id), row.name]));

    // Count confirmed applications for each listing
    const counts = await mongoose.connection.db.collection('applications').aggregate([
        {
            $match: {
                listingId: { $in: records.map(row => row._id) },
                status: { $in: ['Reserved', 'Accepted'] }
            }
        },
        {
            $group: { _id: '$listingId', total: { $sum: 1 } }
        }
    ]).toArray();

    const filled = new Map(counts.map(row => [String(row._id), row.total]));

    return records.map(({ _id, ...row }) => ({
        ...row,
        id: String(_id),
        organizer: names.get(String(row.organizationId)) || null,
        confirmedCount: filled.get(String(_id)) || 0
    }));
}

function collection(kind, scoped = false) {
  return async (req, res) => {
    const { match, page, limit } = parseQuery(req.query);
    if (kind) match.kind = kind;
    if (scoped) match.organizationId = (await organization(req.params.id))._id;
    const choices = { ...publicListingFilter, kind };
    const [records, total, options] = await Promise.all([
      Listing.find(match).select(fields).sort({ date: 1, _id: 1 }).skip((page - 1) * limit).limit(limit).lean(),
      Listing.countDocuments(match),
      scoped ? null : Promise.all([Listing.distinct('region', choices), Listing.distinct('cause', choices)])
    ]);
    const response = { data: await presentListings(records), pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
    if (options) response.filters = { region: options[0].sort(), cause: options[1].sort() };
    res.json(response);
  };
}

for (const [path, kind] of [['opportunities', 'opportunity'], ['shifts', 'shift']]) {
  catalog.get('/' + path, collection(kind));
  catalog.get('/organizations/:id/' + path, collection(kind, true));
  catalog.get('/' + path + '/:id', async (req, res) => {
    checkId(req.params.id);
    const listing = await Listing.findOne({ _id: req.params.id, kind, ...publicListingFilter }).select(fields).lean();
    if (!listing) throw new RequestError(404, 'Listing not found.');
    const [data] = await presentListings([listing]);
    res.json({ data });
  });
}
catalog.get('/organizations/:id', async (req, res) => {
  const { _id, ...profile } = await organization(req.params.id);
  res.json({ data: { id: String(_id), ...profile } });
});

catalog.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof RequestError) return res.status(err.status).json({ error: { message: err.message } });
  res.status(500).json({ error: { message: 'Unable to load catalog data.' } });
});
