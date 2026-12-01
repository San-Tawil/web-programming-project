import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcrypt';
import { ObjectId } from 'mongodb';
import { createRegisterRouter } from '../routes/register.js';
import { isValidPassword as backendPassword } from '../utils/validation.js';
import { isValidPassword as frontendPassword } from '../../src/utils/validation.js';

const password = 'Registration123!';
test('frontend and backend both require a capital letter', () => {
  for (const validate of [backendPassword, frontendPassword]) {
    assert.equal(validate('registration123!'), false);
    assert.equal(validate('Registration123!'), true);
    assert.equal(validate('12345678!'), false);
    assert.equal(validate('Registration123'), false);
  }
});
async function register(role, uploads = {}) {
  const records = { users: [], files: [] };
  const database = { collection(name) { return {
    async findOne() { return null; },
    async insertOne(document) {
      const insertedId = document._id || new ObjectId();
      records[name].push({ ...document, _id: insertedId });
      return { insertedId };
    },
  }; } };
  const router = createRegisterRouter(() => database);
  const handler = router.stack.find(layer => layer.route?.path === '/register').route.stack.at(-1).handle;
  const body = { role, name: 'Registration test', email: 'registration@example.test', password,
    location: 'Beirut', contactName: 'Contact person', description: 'A community organization supporting local volunteers.' };
  let status, result;
  const response = { status(value) { status = value; return this; }, json(value) { result = value; return this; } };
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'registration-test-only-secret';
  try {
    await handler({ body, files: uploads }, response, error => { throw error; });
    return { status, result, records };
  } finally {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }
}

for (const role of ['volunteer', 'organizations']) {
  test(`${role} registration succeeds without optional files and stores a bcrypt hash`, async () => {
    const { status, result, records } = await register(role);
    assert.equal(status, 201);
    assert.ok(result.token);
    assert.equal(result.user.role, role);
    assert.equal(records.users.length, 1);
    assert.equal(records.files.length, 0);
    assert.equal(await bcrypt.compare(password, records.users[0].passwordHash), true);
    assert.equal(result.user.passwordHash, undefined);
  });
}

test('volunteer registration persists optional files with the new user as owner', async () => {
  const photo = { originalname: 'photo.png', buffer: Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]), size: 12 };
  const cv = { originalname: 'cv.pdf', buffer: Buffer.from('%PDF-1.4 test content'), size: 21 };
  const { status, result, records } = await register('volunteer', { photo: [photo], cv: [cv] });
  assert.equal(status, 201);
  assert.equal(records.files.length, 2);
  assert.ok(records.files.every(file => file.ownerId.equals(records.users[0]._id)));
  assert.ok(result.user.photoFileId && result.user.cvFileId);
});

test('invalid volunteer file contents are rejected before creating an account', async () => {
  const { status, records } = await register('volunteer', { photo: [{ originalname: 'photo.png', buffer: Buffer.from('not an image'), size: 12 }] });
  assert.equal(status, 400);
  assert.equal(records.users.length, 0);
  assert.equal(records.files.length, 0);
});
