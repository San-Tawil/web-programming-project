import mongoose from 'mongoose';

export let db;
export let client;

export async function connectDB() {
  await mongoose.connect(process.env.MONGO_URI);
  // Login continues to use the native users collection through the same client.
  client = mongoose.connection.getClient();
  db = mongoose.connection.db;
  await db.collection('applications').createIndex({ listingId: 1, volunteerId: 1 }, { unique: true });
  await db.collection('applications').createIndex({ organizationId: 1, createdAt: -1 });
  await db.collection('applications').createIndex({ volunteerId: 1, createdAt: -1 });
  await db.collection('users').createIndex({ email: 1 }, { unique: true });
  await db.collection('files').createIndex({ ownerId: 1, kind: 1 });
  console.log('MongoDB connected');
}
