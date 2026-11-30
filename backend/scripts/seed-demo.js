import bcrypt from 'bcrypt';
import { ObjectId } from 'mongodb';
import { connectDB, db, client } from '../config/db.js';

// Explicit development command; passwords and listings are preserved. The legacy sample volunteer is renamed in place.
try {
  await connectDB();
  const legacyVolunteer = await db.collection('users').findOne({ email: 'maya@example.com', name: 'Maya Haddad', role: 'volunteer' });
  const hassan = await db.collection('users').findOne({ email: 'hassan@example.com' });
  if (legacyVolunteer && !hassan) {
    // Keep the existing ID so reservations and reviewed applications remain attached.
    await db.collection('users').updateOne({ _id: legacyVolunteer._id }, { $set: { name: 'Hassan El Tawil', email: 'hassan@example.com' } });
  }
  for (const account of [
    { name: 'Hassan El Tawil', email: 'hassan@example.com', role: 'volunteer', password: 'Volunteer123!' },
    { name: 'Melissa Mourad', email: 'melissa@example.com', role: 'volunteer', password: 'Volunteer123!' },
    { name: 'AidConnect Community', email: 'team@aidconnect.example', role: 'organizations', password: 'Organizer123!' },
  ]) {
    const { password, ...profile } = account;
    await db.collection('users').updateOne({ email: profile.email }, { $setOnInsert: {
      ...profile, passwordHash: await bcrypt.hash(password, 12), location: 'Beirut', createdAt: new Date(),
    } }, { upsert: true });
  }
  const organization = await db.collection('users').findOne({ email: 'team@aidconnect.example' });
  if (organization.role !== 'organizations') throw new Error('The demo organization email belongs to another role. No listings were seeded.');
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + 7);
  date.setUTCHours(0, 0, 0, 0);
  const records = [
    { _id: new ObjectId('000000000000000000000101'), kind: 'shift', title: 'Coastal cleanup', cause: 'Environment', signup: 'open', date },
    { _id: new ObjectId('000000000000000000000102'), kind: 'shift', title: 'After-school homework club', cause: 'Education', signup: 'approval', date },
    { _id: new ObjectId('000000000000000000000103'), kind: 'opportunity', title: 'Community food support', cause: 'Food support', signup: 'approval' },
  ];
  for (const record of records) await db.collection('listings').updateOne({ _id: record._id }, { $setOnInsert: {
    ...record, organizationId: organization._id, organizer: organization.name, description: 'Development sample listing for testing the dashboard workflows.',
    location: 'Beirut', region: 'Beirut', capacity: 8, status: 'Published', startTime: '09:00', endTime: '11:00', createdAt: new Date(),
  } }, { upsert: true });
  console.log('Demo accounts and listings are available. Existing credentials and listings were preserved. See docs/dashboard-api.md for demo login details.');
} finally { await client?.close(); }
