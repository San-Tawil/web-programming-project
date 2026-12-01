import {MongoClient} from 'mongodb';

export let db;
export let client;

export const connectDB=async()=>{
    client=new MongoClient(process.env.MONGO_URI);
    await client.connect();
    db=client.db();
    await db.collection('applications').createIndex({ listingId: 1, volunteerId: 1 }, { unique: true });
    await db.collection('applications').createIndex({ organizationId: 1, createdAt: -1 });
    await db.collection('applications').createIndex({ volunteerId: 1, createdAt: -1 });
    await db.collection('users').createIndex({ email: 1 }, { unique: true });
    console.log('MongoDB connected');
};
