import { Router } from 'express';
import { db } from '../config/db.js';

export function createContactRouter(getDb = () => db) {
  const router = Router();
  router.post('/contact', async (req, res, next) => {
    const { name, email, message } = req.body || {};
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 120 ||
        typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
        typeof message !== 'string' || !message.trim() || message.trim().length > 5000) {
      return res.status(400).json({ message: 'Enter your name, a valid email, and a message of up to 5,000 characters.' });
    }
    try {
      await getDb().collection('messages').insertOne({
        name: name.trim(), email: email.trim().toLowerCase(), message: message.trim(), createdAt: new Date(),
      });
      res.status(201).json({ data: { message: 'Your message has been received.' } });
    } catch (error) { next(error); }
  });
  return router;
}

export const contact = createContactRouter();
