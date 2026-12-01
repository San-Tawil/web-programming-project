import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import express from 'express';
import mongoose from 'mongoose';
import { Listing } from '../models/Listing.js';
import { catalog } from '../routes/catalog.js';

const uri = process.env.CATALOG_TEST_MONGO_URI;
describe('public catalog HTTP reads', { skip: !uri && 'Set CATALOG_TEST_MONGO_URI to a disposable local MongoDB URI' }, () => {
  let server, base, org, other, scheduled, flexible;
  const dbName = 'ac_catalog_' + randomUUID().replaceAll('-', '').slice(0, 20);
  async function read(path, status = 200) {
    const res = await fetch(base + path);
    assert.equal(res.status, status, path);
    return res.json();
  }
  before(async () => {
    if (!/^mongodb(?:\+srv)?:\/\//.test(uri)) throw new Error('Use an explicitly configured MongoDB test URI.');
    await mongoose.connect(uri, { dbName });
    const users = mongoose.connection.collection('users');
    org = (await users.insertOne({ role: 'organizations', name: 'Coastal group', publicEmail: 'hello@example.org', email: 'private', passwordHash: 'private', token: 'private' })).insertedId;
    other = (await users.insertOne({ role: 'organizations', name: 'Second group' })).insertedId;
    const common = { title: 'Coast [A]', cause: 'Environment', region: 'Beirut', location: 'Harbor', description: 'Sort recyclable items', organizationId: org, status: 'Published' };
    [scheduled, flexible] = await Listing.create([
      { ...common, kind: 'shift', date: new Date('2027-01-02T23:59:59.999Z') },
      { ...common, kind: 'opportunity' },
      { ...common, kind: 'shift', organizationId: other, date: new Date('2027-01-03') },
      { ...common, kind: 'opportunity', status: 'Draft' }
    ]);
    const app = express();
    app.use('/api', catalog);
    server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    base = 'http://127.0.0.1:' + server.address().port + '/api';
  });
  after(async () => {
    if (server) await new Promise(resolve => server.close(resolve));
    try { if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase(); }
    finally { await mongoose.disconnect(); }
  });
  it('combines literal search, region, cause and inclusive UTC dates', async () => {
    const response = await read('/shifts?q=%5BA%5D&region=Beirut&cause=Environment&from=2027-01-02&to=2027-01-02');
    assert.deepEqual(response.data.map(row => row.id), [scheduled.id]);
    assert.equal((await read('/opportunities?from=2027-01-01')).pagination.total, 0);
    for (const q of ['sort','harbor']) assert.equal((await read('/opportunities?q=' + q)).pagination.total, 1);
    assert.equal((await read('/shifts?q=.*')).pagination.total, 0);
  });
  it('paginates filtered rows across owners with a stable order', async () => {
    const first = await read('/shifts?region=Beirut&limit=1');
    const second = await read('/shifts?region=Beirut&limit=1&page=2');
    assert.deepEqual(first.pagination, { page: 1, limit: 1, total: 2, totalPages: 2 });
    assert.notEqual(first.data[0].id, second.data[0].id);
  });
  it('protects private and unpublished data and scopes both organization feeds', async () => {
    assert.deepEqual((await read('/organizations/' + org)).data, { id: String(org), name: 'Coastal group', publicEmail: 'hello@example.org' });
    for (const [path, record] of [['opportunities', flexible], ['shifts', scheduled]]) {
      const single = (await read('/' + path + '/' + record.id)).data;
      assert.equal(single.organizer, 'Coastal group');
      assert.deepEqual((await read('/organizations/' + org + '/' + path)).data, [single]);
    }
    const draft = await Listing.findOne({status:'Draft'});
    await read('/opportunities/' + draft.id,404);
  });
  it('omits cancelled and closed records from public discovery, details and organization feeds', async () => {
    for (const [record, flag, path] of [[scheduled, 'cancelled', 'shifts'], [flexible, 'closed', 'opportunities']]) {
      const hidden = await Listing.create({ ...record.toObject(), _id: new mongoose.Types.ObjectId(),
        status: 'Published', [flag]: true, cause: 'Hidden cause', region: 'Hidden region' });
      await read('/' + path + '/' + hidden.id, 404);
      for (const url of ['/' + path, '/organizations/' + org + '/' + path]) {
        const result = await read(url + '?cause=Hidden%20cause');
        assert.equal(result.pagination.total, 0);
        assert.deepEqual(result.data, []);
        if (result.filters) {
          assert.ok(!result.filters.cause.includes('Hidden cause'));
          assert.ok(!result.filters.region.includes('Hidden region'));
        }
      }
    }
  });
  it('rejects bad inputs and returns consistent errors for missing entities', async () => {
    for (const query of ['from=2027-02-29','to=bad','from=2027-03-01&to=2027-01-02','limit=101','page=0','page=1.5','q=x&q=y']) {
      assert.ok((await read('/shifts?' + query,400)).error.message);
    }
    for (const p of ['/shifts/', '/opportunities/', '/organizations/']) {
      assert.ok((await read(p + 'bad',400)).error.message);
      assert.ok((await read(p + new mongoose.Types.ObjectId(),404)).error.message);
    }
    await read('/organizations/' + new mongoose.Types.ObjectId() + '/shifts',404);
  });
  it('shows a newly published document after refetch', async () => {
    const draft = await Listing.findOne({ status: 'Draft' });
    draft.status = 'Published';
    await draft.save();
    assert.equal((await read('/opportunities/' + draft.id)).data.id, draft.id);
    assert.equal((await read('/opportunities')).pagination.total, 2);
    const combined = await read('/catalog');
    assert.ok(combined.data.some(item => item.kind === 'shift'));
    assert.ok(combined.data.some(item => item.kind === 'opportunity'));
    assert.ok(combined.filters.region.includes('Beirut'));
  });
  it('counts only confirmed applications', async () => {
  await mongoose.connection.collection('applications').insertMany([
    { listingId: scheduled._id, status: 'Reserved' },
    { listingId: scheduled._id, status: 'Accepted' },
    { listingId: scheduled._id, status: 'Pending' },
    { listingId: scheduled._id, status: 'Withdrawn' }
  ]);

  const response = await read('/shifts/' + scheduled.id);
  assert.equal(response.data.confirmedCount, 2);

  const empty = await read('/opportunities/' + flexible.id);
  assert.equal(empty.data.confirmedCount, 0);
});
});
