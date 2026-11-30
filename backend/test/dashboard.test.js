import assert from 'node:assert/strict';
import { test, describe, before, after } from 'node:test';
import { randomUUID } from 'node:crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import { MongoClient, ObjectId } from 'mongodb';
import { assertOpen, assertCapacity, objectId, createDashboardRouter } from '../routes/dashboard.js';

const failure = (fn, status) => assert.throws(fn, error => error.status === status);
test('listing IDs reject objects, malformed strings and missing values', () => {
  for (const value of [undefined, {}, { $ne: null }, '', 'demo-listing']) failure(() => objectId(value), 400);
  assert.ok(objectId('1234567890abcdef12345678') instanceof ObjectId);
});
test('closed, draft and past listings cannot accept new signups', () => {
  failure(() => assertOpen(null), 404);
  for (const listing of [{ status: 'Draft' }, { status: 'Closed' }, { status: 'Published', cancelled: true }]) failure(() => assertOpen(listing), 409);
  failure(() => assertOpen({ status: 'Published', date: new Date('2026-01-02'), startTime: '10:00' }, new Date('2026-01-02T08:00Z')), 409);
});
test('Beirut summer time is applied when closing a scheduled listing', () => {
  const listing = { status: 'Published', date: new Date('2026-07-02'), startTime: '10:00' };
  assert.doesNotThrow(() => assertOpen(listing, new Date('2026-07-02T06:59Z')));
  failure(() => assertOpen(listing, new Date('2026-07-02T07:00Z')), 409);
});
test('capacity must be specified and never exceeded', () => {
  for (const capacity of [undefined, -1, 0, 1.5, '3']) failure(() => assertCapacity({ capacity }, 0), 409);
  failure(() => assertCapacity({ capacity: 2 }, 2), 409);
  assert.doesNotThrow(() => assertCapacity({ capacity: 2 }, 1));
});

test('protected HTTP routes reject unauthenticated requests before accessing the database', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api', createDashboardRouter(() => { throw new Error('Database must not be used'); }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    for (const [path, method] of [['dashboard', 'GET'], ['applications', 'POST'], ['users/me', 'DELETE']]) {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/api/${path}`, { method });
      assert.equal(response.status, 401);
    }
  } finally { await new Promise(resolve => server.close(resolve)); }
});

// This suite only writes to a new disposable database, never the application's database.
const uri = process.env.DASHBOARD_TEST_MONGO_URI;
describe('dashboard MongoDB HTTP integration', { skip: !uri && 'Set DASHBOARD_TEST_MONGO_URI to a test replica set or Atlas URI' }, () => {
  let connection, database, server, base;
  const secret = 'test-only-' + randomUUID();
  const previousSecret = process.env.JWT_SECRET;
  const org = new ObjectId(), otherOrg = new ObjectId(), volunteer = new ObjectId(), otherVolunteer = new ObjectId();
  const openId = new ObjectId(), approvalId = new ObjectId();
  const databaseName = 'ac_dash_' + randomUUID().replaceAll('-', '').slice(0, 24);
  async function request(path, actor, method = 'GET', body, expected = 200) {
    const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwt.sign({ id: String(actor), role: 'ignored' }, secret) }, ...(body && { body: JSON.stringify(body) }) });
    const result = response.status === 204 ? null : await response.json();
    assert.equal(response.status, expected, JSON.stringify(result));
    return result;
  }
  before(async () => {
    connection = await new MongoClient(uri, { serverSelectionTimeoutMS: 10000, connectTimeoutMS: 10000 }).connect();
    database = connection.db(databaseName);
    process.env.JWT_SECRET = secret;
    await database.collection('users').insertMany([
      { _id: org, name: 'Organizer', role: 'organizations' }, { _id: otherOrg, name: 'Other organizer', role: 'organizations' },
      { _id: volunteer, name: 'Volunteer', role: 'volunteer', passwordHash: 'never-return-this' }, { _id: otherVolunteer, name: 'Other volunteer', role: 'volunteer' },
    ]);
    await database.collection('listings').insertMany([
      { _id: openId, kind: 'opportunity', organizationId: org, title: 'Open program', capacity: 1, status: 'Published', signup: 'open' },
      { _id: approvalId, kind: 'opportunity', organizationId: org, title: 'Approval program', capacity: 1, status: 'Published', signup: 'approval' },
    ]);
    await database.collection('applications').createIndex({ listingId: 1, volunteerId: 1 }, { unique: true });
    const app = express();
    app.use(express.json());
    app.use('/api', createDashboardRouter(() => database, () => connection));
    server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    base = `http://127.0.0.1:${server.address().port}/api/`;
  });
  after(async () => {
    if (server) await new Promise(resolve => server.close(resolve));
    try {
      if (database?.databaseName === databaseName) await database.dropDatabase();
    } finally {
      await connection?.close();
      if (previousSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = previousSecret;
    }
  });
  test('reservations, duplicate/full checks, tenant protection and withdrawal persist', async () => {
    const created = (await request('applications', volunteer, 'POST', { listingId: String(openId) }, 201)).data;
    assert.equal(created.status, 'Reserved');
    await request('applications', volunteer, 'POST', { listingId: String(openId) }, 409);
    await request('applications', otherVolunteer, 'POST', { listingId: String(openId) }, 409);
    await request(`applications/${created.id}/cancel`, otherVolunteer, 'PATCH', undefined, 403);
    await request(`applications/${created.id}/cancel`, volunteer, 'PATCH');
    await request(`applications/${created.id}/cancel`, volunteer, 'PATCH');
    const next = await request('applications', otherVolunteer, 'POST', { listingId: String(openId) }, 201);
    assert.equal(next.data.status, 'Reserved');
  });
  test('only the owning organizer reviews pending requests and cannot accept beyond capacity', async () => {
    const one = (await request('applications', volunteer, 'POST', { listingId: String(approvalId) }, 201)).data;
    const two = (await request('applications', otherVolunteer, 'POST', { listingId: String(approvalId) }, 201)).data;
    await request(`applications/${one.id}/review`, otherOrg, 'PATCH', { status: 'Accepted' }, 403);
    await request(`applications/${one.id}/review`, volunteer, 'PATCH', { status: 'Accepted' }, 403);
    await request(`applications/${one.id}/review`, org, 'PATCH', { status: 'Accepted' });
    await request(`applications/${two.id}/review`, org, 'PATCH', { status: 'Accepted' }, 409);
    await request(`applications/${two.id}/review`, org, 'PATCH', { status: 'Declined' });
    const own = await request('applications', volunteer);
    assert.ok(own.data.every(row => row.volunteerId === String(volunteer)));
    const dashboard = await request('dashboard', org);
    assert.equal(dashboard.data.summary.confirmed, 2);
    assert.ok(!JSON.stringify(dashboard).includes('never-return-this'));
  });
  test('concurrent attempts to reserve the last place produce exactly one winner', async () => {
    const listing = (await database.collection('listings').insertOne({ kind: 'opportunity', organizationId: org, capacity: 1, status: 'Published', signup: 'open' })).insertedId;
    const results = await Promise.all([volunteer, otherVolunteer].map(actor => fetch(base + 'applications', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwt.sign({ id: String(actor) }, secret) }, body: JSON.stringify({ listingId: String(listing) }),
    })));
    assert.deepEqual(results.map(result => result.status).sort(), [201, 409]);
    assert.equal(await database.collection('applications').countDocuments({ listingId: listing, status: 'Reserved' }), 1);
  });
  test('profiles reject privilege changes and deletion removes only the authenticated account', async () => {
    await request('users/me', volunteer, 'PATCH', { role: 'organizations' }, 400);
    await request('users/me', volunteer, 'PATCH', { name: 'Updated volunteer' });
    assert.equal((await request('dashboard', volunteer)).data.profile.name, 'Updated volunteer');
    await request('users/me', volunteer, 'DELETE', undefined, 204);
    await request('dashboard', volunteer, 'GET', undefined, 401);
    assert.ok(await database.collection('users').findOne({ _id: otherVolunteer }));
    assert.equal(await database.collection('applications').countDocuments({ volunteerId: volunteer }), 0);
  });
  test('organization deletion removes owned listings and their applications while preserving other organizations', async () => {
    const otherListing = (await database.collection('listings').insertOne({ organizationId: otherOrg, kind: 'opportunity', status: 'Published', capacity: 2 })).insertedId;
    const otherApplication = (await database.collection('applications').insertOne({ organizationId: otherOrg, listingId: otherListing, volunteerId: otherVolunteer, status: 'Reserved' })).insertedId;
    await request('users/me', org, 'DELETE', undefined, 204);
    await request('dashboard', org, 'GET', undefined, 401);
    assert.equal(await database.collection('listings').countDocuments({ organizationId: org }), 0);
    assert.equal(await database.collection('applications').countDocuments({ organizationId: org }), 0);
    assert.ok(await database.collection('listings').findOne({ _id: otherListing }));
    assert.ok(await database.collection('applications').findOne({ _id: otherApplication }));
    assert.ok(await database.collection('users').findOne({ _id: otherOrg }));
  });
});
