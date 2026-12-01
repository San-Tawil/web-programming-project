import { Router } from 'express';
import { DashboardError, objectId, hasStarted } from '../utils/request.js';

export function activity(getDb) {
  const router = Router();
  router.post('/hours', async (req, res) => {
    if (req.actor.role !== 'volunteer') throw new DashboardError(403, 'Volunteers only.');
    const { title, date, hours } = req.body || {};
    const parsed = new Date(`${date}T00:00:00Z`);
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Beirut' }).format(new Date());
    if (typeof title !== 'string' || !title.trim() || title.length > 200 || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)
      || !Number.isFinite(+parsed) || parsed.toISOString().slice(0, 10) !== date || date > today || typeof hours !== 'number' || !Number.isFinite(hours) || hours <= 0 || hours > 24) throw new DashboardError(400, 'Enter an activity, a past or current date, and hours between 0 and 24.');
    const entry = { volunteerId: req.actor._id, title: title.trim(), date, hours, createdAt: new Date() };
    const result = await getDb().collection('hours').insertOne(entry);
    res.status(201).json({ data: { id: String(result.insertedId), ...entry } });
  });
  router.delete('/hours/:id', async (req, res) => {
    if (req.actor.role !== 'volunteer') throw new DashboardError(403, 'Volunteers only.');
    await getDb().collection('hours').deleteOne({ _id: objectId(req.params.id), volunteerId: req.actor._id });
    res.status(204).end();
  });
  router.put('/plans/:id', async (req, res) => {
    if (req.actor.role !== 'volunteer') throw new DashboardError(403, 'Volunteers only.');
    if (typeof req.body?.planned !== 'boolean') throw new DashboardError(400, 'planned must be true or false.');
    const listingId = objectId(req.params.id);
    const filter = { volunteerId: req.actor._id, listingId };
    if (req.body.planned) {
      const listing = await getDb().collection('listings').findOne({ _id: listingId, kind: 'shift', status: 'Published' });
      if (!listing || !listing.date || hasStarted(listing)) throw new DashboardError(409, 'Choose an upcoming published shift.');
      await getDb().collection('plans').updateOne(filter, { $setOnInsert: { createdAt: new Date() } }, { upsert: true });
    } else await getDb().collection('plans').deleteOne(filter);
    res.json({ data: { planned: req.body.planned } });
  });
  router.put('/volunteers/:id/rating', async (req, res) => {
    if (req.actor.role !== 'organizations') throw new DashboardError(403, 'Organizations only.');
    const volunteerId = objectId(req.params.id);
    const stars = req.body?.stars;
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new DashboardError(400, 'Choose 1 to 5 stars.');
    const application = await getDb().collection('applications').findOne({ volunteerId, organizationId: req.actor._id, status: { $in: ['Reserved', 'Accepted'] } });
    if (!application) throw new DashboardError(403, 'You can rate only confirmed volunteers from your listings.');
    await getDb().collection('ratings').updateOne({ volunteerId, organizationId: req.actor._id }, { $set: { stars, updatedAt: new Date() } }, { upsert: true });
    res.json({ data: { stars } });
  });
  return router;
}
