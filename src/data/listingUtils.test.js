import test from 'node:test';
import assert from 'node:assert/strict';
import { completedListings, isClosed, signupAction } from './listingUtils.js';
import { isValidPassword } from '../utils/validation.js';

test('completed history derives only ended, uncancelled shifts from saved listings', () => {
  const shift = { id: 'ended', kind: 'shift', date: '2026-01-01', startTime: '09:00', endTime: '11:00' };
  const result = completedListings([shift, { ...shift, id: 'cancelled', cancelled: true },
    { ...shift, id: 'future', date: '2030-01-01' }, { ...shift, id: 'program', kind: 'opportunity' }], new Date('2027-01-01'));
  assert.deepEqual(result.map(item => item.id), ['ended']);
  assert.equal(result[0].hours, 2);
  assert.deepEqual(completedListings([]), []);
});

test('password validation enforces bcrypt byte limit, including Unicode', () => {
  assert.equal(isValidPassword('Aa1!' + 'x'.repeat(68)), true);
  assert.equal(isValidPassword('Aa1!' + 'x'.repeat(69)), false);
  assert.equal(isValidPassword('Aa1!' + 'é'.repeat(34)), true);
  assert.equal(isValidPassword('Aa1!' + 'é'.repeat(35)), false);
});

test('API timestamps close past listings and withdrawn users can join again', () => {
  assert.equal(isClosed({ date: '2020-01-01T00:00:00.000Z', startTime: '09:00' }), true);
  assert.equal(signupAction({ kind: 'shift' }, 'Withdrawn', 'Open').disabled, false);
  assert.equal(signupAction({ kind: 'opportunity' }, 'Accepted', 'Open').type, 'leave');
  assert.equal(signupAction({ kind: 'shift' }, 'Withdrawn', 'Full').disabled, true);
});
