import assert from 'node:assert/strict';
import { test, describe, before, after } from 'node:test';
import { randomUUID } from 'node:crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { MongoClient, ObjectId } from 'mongodb';
import { createAuthRouter } from '../routes/auth.js';
import { createContactRouter } from '../routes/contact.js';
import { validateUpload } from '../routes/profileFiles.js';
import { validateListing } from '../routes/listingWrites.js';
import { assertOpen, assertCapacity, objectId, createDashboardRouter } from '../routes/dashboard.js';

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=', 'base64');
const pdf = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n%%EOF');
const failure = (fn, status) => assert.throws(fn, error => error.status === status);
test('expired JWTs are rejected before a protected action runs', () => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'expired-token-test-secret';
  try {
    const token = jwt.sign({ id: String(new ObjectId()), role: 'volunteer' }, process.env.JWT_SECRET, { expiresIn: -1 });
    let status;
    const response = { status(value) { status = value; return this; }, json(body) { assert.match(body.message, /expired/); } };
    authMiddleware({ headers: { authorization: 'Bearer ' + token } }, response, () => assert.fail('Expired token reached a protected action'));
    assert.equal(status, 401);
  } finally {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }
});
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

test('upload validation rejects spoofed types, unknown kinds and oversized files', () => {
  assert.doesNotThrow(() => validateUpload('photo', png, 'image/png'));
  assert.doesNotThrow(() => validateUpload('cv', pdf, 'application/pdf'));
  failure(() => validateUpload('photo', pdf, 'image/png'), 415);
  failure(() => validateUpload('cv', png, 'image/png'), 415);
  failure(() => validateUpload('photo', Buffer.alloc(2 * 1024 * 1024 + 1), 'image/png'), 413);
  failure(() => validateUpload('cv', Buffer.alloc(0), 'application/pdf'), 400);
});
test('listing writes validate ownership fields, capacity, dates and time order', () => {
  const listing = { kind: 'opportunity', title: 'Test', description: 'Description', cause: 'Education', location: 'Beirut', region: 'Beirut', capacity: 3, signup: 'open' };
  assert.equal(validateListing(listing).status, 'Published');
  failure(() => validateListing({ ...listing, organizationId: 'forged' }), 400);
  failure(() => validateListing({ ...listing, capacity: -1 }), 400);
  failure(() => validateListing({ ...listing, kind: 'shift' }), 400);
  failure(() => validateListing({ ...listing, date: '2030-02-30', startTime: '10:00', endTime: '11:00' }), 400);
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
    app.use('/api/auth', createAuthRouter(() => database));
    app.use('/api', createContactRouter(() => database));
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
    const listings = (await request('dashboard', volunteer)).data.opportunities;
    assert.equal(listings.find(item => item.id === String(openId)).organizer, 'Organizer');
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
  test('registration creates bcrypt-backed accounts and login works after registration', async () => {
    const credentials = { name: 'New Volunteer', email: 'new@example.test', password: 'NewPassword123!', role: 'volunteer', phone: '+96171123456' };
    const send = (path, body) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const created = await send('auth/register', credentials);
    assert.equal(created.status, 201);
    const result = await created.json();
    assert.ok(result.token && result.user.id);
    const stored = await database.collection('users').findOne({ email: credentials.email });
    assert.ok(stored.passwordHash && !JSON.stringify(stored).includes(credentials.password));
    assert.equal((await send('auth/register', credentials)).status, 409);
    assert.equal((await send('auth/register', { ...credentials, email: 'weak@example.test', password: 'abc' })).status, 400);
    for (const password of ['Aa1!' + 'x'.repeat(69), 'Aa1!' + 'é'.repeat(35)]) {
      assert.equal((await send('auth/register', { ...credentials, email: 'long@example.test', password })).status, 400);
    }
    assert.equal((await send('auth/login', { email: credentials.email, password: credentials.password })).status, 200);
    const me = await fetch(base + 'auth/me', { headers: { Authorization: 'Bearer ' + result.token } });
    assert.equal(me.status, 200);
    const profile = await me.json();
    assert.equal(profile.id, result.user.id);
    assert.equal(profile.passwordHash, undefined);
    assert.equal(profile.phone, credentials.phone);
    assert.equal(profile.photoFileId, null);
  });
  test('multipart registration files use the same download and replacement storage as profiles', async () => {
    const body = new FormData();
    for (const [key, value] of Object.entries({ role: 'volunteer', name: 'Upload test', email: 'upload@example.test', password: 'Upload123!' })) body.append(key, value);
    body.append('photo', new Blob([png], { type: 'image/png' }), 'photo.png');
    body.append('cv', new Blob([pdf], { type: 'application/pdf' }), 'cv.pdf');
    const created = await fetch(base + 'auth/register', { method: 'POST', body });
    assert.equal(created.status, 201);
    const account = await created.json();
    const headers = { Authorization: 'Bearer ' + account.token };
    let response = await fetch(base + 'files/' + account.user.photoFileId, { headers });
    assert.equal(response.status, 200);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), png);
    const replaced = await fetch(base + 'users/me/files/photo', { method: 'PUT', headers: { ...headers, 'Content-Type': 'image/png' }, body: png });
    assert.equal(replaced.status, 200);
    response = await fetch(base + 'files/' + account.user.photoFileId, { headers });
    assert.equal(response.status, 404);
    assert.equal(await database.collection('files').countDocuments({ ownerId: new ObjectId(account.user.id), kind: 'photo' }), 1);
    assert.equal((await fetch(base + 'users/me', { method: 'DELETE', headers })).status, 204);
    assert.equal(await database.collection('files').countDocuments({ ownerId: new ObjectId(account.user.id) }), 0);
  });
  test('contact messages persist only after valid submission', async () => {
    const send = body => fetch(base + 'contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    assert.equal((await send({ name: 'Sender', email: 'invalid', message: 'Hello' })).status, 400);
    assert.equal(await database.collection('messages').countDocuments(), 0);
    assert.equal((await send({ name: ' Sender ', email: 'SENDER@example.test', message: ' Hello ' })).status, 201);
    const message = await database.collection('messages').findOne();
    assert.equal(message.email, 'sender@example.test');
    assert.equal(message.message, 'Hello');
  });
  test('hours, plans and ratings persist and respect roles and ownership', async () => {
    const created = (await request('hours', volunteer, 'POST', { title: 'Packing', date: '2026-01-01', hours: 2.5 }, 201)).data;
    await request('hours', volunteer, 'POST', { title: 'Invalid', date: '2030-01-01', hours: 25 }, 400);
    await request('hours', org, 'POST', { title: 'Packing', date: '2026-01-01', hours: 1 }, 403);
    await request(`volunteers/${otherVolunteer}/rating`, org, 'PUT', { stars: 4 });
    await request(`volunteers/${otherVolunteer}/rating`, otherOrg, 'PUT', { stars: 5 }, 403);
    const listingId = (await database.collection('listings').insertOne({ organizationId: org, kind: 'shift', status: 'Published', date: new Date('2030-01-01'), startTime: '09:00', endTime: '11:00' })).insertedId;
    await request(`plans/${listingId}`, volunteer, 'PUT', { planned: true });
    let dashboard = (await request('dashboard', volunteer)).data;
    assert.equal(dashboard.hoursByVolunteer[String(volunteer)][0].hours, 2.5);
    assert.ok(dashboard.plannedByVolunteer[String(volunteer)].includes(String(listingId)));
    const orgDashboard = (await request('dashboard', org)).data;
    assert.equal(orgDashboard.volunteerRatings[String(otherVolunteer)][String(org)], 4);
    await request(`hours/${created.id}`, otherVolunteer, 'DELETE', undefined, 204);
    assert.equal(await database.collection('hours').countDocuments({ _id: new ObjectId(created.id) }), 1);
    await request(`hours/${created.id}`, volunteer, 'DELETE', undefined, 204);
    await request(`plans/${listingId}`, volunteer, 'PUT', { planned: false });
  });
  test('files persist privately, applicant contacts are available only to the owning organization', async () => {
    await request('users/me', volunteer, 'PATCH', { phone: '+96171123456', website: 'https://example.org' });
    const upload = async (kind, bytes, type) => {
      const response = await fetch(base + 'users/me/files/' + kind, { method: 'PUT', headers: { Authorization: 'Bearer ' + jwt.sign({ id: String(volunteer) }, secret), 'Content-Type': type, 'X-File-Name': kind === 'photo' ? 'avatar.png' : 'resume.pdf' }, body: bytes });
      assert.equal(response.status, 200, await response.clone().text());
    };
    await upload('photo', png, 'image/png');
    await upload('cv', pdf, 'application/pdf');
    const dashboard = (await request('dashboard', org)).data;
    const applicant = dashboard.signups.find(row => row.volunteerId === String(volunteer));
    assert.equal(applicant.phone, '+96171123456');
    assert.equal(applicant.website, 'https://example.org');
    assert.equal(applicant.cv.name, 'resume.pdf');
    assert.ok(applicant.photoFileId && applicant.cvFileId);
    assert.equal(applicant.cv.path, 'files/' + applicant.cvFileId);
    for (const actor of [volunteer, org]) {
      const response = await fetch(base + `users/${volunteer}/files/cv`, { headers: { Authorization: 'Bearer ' + jwt.sign({ id: String(actor) }, secret) } });
      assert.equal(response.status, 200);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), pdf);
      assert.ok(response.headers.get('content-disposition').startsWith('attachment'));
    }
    await request(`users/${volunteer}/files/cv`, otherOrg, 'GET', undefined, 403);
    await request(`users/${volunteer}/files/photo`, otherVolunteer, 'GET', undefined, 403);
  });
  test('listing CRUD enforces organization ownership and preserves confirmed capacity', async () => {
    const listing = { kind: 'opportunity', title: 'New program', description: 'Help neighbors', cause: 'Education', location: 'Beirut', region: 'Beirut', capacity: 3, signup: 'open' };
    await request('listings', volunteer, 'POST', listing, 403);
    const created = (await request('listings', org, 'POST', listing, 201)).data;
    await request(`listings/${created.id}`, otherOrg, 'PATCH', { title: 'Hijacked' }, 403);
    await request(`listings/${created.id}`, org, 'PATCH', { title: 'Updated program' });
    assert.equal((await database.collection('listings').findOne({ _id: new ObjectId(created.id) })).title, 'Updated program');
    await database.collection('applications').insertOne({ listingId: new ObjectId(created.id), volunteerId: volunteer, organizationId: org, status: 'Reserved' });
    await database.collection('applications').insertOne({ listingId: new ObjectId(created.id), volunteerId: otherVolunteer, organizationId: org, status: 'Accepted' });
    await request(`listings/${created.id}`, org, 'PATCH', { capacity: 1 }, 409);
    await database.collection('listings').insertOne({ parentId: new ObjectId(created.id), organizationId: org, kind: 'shift', status: 'Published', date: new Date('2030-01-01') });
    await request(`listings/${created.id}`, org, 'PATCH', { date: '2030-01-02', startTime: '09:00', endTime: '11:00' }, 409);
    await request(`listings/${created.id}/close`, otherOrg, 'PATCH', undefined, 403);
    await request(`listings/${created.id}/close`, org, 'PATCH');
    assert.equal((await database.collection('listings').findOne({ _id: new ObjectId(created.id) })).status, 'Closed');
    const pastShift = (await database.collection('listings').insertOne({ organizationId: org, kind: 'shift', status: 'Published', date: new Date('2020-01-01'), startTime: '09:00', endTime: '11:00' })).insertedId;
    await request(`listings/${pastShift}/close`, org, 'PATCH');
    assert.equal((await database.collection('listings').findOne({ _id: pastShift })).cancelled, true);
    await request(`listings/${created.id}`, otherOrg, 'DELETE', undefined, 403);
    await request(`listings/${created.id}`, org, 'DELETE', undefined, 204);
    assert.equal(await database.collection('listings').countDocuments({ _id: new ObjectId(created.id) }), 0);
  });
  test('profiles reject privilege changes and deletion removes only the authenticated account', async () => {
    await request('users/me', volunteer, 'PATCH', { role: 'organizations' }, 400);
    await request('users/me', volunteer, 'PATCH', { name: 'Updated volunteer' });
    assert.equal((await request('dashboard', volunteer)).data.profile.name, 'Updated volunteer');
    await request('users/me', volunteer, 'DELETE', undefined, 204);
    await request('dashboard', volunteer, 'GET', undefined, 401);
    assert.ok(await database.collection('users').findOne({ _id: otherVolunteer }));
    assert.equal(await database.collection('applications').countDocuments({ volunteerId: volunteer }), 0);
    assert.equal(await database.collection('files').countDocuments({ ownerId: volunteer }), 0);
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
