const id = { name: 'id', in: 'path', required: true, schema: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' } };
const reply = description => ({ description });
const operation = (summary, options = {}) => ({
  tags: ['Dashboard'], summary, security: [{ bearerAuth: [] }],
  responses: { 200: reply('Success; response is wrapped in data'), 400: reply('Invalid input'),
    401: reply('Missing, expired token or deleted account'), 403: reply('Wrong role or owner'),
    404: reply('Record not found'), 409: reply('Full, closed, duplicate or invalid state transition'), 500: reply('Server error') },
  ...options,
});
const body = (properties, required = []) => ({ required: true,
  content: { 'application/json': { schema: { type: 'object', properties, required, additionalProperties: false } } } });

export const dashboardPaths = {
  '/api/dashboard': { get: operation('Load your own profile, visible listings, applications and summary') },
  '/api/applications': {
    get: operation('List your applications as a volunteer, or applications to your listings as an organization', {
      parameters: ['page', 'limit'].map(name => ({ name, in: 'query', schema: { type: 'integer', minimum: 1, ...(name === 'limit' && { maximum: 100 }) } })),
    }),
    post: operation('Apply for approval or reserve a place; the server chooses the status', {
      requestBody: body({ listingId: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' } }, ['listingId']),
      responses: { 201: reply('Application created; Pending for approval, Reserved for open signup'), 400: reply('Invalid listing ID'), 401: reply('Log in'), 403: reply('Volunteers only'), 404: reply('Listing not found'), 409: reply('Full, closed or already joined') },
    }),
  },
  '/api/applications/{id}/cancel': { patch: operation('Withdraw your own application or reservation; repeated withdrawal succeeds', { parameters: [id] }) },
  '/api/applications/{id}/review': { patch: operation('Accept or decline a pending application to a listing you own', {
    parameters: [id], requestBody: body({ status: { type: 'string', enum: ['Accepted', 'Declined'] } }, ['status']),
  }) },
  '/api/users/me': {
    patch: operation('Update allowlisted profile fields; role and credentials cannot be edited here', {
      requestBody: body({ ...Object.fromEntries(['name', 'location', 'phone', 'website', 'bio', 'description'].map(key => [key, { type: 'string' }])), tags: { type: 'array', maxItems: 10, items: { type: 'string', maxLength: 40 } } }),
    }),
    delete: operation('Delete your account and applications; organization-owned listings are also removed', {
      responses: { 204: reply('Account deleted'), 401: reply('Log in'), 500: reply('Server error') },
    }),
  },
};
