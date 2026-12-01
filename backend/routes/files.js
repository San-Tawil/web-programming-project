import express from 'express';
import { ObjectId } from 'mongodb';
import { db } from '../config/db.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = express.Router();
const isId = (value) => typeof value === 'string' && /^[a-f\d]{24}$/i.test(value);

/**
 * @swagger
 * /api/files/{id}:
 *   get:
 *     summary: Download a stored profile photo or CV
 *     tags: [Files]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { name: id, in: path, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: "The file" }
 *       401: { description: "Missing or expired token" }
 *       403: { description: "You cannot access this file" }
 *       404: { description: "File not found" }
 */
router.get('/:id', authMiddleware, async (req, res, next) => {
    try {
        if (!isId(req.params.id) || !isId(req.user?.id)) {
            return res.status(404).json({ message: 'File not found.' });
        }
        const file = await db.collection('files').findOne({ _id: new ObjectId(req.params.id) });
        if (!file) return res.status(404).json({ message: 'File not found.' });

        const actorId = new ObjectId(req.user.id);
        let allowed = file.kind === 'photo' || file.ownerId.equals(actorId);

        // A CV is private: its owner, or an organization the volunteer applied to
        if (!allowed) {
            const actor = await db.collection('users').findOne({ _id: actorId }, { projection: { role: 1 } });
            allowed = actor?.role === 'organizations' && Boolean(
                await db.collection('applications').findOne(
                    { organizationId: actorId, volunteerId: file.ownerId },
                    { projection: { _id: 1 } }
                )
            );
        }
        if (!allowed) return res.status(403).json({ message: 'You cannot access this file.' });

        const bytes = Buffer.from(file.data.buffer.subarray(0, file.data.length()));
        res.set({
            'Content-Type': file.contentType,
            'Content-Disposition': `${file.kind === 'cv' ? 'attachment' : 'inline'}; filename="${file.filename}"`,
            'X-Content-Type-Options': 'nosniff',
            'Cache-Control': 'private, max-age=300',
        });
        res.send(bytes);
    } catch (error) {
        next(error);
    }
});

export default router;