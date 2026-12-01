# Full-stack integration

Branch: `features/phase2-final-integration`. Includes Adam's catalog branch merged with the homepage/dashboard foundation already on main. No deployment is performed by this change.

## Run locally

1. Run `npm ci` in the root and again in `backend`.
2. Keep `backend/.env` private: configure `MONGO_URI` with the database name, `JWT_SECRET`, and `PORT=5000`. Atlas supports the transactions used by writes and deletion.
3. Set frontend `VITE_API_URL=http://localhost:5000`; configure the deployed API origin in production.
4. Run `npm start` in `backend`, then `npm run dev` in the root. Open Vite's printed URL (5174 if 5173 is occupied).
5. Swagger is at `http://localhost:5000/api-docs`. Public reads require no token; protected operations use the JWT returned by login/registration.

New registrations persist in `users` and can log back in. Passwords require 8–72 UTF-8 bytes with a capital letter, number and special character, and are bcrypt-hashed. Email is normalized and protected by a unique index. Organization registration also requires a contact person and description. An existing database must have unique, populated email values before that index can be created.

## New endpoints

| Method | Endpoint | Access / payload |
| --- | --- | --- |
| POST | `/api/auth/register` | Public: name, email, password, role (`volunteer` or `organizations`), phone, website, location, contactName, description. Returns `{token,user}` like login. |
| PUT | `/api/users/me/files/photo` | Owner: raw JPG/PNG/WebP bytes, matching Content-Type, optional URL-encoded X-File-Name. Maximum 2 MB. |
| PUT | `/api/users/me/files/cv` | Volunteer owner: raw PDF bytes. Maximum 5 MB. |
| GET | `/api/users/:id/files/:kind` | Owner or an organization with a non-withdrawn application from that volunteer. CVs download as attachments; no public file URLs or tokens in URLs. |
| POST | `/api/hours` | Volunteer: `{title,date,hours}`; date is current/past, hours > 0 and <= 24. |
| DELETE | `/api/hours/:id` | Owner: delete a logged time entry. |
| PUT | `/api/plans/:id` | Volunteer: `{planned:true}` or `{planned:false}`; ID is an upcoming published shift. |
| PUT | `/api/volunteers/:id/rating` | Organization with a confirmed participant: `{stars:1..5}`. One replaceable rating per organization/volunteer. |
| POST | `/api/listings` | Organization: kind, title, description, cause, location, region, capacity, signup and optionally schedule/parentId/bring/status. |
| PATCH | `/api/listings/:id` | Owner: update allowlisted fields or close with `{status:"Closed"}`. Cannot reduce capacity below confirmed participants or move a shift to another organization's program. |
| DELETE | `/api/listings/:id` | Owner: remove listing/applications/plans; linked shifts become standalone. |

JSON success bodies use `data`, except authentication's `{token,user}` and 204 deletions. Validation uses 400, authorization 401/403, missing data 404, capacity/state conflicts 409, oversized uploads 413 and mismatched file content/type 415.

## Storage and privacy

User documents store `photoFileId`, `cvFileId` and `cvName`; dashboard responses also provide download metadata for the UI; bounded binary file contents live in the private `files` collection. Each upload replaces the owner's previous file of that kind transactionally. File signatures, content types and size limits are checked. MongoDB binary storage avoids relying on an ephemeral backend filesystem. An account deletion also removes profile files, logged hours, plans and ratings. The upload limits keep files below MongoDB's document-size limit.

Organizers' applicant responses include phone, website, location, bio, tags and file metadata, scoped to applications on their own listings. Public organization pages still expose only the explicit public-contact projection from the catalog API, never the private login email or phone as a fallback.

Hours, plans and ratings are stored separately and included in dashboard responses. Listing edits, applications, files and deletion use transaction and ownership checks. The catalog and native dashboard code share the Mongoose connection's MongoClient and transaction sessions.

## Frontend behavior

- Profile settings save text, photos and CVs; applicant profiles show saved contact information and authorized CV downloads.
- Registration creates real database accounts; optional files are uploaded after the account is created.
- Hours/planning and ratings refresh dashboard data after successful writes.
- Listing forms publish and edit MongoDB documents. Public catalog/detail/organization pages read the same documents. Homepage and dashboard shift links use the correct resource route.
- Catalog filters are a left sidebar on desktop and an expandable section on mobile; filters/pagination remain in the URL and old `search`/`date` URLs are translated.

## Tests

`npm run lint` and `npm run build` run from the root. `npm test` includes validation and unauthorized-request checks; database suites are opt-in. In `backend`, run `npm run test:integration` to run both catalog and dashboard suites against uniquely named disposable databases on the configured Atlas cluster. They remove those databases afterward and never write test records into `aidconnect`.

Coverage includes registration then login, upload signatures/sizes and private download access, participant contact visibility, hours/plans/ratings, listing CRUD ownership, catalog filtering/pagination/public-field projections, reservations/review, last-place concurrency and deletion cascades.

Production frontend/backend deployment and a production smoke test remain separate steps.

## Final integration with main

Registration uses the team's registration route and password validators, with duplicate-email handling and the bcrypt 72-byte UTF-8 limit. Authentication retains `/api/auth/me`. All signed-in data comes from the API; browser-only accounts, listings and fictional completed history are no longer used by the app.

Signed-in visitors to `/` or `/login` go directly to their role's dashboard. Opening the other role's dashboard redirects to their own. The homepage has no dashboard trial button. Logged hours are calculated only from persisted time entries; completed shift schedules are displayed separately.

`GET /api/catalog` combines the existing opportunity and shift resources for the sidebar catalog. Existing separate resource endpoints remain supported. `PATCH /api/listings/:id/close` closes an opportunity or cancels a shift; the route enforces ownership and does not require changing past schedules. `POST /api/contact` validates and saves messages in MongoDB; it does not send email.

Previously seeded MongoDB records remain database content. This change does not silently delete or rewrite existing accounts or listings; organizations can edit or delete their listings through the API.

## Final merge with opportunity-details and registration fixes

The final branch retains the newer About, Contact, public catalog, organization and opportunity-detail designs. Desktop filters remain in a left sidebar; mobile filters expand on demand. Registration supports JSON and multipart uploads, and the capital-letter rule and independent password visibility controls apply to both account types.

File storage is unified on `files`, `photoFileId`, `cvFileId` and `cvName`. `GET /api/files/:id` uses the current database account and restricts downloads to the owner or an organization reviewing that volunteer. Profile uploads use `PUT /api/users/me/files/:kind`, replace the previous file transactionally and return download metadata. The earlier owner/kind download URL remains as an adapter to the same storage. Applicant responses include the three canonical file fields. Account deletion removes owned `files` documents. `/api/auth/me` explicitly allows profile and file fields without exposing password hashes or internal counters.

The duplicate listing router is consolidated into the transaction-backed listing-write API. Both the final context and the team's `/listings/:id/close` path use that API. The older browser-only registration and account-data fallback remain removed.

## Local DNS troubleshooting

If Atlas reports `querySrv ECONNREFUSED`, verify the connection string and network access first. On the affected local machine, the configured DNS resolver refused SRV lookups. This process-only workaround starts the backend with a public resolver; it does not change Windows settings:

```powershell
node --input-type=module -e "import dns from 'node:dns'; dns.setServers(['1.1.1.1']); await import('./server.js');"
```

Run from `backend`. This is only for local DNS failures, not invalid credentials or an Atlas IP-access rejection.
