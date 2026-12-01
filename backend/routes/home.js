import { Router } from 'express';
import { publicListingFilter } from '../models/Listing.js';
import { db } from '../config/db.js';

export const home = Router();
home.get('/home', async (req, res) => {
  const listings = db.collection('listings');
  const [latest, counts] = await Promise.all([
    listings.find(publicListingFilter, { projection: {
      kind: 1, title: 1, description: 1, cause: 1, region: 1, location: 1,
      startTime: 1, endTime: 1, capacity: 1, signup: 1, status: 1, bring: 1,
      cancelled: 1, organizationId: 1, parentId: 1, date: 1,
    } }).sort({ createdAt: -1, _id: -1 }).limit(3).toArray(),
    listings.aggregate([{ $match: publicListingFilter }, { $group: {
      _id: null, listings: { $sum: 1 }, causes: { $addToSet: '$cause' }, regions: { $addToSet: '$region' },
    } }]).toArray(),
  ]);
  res.json({ data: {
    opportunities: latest.map(({ _id, date, organizationId, parentId, ...row }) => ({
      ...row, id: String(_id), organizationId: String(organizationId), closed: row.status !== 'Published',
      ...(parentId && { parentId: String(parentId) }), ...(date && { date: new Date(date).toISOString().slice(0, 10) }),
    })),
    summary: { listings: counts[0]?.listings || 0, causes: counts[0]?.causes.filter(Boolean).length || 0,
      regions: counts[0]?.regions.filter(Boolean).length || 0 },
  } });
});
