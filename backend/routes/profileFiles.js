import { Router, raw } from 'express';
import { ObjectId } from 'mongodb';
import { sendFile } from './files.js';
import { DashboardError, objectId } from '../utils/request.js';

export function validateUpload(kind, bytes, type) {
  if (!['photo', 'cv'].includes(kind)) throw new DashboardError(400, 'Choose photo or cv.');
  if (!Buffer.isBuffer(bytes) || !bytes.length) throw new DashboardError(400, 'Select a nonempty file.');
  if (bytes.length > (kind === 'photo' ? 2 : 5) * 1024 * 1024) throw new DashboardError(413, 'Photo limit is 2 MB; CV limit is 5 MB.');
  const detected = bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? 'image/png'
    : bytes.subarray(0, 3).equals(Buffer.from([255,216,255])) ? 'image/jpeg'
    : bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP' ? 'image/webp'
    : bytes.subarray(0, 5).toString() === '%PDF-' ? 'application/pdf' : '';
  if (detected !== type || (kind === 'cv' ? type !== 'application/pdf' : !type.startsWith('image/'))) throw new DashboardError(415, 'The file contents must match a JPG, PNG, WebP photo or PDF CV.');
}

export function profileFiles(getDb, getClient) {
  const router = Router();
  router.put('/users/me/files/:kind', raw({ type: () => true, limit: '5mb' }), async (req, res) => {
    const { kind } = req.params;
    if (kind === 'cv' && req.actor.role !== 'volunteer') throw new DashboardError(403, 'CV uploads are for volunteer accounts.');
    const type = (req.get('content-type') || '').split(';')[0];
    validateUpload(kind, req.body, type);
    let name;
    try { name = decodeURIComponent(req.get('x-file-name') || (kind === 'cv' ? 'cv.pdf' : 'photo')); }
    catch { throw new DashboardError(400, 'Invalid filename.'); }
    name = name.replace(/[\x00-\x1f\x7f/\\]/g, '_').slice(0, 150);
    const updatedAt = new Date();
    const id = new ObjectId();
    const metadata = { name, size: req.body.length, type, path: `files/${id}`, version: String(id) };
    const session = getClient().startSession();
    try {
      await session.withTransaction(async () => {
        const result = await getDb().collection('users').updateOne({ _id: req.actor._id }, {
          $set: { [kind + 'FileId']: id, ...(kind === 'cv' && { cvName: name }) },
          $unset: { [kind]: '' },
        }, { session });
        if (!result.matchedCount) throw new DashboardError(401, 'Please log in again.');
        await getDb().collection('files').deleteMany({ ownerId: req.actor._id, kind }, { session });
        await getDb().collection('files').insertOne({ _id: id, ownerId: req.actor._id, kind,
          data: req.body, contentType: type, filename: name, size: req.body.length, updatedAt }, { session });
      });
    } finally { await session.endSession(); }
    res.json({ data: metadata });
  });
  router.get('/users/:id/files/:kind', async (req, res) => {
    const ownerId = objectId(req.params.id);
    if (!['photo', 'cv'].includes(req.params.kind)) throw new DashboardError(400, 'Unknown file type.');
    const owner = await getDb().collection('users').findOne({ _id: ownerId },
      { projection: { photoFileId: 1, cvFileId: 1 } });
    const id = owner?.[req.params.kind + 'FileId'];
    if (!id) throw new DashboardError(404, 'File not found.');
    await sendFile(req, res, getDb(), String(id));
  });
  return router;
}
