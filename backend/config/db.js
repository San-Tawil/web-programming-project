import mongoose from 'mongoose';
export let db;
export let client;
export async function connectDB() {
  await mongoose.connect(process.env.MONGO_URI);
  db = mongoose.connection.db;
  client = mongoose.connection.getClient();
  await db.collection('applications').createIndex({ listingId: 1, volunteerId: 1 }, { unique: true });
  await db.collection('applications').createIndex({ organizationId: 1, createdAt: -1 });
  await db.collection('applications').createIndex({ volunteerId: 1, createdAt: -1 });
  await db.collection('profileFiles').createIndex({ ownerId: 1, kind: 1 }, { unique: true });
  await db.collection('users').createIndex({ email: 1 }, { unique: true });
  await db.collection('plans').createIndex({ volunteerId: 1, listingId: 1 }, { unique: true });
  await db.collection('ratings').createIndex({ volunteerId: 1, organizationId: 1 }, { unique: true });
  console.log('MongoDB connected');
}
