# Phase 2 dashboard API — Hassan ElTawil

Work branch: `features/dashboard-api`, based on `features/homepage-api`. Open the dashboard PR against `features/homepage-api` until that branch is merged into main. Based on current main with Melissa's MongoDB login commit merged. Adam's catalog branch is not merged here; its proposed `listings`/`users` contract is followed.

## Local setup

1. Run `npm ci` in both the repository root and `backend`.
2. Configure the ignored `backend/.env`: `PORT=5000`, `MONGO_URI` including `/aidconnect`, and a random `JWT_SECRET`. Keep credentials out of Git. The VS Code MongoDB connection does not configure Express.
3. Set frontend `VITE_API_URL=http://localhost:5000` in the root environment; use the deployed API origin in production.
4. From `backend`, run `npm start`; from the root, run `npm run dev`. The backend must print `MongoDB connected` before use.
5. Swagger is served by the backend at `http://localhost:5000/api-docs`.

The database must support transactions (Atlas or a replica set). Standalone local MongoDB is not sufficient for capacity-safe mutations. Listing dates are BSON dates with UTC calendar-day semantics; start times are interpreted in `Asia/Beirut`, including daylight saving.

## Optional development data

In `backend`, run `npm run seed:demo` **only in a development database**. It inserts absent demo accounts/listings; existing passwords and listings are never overwritten. The original Maya Haddad demo account is renamed to Hassan El Tawil in place, preserving its ID and applications, if no Hassan account already exists. The first two sample shifts are scheduled seven days after seeding.

| Role | Email | Initial demo password |
| --- | --- | --- |
| Hassan El Tawil | `hassan@example.com` | `Volunteer123!` |
| Melissa Mourad | `melissa@example.com` | `Volunteer123!` |
| Organization | `team@aidconnect.example` | `Organizer123!` |

These passwords only apply to accounts created by this command. Existing users keep their existing passwords. Login is database-backed; the teammate-owned registration form still requires its separate API integration.

## Endpoints

All responses except deletion use `{ data: ... }`. Errors use `{ message }`. Protected endpoints require `Authorization: Bearer <token>` from `POST /api/auth/login`. Current roles are read from `users` on every request, rather than trusting a role supplied by the browser or stale token.

| Method | Path | Access | Request / response |
| --- | --- | --- | --- |
| GET | `/api/home` | Public | Latest three published listings and counts of published listings, causes and regions |
| GET | `/api/dashboard` | Authenticated | Own profile, visible listings, scoped signups and summary counts |
| GET | `/api/applications?page=1&limit=50` | Authenticated | Own requests for volunteers; requests to owned listings for organizations, with pagination |
| POST | `/api/applications` | Volunteer | `{ "listingId": "<24-character ID>" }`; returns 201 and Pending or Reserved |
| PATCH | `/api/applications/:id/cancel` | Owning volunteer | No body; withdraws an application/reservation; repeated cancellation succeeds |
| PATCH | `/api/applications/:id/review` | Listing owner, organization role | `{ "status": "Accepted" }` or `{ "status": "Declined" }` |
| PATCH | `/api/users/me` | Authenticated | Optional name, location, phone, website, bio, description and tags; credentials/roles cannot be changed |
| DELETE | `/api/users/me` | Authenticated | Returns 204; removes own account/applications, and owned listings for organizations |

Expected errors: 400 invalid input, 401 missing/expired credentials or deleted user, 403 wrong role/owner, 404 missing record, 409 full/closed/duplicate listing or invalid transition, 500 unexpected database failure. Swagger provides editable request bodies and bearer authorization.

## Data contract

- `users`: existing MongoDB ObjectId `_id`, `name`, email, bcrypt `passwordHash`, role `volunteer` or `organizations`, profile fields.
- `listings`: both opportunities and shifts; `kind`, BSON ObjectId `organizationId` referencing the organization user, `status` (`Draft`, `Published`, `Closed`), capacity, signup (`open` or `approval`), dates/times and public listing fields. This matches Adam's proposed catalog model.
- `applications`: ObjectId `listingId`, `volunteerId`, `organizationId`, status, createdAt and updatedAt. A unique `(listingId, volunteerId)` index prevents duplicate records.
- Application states: Pending → Accepted/Declined/Withdrawn; Reserved → Withdrawn; Accepted → Withdrawn. A withdrawn record may be reused when joining again. Declined requests cannot reapply automatically.
- Capacity counts only Reserved/Accepted. Every mutation locks the listing through a version increment in the same MongoDB transaction before counting places. Retries cannot oversubscribe the final place. Both create and review reject closed or started listings.
- Volunteer responses include aggregate confirmed counts without disclosing other volunteers' profiles. Organizations receive limited applicant profile fields only for their own listings.

## Verification

- `npm test` in the root includes validation, daylight-saving boundaries and unauthorized HTTP requests. The database suite is skipped unless explicitly configured.
- From `backend`, `npm run test:integration` loads `.env`, creates a uniquely named disposable database (under Atlas's database-name limit), then removes it. It requires permission to create/drop that test database. It never writes into `aidconnect`.
- Atlas integration coverage: reservation persistence, duplicate/full prevention, wrong-owner rejection, withdrawal, application review, scoped reads, last-place concurrency, profile field restrictions and account deletion.
- `npm run lint` and `npm run build` validate the frontend.

## Remaining team integration

Dashboard application/review actions, profile text saves and homepage reads use real API requests. Both role-specific profile settings include account deletion with typed DELETE confirmation, role-specific consequences, and local session cleanup after success. Catalog/organization pages and listing create/edit/delete remain teammate-owned integrations; unsupported authenticated dashboard actions display an error rather than pretending a local reducer saved them. Hours/planning/ratings and photo/CV uploads are not persisted by this slice. No backend deployment is included yet. MongoDB indexes are created at startup; legacy duplicate application documents must be reconciled before introducing the unique index.
