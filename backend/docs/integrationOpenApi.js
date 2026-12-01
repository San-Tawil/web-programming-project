const security = [{ bearerAuth: [] }];
const parameter = (name, values) => ({ name, in: 'path', required: true, schema: { type: 'string', ...(values && { enum: values }) } });
const json = properties => ({ required: true, content: { 'application/json': { schema: { type: 'object', properties } } } });
const operation = (summary, extra = {}) => ({ tags: ['Integration'], summary, security,
  responses: { 200: { description: 'Success' }, 201: { description: 'Created' }, 204: { description: 'Deleted' }, 400: { description: 'Invalid input' },
    401: { description: 'Log in' }, 403: { description: 'Wrong role or owner' }, 404: { description: 'Not found' }, 409: { description: 'Conflicting state' },
    413: { description: 'File too large' }, 415: { description: 'Unsupported file contents or type' } }, ...extra });
const textFields = names => Object.fromEntries(names.map(name => [name, { type: 'string' }]));
const listing = { ...textFields(['title', 'description', 'cause', 'location', 'region', 'date', 'startTime', 'endTime', 'parentId', 'bring']),
  capacity: { type: 'integer', minimum: 1 }, kind: { type: 'string', enum: ['shift', 'opportunity'] }, status: { type: 'string', enum: ['Draft', 'Published', 'Closed'] }, signup: { type: 'string', enum: ['open', 'approval'] } };
export const integrationPaths = {
  '/api/contact': { post: operation('Save a contact message', { security: [], requestBody: json(textFields(['name', 'email', 'message'])) }) },
  '/api/auth/register': { post: operation('Create a persistent account and return a JWT and user', { security: [], requestBody: json({ ...textFields(['name', 'email', 'password', 'phone', 'website', 'location', 'contactName', 'description']), role: { type: 'string', enum: ['volunteer', 'organizations'] } }) }) },
  '/api/users/me/files/{kind}': { put: operation('Upload a photo (2 MB) or PDF CV (5 MB); replaces your previous file of this kind', { parameters: [parameter('kind', ['photo', 'cv']), { name: 'X-File-Name', in: 'header', description: 'URL-encoded filename', schema: { type: 'string' } }], requestBody: { required: true, content: Object.fromEntries(['image/png', 'image/jpeg', 'image/webp', 'application/pdf'].map(type => [type, { schema: { type: 'string', format: 'binary' } }])) } }) },
  '/api/users/{id}/files/{kind}': { get: operation('Download a private file: account owner or an organization reviewing their application', { parameters: [parameter('id'), parameter('kind', ['photo', 'cv'])] }) },
  '/api/hours': { post: operation('Log volunteer time', { requestBody: json({ title: { type: 'string' }, date: { type: 'string', format: 'date' }, hours: { type: 'number', exclusiveMinimum: 0, maximum: 24 } }) }) },
  '/api/hours/{id}': { delete: operation('Delete your own time entry', { parameters: [parameter('id')] }) },
  '/api/plans/{id}': { put: operation('Plan or unplan a future shift', { parameters: [parameter('id')], requestBody: json({ planned: { type: 'boolean' } }) }) },
  '/api/volunteers/{id}/rating': { put: operation('Rate a confirmed volunteer from your organization', { parameters: [parameter('id')], requestBody: json({ stars: { type: 'integer', minimum: 1, maximum: 5 } }) }) },
  '/api/listings': { post: operation('Create an organization-owned opportunity or shift', { requestBody: json(listing) }) },
  '/api/listings/{id}/close': { patch: operation('Close your opportunity or cancel your shift, including a past listing', { parameters: [parameter('id')] }) },
  '/api/listings/{id}': { patch: operation('Update your listing, including close/reopen and capacity checks', { parameters: [parameter('id')], requestBody: json(listing) }), delete: operation('Delete your listing and its applications; linked shifts become standalone', { parameters: [parameter('id')] }) },
};
