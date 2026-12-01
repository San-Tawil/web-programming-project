import bcrypt from 'bcrypt';
import { db } from '../config/db.js';
import { generateToken } from '../utils/auth.js';
import express from 'express';
import {
    isValidEmail, isValidPassword, isValidPhone, isValidWebsite
} from '../utils/validation.js';

export function createRegisterRouter(getDb = () => db) {
const router = express.Router();
const roles = ['volunteer', 'organizations'];
const text = (value) => (typeof value === 'string' ? value.trim() : '');
/**
 * @swagger
 * /api/auth/register:
 *   post:
 *     summary: Create a volunteer or organization account
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [role, name, email, password]
 *             properties:
 *               role:
 *                 type: string
 *                 enum: [volunteer, organizations]
 *               name:
 *                 type: string
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *                 format: password
 *               phone:
 *                 type: string
 *               website:
 *                 type: string
 *               location:
 *                 type: string
 *               contactName:
 *                 type: string
 *                 description: Required for organizations
 *               description:
 *                 type: string
 *                 description: Required for organizations (20+ characters)
 *     responses:
 *       201:
 *         description: Account created; returns a JWT and the user
 *       400:
 *         description: Invalid input
 *       409:
 *         description: Email already in use
 *       500:
 *         description: Server error
 */
router.post('/register', async (req, res, next) => {
    try {
        const body = req.body || {};
        const { role, password } = body;
        const name = text(body.name);
        const email = text(body.email).toLowerCase();
        const phone = text(body.phone);
        const website = text(body.website);
        const location = text(body.location);
        const contactName = text(body.contactName);
        const description = text(body.description);
        const fail = (message) => res.status(400).json({ message });

        if (!roles.includes(role)) return fail('Choose a valid account type.');
        if (!name || name.length > 100) return fail('Enter a valid name.');
        if (!isValidEmail(email)) return fail('Enter a valid email address.');
        if (typeof password === 'string' && Buffer.byteLength(password, 'utf8') > 72) {
            return fail('Password must be 72 bytes or fewer.');
        }
        if (!isValidPassword(password)) {
            return fail('Use at least 8 characters, including a letter, a number, and a special character.');
        }
        if (phone && !isValidPhone(phone)) return fail('Enter a valid phone number.');
        if (website && !isValidWebsite(website)) return fail('Enter a website URL starting with https:// or http://.');
        if (location.length > 200) return fail('Location is too long.');

        if (role === 'organizations') {
            if (!location) return fail('Enter where your organization is based.');
            if (!contactName) return fail('Enter a contact person.');
            if (description.length < 20 || description.length > 2000) {
                return fail('Describe your organization in 20 to 2000 characters.');
            }
        }
        const existing = await getDb().collection('users').findOne({ email });
        if (existing) {
            return res.status(409).json({ message: 'An account with this email already exists.' });
        }

               const passwordHash = await bcrypt.hash(password, 12);
        const user = {
            name, email, passwordHash, role,
            location, phone, website,
            ...(role === 'organizations' && { contactName, description }),
            createdAt: new Date(),
        };
        const result = await getDb().collection('users').insertOne(user);
        const id = result.insertedId.toString();

        res.status(201).json({
            token: generateToken(id, role),
            user: { id, name, email, role },
        });
    }     catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ message: 'An account with this email already exists.' });
        }
        next(error);
    }
});

return router;
}
export default createRegisterRouter();