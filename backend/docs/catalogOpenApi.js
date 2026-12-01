const id = { name: 'id', in: 'path', required: true, schema: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' } };
const filters = [
  ['q', 'Literal case-insensitive match in title, description or location'],
  ['region', 'Exact region'], ['cause', 'Exact cause'],
  ['from', 'Inclusive UTC start day; excludes undated opportunities'],
  ['to', 'Inclusive UTC end day; excludes undated opportunities']
].map(([name, description]) => ({ name, description, in: 'query', schema: { type: 'string', ...(['from','to'].includes(name) ? { format: 'date' } : {maxLength:200}) } }));
for (const [name, initial, maximum] of [['page',1,1000000], ['limit',12,100]]) {
  filters.push({ name, in: 'query', schema: { type: 'integer', default: initial, minimum: 1, maximum } });
}
const org = { id: '000000000000000000000001', name: 'Coastal Volunteers', location: 'Beirut', publicEmail: 'hello@example.org' };
const listing = { id: '000000000000000000000002', title: 'Coastal cleanup', description: 'Collect litter at the harbor.', kind: 'shift', organizationId: org.id, organizer: org.name, cause: 'Environment', region: 'Beirut', location: 'Harbor', status: 'Published', date: '2027-01-02T00:00:00.000Z',confirmedCount: 0 };
function response(description, example) {
  return { description, content: { 'application/json': { example } } };
}

export const catalogPaths = {};
for (const [path, summary, many, resource] of [
  ['/catalog', 'Browse published opportunities and shifts together', true, 'shift'],
  ['/opportunities', 'Browse published opportunities', true, 'opportunity'],
  ['/shifts', 'Browse published shifts', true, 'shift'],
  ['/opportunities/{id}', 'Read a published opportunity', false, 'opportunity'],
  ['/shifts/{id}', 'Read a published shift', false, 'shift'],
  ['/organizations/{id}', 'Read a public organization profile', false, 'organization'],
  ['/organizations/{id}/opportunities', 'Browse published opportunities from one organization', true, 'opportunity'],
  ['/organizations/{id}/shifts', 'Browse published shifts from one organization', true, 'shift']
]) {
  const hasId = path.includes('{id}');
  const item = resource === 'organization' ? org : { ...listing, kind: resource || 'shift' };
  const body = many ? { data: [item], pagination: { page:1, limit:12, total:1, totalPages:1 } } : { data:item };
  if (many && !hasId) body.filters = { region: ['Beirut'], cause: ['Environment'] };
  const responses = {
    200: response('Successful read', body),
    400: response('Invalid ID or query parameters', { error: { message: 'Invalid request parameters.' } }),
    500: response('Unexpected error', { error: { message: 'Unable to load catalog data.' } })
  };
  if (hasId) responses[404] = response('Resource unavailable', { error: { message: path.startsWith('/organizations') ? 'Organization not found.' : 'Listing not found.' } });
  catalogPaths['/api' + path] = { get: { summary, tags: ['Public catalog'], security: [], parameters: [...(hasId ? [id] : []), ...(many ? filters : [])], responses } };
}
