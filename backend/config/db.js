import mongoose from 'mongoose';

export let db;

export async function connectDB() {
  await mongoose.connect(process.env.MONGO_URI);
  // Login continues to use the native users collection through the same client.
  db = mongoose.connection.db;
  console.log('MongoDB connected');
}
