import assert from 'node:assert/strict';
import test from 'node:test';
import { filterListings, listingRegion } from './catalogFilters.js';
import { isValidPassword } from '../utils/validation.js';

const listings = [
  { id: 'program', title: 'Tutoring', cause: 'Education', location: 'Hamra, Beirut', organizationId: 'org' },
  { id: 'shift', parentId: 'program', title: 'Math class', cause: 'Education', location: 'Hamra, Beirut', date: '2026-12-10', organizationId: 'org' },
  { id: 'cleanup', title: 'Beach cleanup', cause: 'Environment', location: 'Tripoli, North Lebanon', date: '2026-12-11', organizationId: 'other' },
];

test('catalog combines search, region, cause, date and organization, including linked shift dates', () => {
  assert.deepEqual(filterListings(listings, { search: ' TUTOR ', region: 'Beirut', cause: 'Education', date: '2026-12-10', organizationId: 'org' }).map(item => item.id), ['program']);
  assert.deepEqual(filterListings(listings, { region: 'Beirut', cause: 'Environment' }), []);
  assert.deepEqual(filterListings(listings, { date: '2026-12-11' }).map(item => item.id), ['cleanup']);
  assert.deepEqual(filterListings(listings).map(item => item.id), ['program', 'cleanup']);
  assert.equal(listingRegion({ location: 'Beirut' }), 'Beirut');
});

test('registration requires eight characters with a capital letter, number and special character', () => {
  for (const password of ['12345678', 'abcdefgh', 'abc123', '!!!!!!!!', 'password123', 'ABCDEF12', 'password123 ']) assert.equal(isValidPassword(password), false);
  assert.equal(isValidPassword('password123!'), false);
  assert.equal(isValidPassword('ABCDEF12@'), true);
  assert.equal(isValidPassword('Password123!'), true);
});
