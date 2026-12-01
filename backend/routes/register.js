import { ObjectId, Binary } from 'mongodb';
import { acceptUploads, checkUpload, detectType, safeFilename } from '../utils/fileUpload.js';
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
 *     description: "Send JSON, or multipart/form-data when uploading a photo or CV (volunteers only)."
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [role, name, email, password]
 *             properties:
 *               role: { type: string, enum: [volunteer, organizations] }
 *               name: { type: string, maxLength: 100 }
 *               email: { type: string, format: email }
 *               password: { type: string, format: password, description: "8 to 72 bytes, with a capital letter, a number and a special character" }
 *               phone: { type: string }
 *               website: { type: string, description: "Must start with http:// or https://" }
 *               location: { type: string }
 *               contactName: { type: string, description: "Required for organizations" }
 *               description: { type: string, description: "Required for organizations, 20 to 2000 characters" }
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [role, name, email, password]
 *             properties:
 *               role: { type: string, enum: [volunteer, organizations] }
 *               name: { type: string, maxLength: 100 }
 *               email: { type: string, format: email }
 *               password: { type: string, format: password, description: "8 to 72 bytes, with a capital letter, a number and a special character" }
 *               phone: { type: string }
 *               website: { type: string, description: "Must start with http:// or https://" }
 *               location: { type: string }
 *               contactName: { type: string, description: "Required for organizations" }
 *               description: { type: string, description: "Required for organizations, 20 to 2000 characters" }
 *               photo: { type: string, format: binary, description: "Volunteers only. JPG, PNG or WebP up to 2 MB" }
 *               cv: { type: string, format: binary, description: "Volunteers only. PDF up to 5 MB" }
 *     responses:
 *       201:
 *         description: "Account created; returns a JWT and the user"
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 token: { type: string }
 *                 user:
 *                   type: object
 *                   properties:
 *                     id: { type: string }
 *                     name: { type: string }
 *                     email: { type: string }
 *                     role: { type: string }
 *                     photoFileId: { type: string, description: "Present when a photo was uploaded" }
 *                     cvFileId: { type: string, description: "Present when a CV was uploaded" }
 *                     cvName: { type: string }
 *       400: { description: "Invalid input or an invalid file" }
 *       409: { description: "An account with this email already exists" }
 *       500: { description: "Server error" }
 */
router.post('/register', acceptUploads, async (req, res, next) => {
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
            return fail('Use at least 8 characters, including a capital letter, a number, and a special character.');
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
        const photo = role === 'volunteer' ? req.files?.photo?.[0] : undefined;
        const cv = role === 'volunteer' ? req.files?.cv?.[0] : undefined;
        const fileError = checkUpload(photo, 'photo') || checkUpload(cv, 'cv');
        if (fileError) return fail(fileError);
        const existing = await getDb().collection('users').findOne({ email });
        if (existing) {
            return res.status(409).json({ message: 'An account with this email already exists.' });
        }

        const passwordHash = await bcrypt.hash(password, 12);
        const userId = new ObjectId();
        const files = getDb().collection('files');
        const savedFiles = [];

        const saveFile = async (file, kind) => {
            const { insertedId } = await files.insertOne({
                ownerId: userId,
                kind,
                filename: safeFilename(file.originalname),
                contentType: detectType(file.buffer),
                size: file.size,
                data: new Binary(file.buffer),
                createdAt: new Date(),
            });
            savedFiles.push(insertedId);
            return insertedId;
        };

        const photoFileId = photo ? await saveFile(photo, 'photo') : undefined;
        const cvFileId = cv ? await saveFile(cv, 'cv') : undefined;

        const user = {
            _id: userId,
            name, email, passwordHash, role,
            location, phone, website,
            ...(role === 'organizations' && { contactName, description }),
            ...(photoFileId && { photoFileId }),
            ...(cvFileId && { cvFileId, cvName: safeFilename(cv.originalname) }),
            createdAt: new Date(),
        };
        try {
            await getDb().collection('users').insertOne(user);
        } catch (insertError) {
            // do not leave orphaned files behind if the user could not be created
            if (savedFiles.length) await files.deleteMany({ _id: { $in: savedFiles } });
            throw insertError;
        }
        const id = userId.toString();

        res.status(201).json({
            token: generateToken(id, role),
            user: {
                id, name, email, role,
                ...(photoFileId && { photoFileId: String(photoFileId) }),
                ...(cvFileId && { cvFileId: String(cvFileId), cvName: user.cvName }),
            },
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
