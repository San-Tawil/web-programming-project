import express from 'express';
import { verifyPassword, generateToken } from '../utils/auth.js';
import { db } from '../config/db.js';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { ObjectId } from 'mongodb';
import { createRegisterRouter } from './register.js';

export function createAuthRouter(getDb = () => db) {
const router = express.Router();
router.use(createRegisterRouter(getDb));

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Log in to AidConnect
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *                 format: password
 *     responses:
 *       200:
 *         description: Login successful
 *       400:
 *         description: Missing or invalid input
 *       401:
 *         description: Invalid credentials
 *       500:
 *         description: Server error
 */

// Login
router.post('/login', async (req, res, next) => {
    try {
        const { email, password } = req.body || {};

        //validate inputs
        if (!email || !password ||
            typeof email !== 'string' ||
            typeof password !== 'string') {
            return res.status(400).json({
                message: 'Email and password are required'
            });
        }

        //find the user
        const user = await getDb().collection('users').findOne({
            email: email.trim().toLowerCase()
        });

        //check email and password
        if (!user || !await verifyPassword(password, user.passwordHash)) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        //generate JWT token
        const token = generateToken(user._id.toString(), user.role);

        //return token and user information
        res.status(200).json({
            token: token,
            user: {
                id: user._id.toString(),
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        next(error);
    }
});

/**
 * @swagger
 * /api/auth/me:
 *   get:
 *     summary: Get the currently logged-in user
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User retrieved successfully
 *       401:
 *         description: Missing, invalid or expired token
 *       404:
 *         description: User not found
 *       500:
 *         description: Server error
 */

router.get('/me', authMiddleware, async (req, res, next) => {
    try {
        //find the currently logged-in user
        const user = await getDb().collection('users').findOne(
            { _id: new ObjectId(req.user.id) },
            { projection: { passwordHash: 0 } }
        );

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const { _id, ...userData } = user;

        res.status(200).json({
            ...userData,
            id: _id.toString()
        });

    } catch (error) {
        next(error);
    }
});

return router;
}
export default createAuthRouter();