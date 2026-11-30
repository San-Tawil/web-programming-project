import bcrypt from 'bcrypt';
import express from 'express';
import { verifyPassword, generateToken } from '../utils/auth.js';
import {db} from '../config/db.js';

export function createAuthRouter(getDb = () => db) {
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
 */

// Registration returns the same session shape as login.
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, role, phone = '', website = '', location = '', contactName = '', description = '' } = req.body || {};
    const strings = { name, email, password, phone, website, location, contactName, description };
    if (Object.values(strings).some(value => typeof value !== 'string' || value.length > 2000) || !name.trim() || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !['volunteer', 'organizations'].includes(role)) return res.status(400).json({ message: 'Enter valid account details and choose a role.' });
    if (password.length < 8 || password.length > 72 || Buffer.byteLength(password) > 72 || !/[a-z]/i.test(password) || !/[0-9]/.test(password) || !/[^a-z0-9\s]/i.test(password)) return res.status(400).json({ message: 'Use 8–72 characters including a letter, number and special character.' });
    if (phone && (!/^\+?[0-9().\s-]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, '')))) return res.status(400).json({ message: 'Enter a valid phone number.' });
    if (website) {
      try { const parsed = new URL(website); if (!['https:', 'http:'].includes(parsed.protocol)) throw new Error(); }
      catch { return res.status(400).json({ message: 'Enter a valid website URL.' }); }
    }
    if (role === 'organizations' && (!contactName.trim() || description.trim().length < 20)) return res.status(400).json({ message: 'Enter a contact person and an organization description of at least 20 characters.' });
    const normalizedEmail = email.trim().toLowerCase();
    if (await getDb().collection('users').findOne({ email: normalizedEmail })) return res.status(409).json({ message: 'An account with this email already exists.' });
    const user = { name: name.trim(), email: normalizedEmail, role, phone: phone.trim(), website: website.trim(), location: location.trim(),
      ...(role === 'organizations' && { contactName: contactName.trim(), description: description.trim() }), passwordHash: await bcrypt.hash(password, 12), createdAt: new Date() };
    const result = await getDb().collection('users').insertOne(user);
    res.status(201).json({ token: generateToken(String(result.insertedId), role), user: { id: String(result.insertedId), name: user.name, email: user.email, role, phone: user.phone, website: user.website, location: user.location } });
  } catch (error) { if (error.code === 11000) return res.status(409).json({ message: 'An account with this email already exists.' }); next(error); }
});

// Login
router.post('/login',async(req,res,next)=>{
    try{
        const {email,password}=req.body || {};

        //validate inputs
        if(!email || !password ||
            typeof email!=='string' ||
            typeof password!=='string'){
            return res.status(400).json({
                message:'Email and password are required'
            });
        }

        //find the user
        const user=await getDb().collection('users').findOne({
            email:email.trim().toLowerCase()
        });

        //check email and password
        if(!user || !await verifyPassword(password,user.passwordHash)){
            return res.status(401).json({
                message:'Invalid email or password'
            });
        }

        //generate JWT token
        const token=generateToken(user._id.toString(),user.role);

        //return token and user information
        res.status(200).json({
            token:token,
            user:{
                id:user._id.toString(),
                name:user.name,
                email:user.email,
                role:user.role
            }
        });

    }catch(error){
        next(error);
    }
});

return router;
}
export default createAuthRouter();