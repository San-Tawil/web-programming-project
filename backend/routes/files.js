import { Router } from 'express';
import { DashboardError, objectId } from '../utils/request.js';

// All file reads run after the shared dashboard authentication and database-role check.
export async function sendFile(req, res, database, id) {
  const file = await database.collection('files').findOne({ _id: objectId(id) });
  if (!file) throw new DashboardError(404, 'File not found.');
  if (!file.ownerId.equals(req.actor._id)) {
    const allowed = req.actor.role === 'organizations' && await database.collection('applications').findOne({
      volunteerId: file.ownerId, organizationId: req.actor._id,
      status: { $in: ['Pending', 'Reserved', 'Accepted', 'Declined'] },
    });
    if (!allowed) throw new DashboardError(403, 'This file is private.');
  }
  res.set({
    'Content-Type': file.contentType,
    'Content-Disposition': `${file.kind === 'cv' ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(file.filename).replace(/'/g, '%27')}`,
    'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store',
  });
  res.send(Buffer.from(file.data.buffer.subarray(0, file.data.length())));
}

export function fileReads(getDb) {
  const router = Router();
  router.get('/files/:id', (req, res) => sendFile(req, res, getDb(), req.params.id));
  return router;
}
