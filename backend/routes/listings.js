import express from 'express';
import { ObjectId } from 'mongodb';
import { db, client } from '../config/db.js';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { beirutNow, validateListing } from '../utils/listingValidation.js';

const router = express.Router();

class ApiError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

const toId = (value) => {
    if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) {
        throw new ApiError(400, 'Expected a 24-character hexadecimal ID.');
    }
    return new ObjectId(value);
};

const dayOf = (date) => new Date(date).toISOString().slice(0, 10);
const startOf = (listing) => `${dayOf(listing.date)}T${listing.startTime || '00:00'}`;

const present = ({ _id, organizationId, parentId, date, ...row }) => ({
    ...row,
    id: String(_id),
    organizationId: String(organizationId),
    ...(parentId && { parentId: String(parentId) }),
    ...(date && { date: dayOf(date) }),
    closed: row.status !== 'Published',
});

// TODO: swap for Melissa's shared role middleware if it fits
async function requireOrganization(req, res, next) {
    try {
        const user = await db.collection('users').findOne(
            { _id: toId(req.user.id) },
            { projection: { passwordHash: 0 } }
        );
        if (!user) throw new ApiError(401, 'Please log in again.');
        if (user.role !== 'organizations') throw new ApiError(403, 'Only organizations can manage listings.');
        req.actor = user;
        next();
    } catch (error) {
        next(error);
    }
}

const guard = [authMiddleware, requireOrganization];

async function getOwnedListing(id, actor) {
    const listing = await db.collection('listings').findOne({ _id: toId(id) });
    if (!listing) throw new ApiError(404, 'Listing not found.');
    if (!listing.organizationId.equals(actor._id)) throw new ApiError(403, 'You do not own this listing.');
    return listing;
}

// ---- routes go above this line ----

router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof ApiError) return res.status(error.status).json({ message: error.message });
    console.error('Listings request failed:', error.message);
    res.status(500).json({ message: 'The listing request could not be completed.' });
});

export default router;