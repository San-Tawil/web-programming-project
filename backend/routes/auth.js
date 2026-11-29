import express from 'express';
import { verifyPassword, generateToken } from '../utils/auth.js';

const router=express.Router();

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
 *       501:
 *         description: Database integration pending
 */

// Login
router.post('/login', async (req, res, next) => {
    try {
        const { email, password }=req.body;

        if (!email ||!password ||
            typeof email!=='string' ||
            typeof password!=='string') {
            return res.status(400).json({
                message: 'Email and password are required'
            });
        }

        // TODO: Retrieve the user from the database

        return res.status(501).json({
            message: 'Database integration pending'
        });

    } catch (error) {
        next(error);
    }
});

export default router;