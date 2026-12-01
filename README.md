# AidConnect

CSC443 Phase 2 · **JavaJunkies** · **Volunteer Opportunity Board**

A full-stack volunteering platform for Lebanon. Volunteers discover opportunities, reserve shifts or apply for approval, track time, and manage profiles. Organizations publish listings, review applications, and rate participants.

## Live links

- [Frontend — Vercel](https://aid-connect-web.vercel.app/)
- [Backend — Render](https://aidconnect-api.onrender.com/)
- [Swagger API explorer](https://aidconnect-api.onrender.com/api-docs/)

These links serve the deployed branch. Local final-branch changes appear online only after merge and deployment.

## Team contributions

| Member | Phase 1 | Phase 2 |
| --- | --- | --- |
| Hassan El Tawil | Homepage and both dashboards |Team leadership; shared backend and homepage/dashboard APIs; applications, reservations and reviews; profiles, uploads and account deletion; hours/planning and ratings; cross-team integration, testing, documentation and deployment.|
| Melissa T. Mourad | Login and opportunity details | Bcrypt/JWT authentication, current-user endpoint and role middleware; login persistence and session expiration handling; opportunity/shift details and signup API integration, including available spot calculations; UI redesign of the Opportunities, Organization Details, About and Contact pages; homepage improvements; responsive and dark mode styling; Swagger documentation and integration testing. |
| Adam M. Al Dayekh | Opportunity catalog and organization details | MongoDB catalog, filters/pagination, public organization endpoints and pages |
| Tarek N. Kronfol | Registration and posting form | Registration validation, account/file creation and listing create/edit/delete integration |

## Run locally

Use Node.js 22.16+ and npm. From the repository root:

```powershell
npm ci
cd backend
npm ci
Copy-Item .env.example .env
```

Copy the example only on first setup. In **backend/.env**, configure `MONGO_URI` (including the database name), `JWT_SECRET`, and `PORT=5000`. Generate a secret with the command in `.env.example`; keep credentials private. Use MongoDB Atlas or another replica set supporting transactions.

Start the backend:

```powershell
npm start
```

In a second terminal at the repository root, set `VITE_API_URL=http://localhost:5000` in the frontend `.env`, then run:

```powershell
npm run dev
```

Open Vite's printed URL. Restart Vite after changing environment variables. For an Atlas `querySrv ECONNREFUSED` error, see [local DNS troubleshooting](docs/fullstack-integration.md#local-dns-troubleshooting).

## API and database

React, React Router, Tailwind CSS and Vite power the frontend; Express, MongoDB/Mongoose, bcrypt and JWT power the backend. Data includes users, listings (opportunities/shifts), applications, files, hours, plans, ratings and contact messages. Listings belong to organizations; applications link volunteers to listings.

See the [API reference](docs/api.md) for every method, payload, response and authorization rule. Swagger supports interactive endpoint testing. Protected writes require a JWT and server-side role/ownership checks. New passwords need 8–72 UTF-8 bytes, a capital letter, a number and a special character.

See the [Phase 2 requirements check and deployment steps](docs/phase2-requirements.md).

## Test and verify

```powershell
npm run lint
npm test
npm run build
cd backend
npm run test:integration
```

Integration tests create and remove uniquely named disposable databases. [Phase 2 test scenarios and results](docs/phase2-testing.md) cover both roles, both themes, mobile layout, persistence, ownership, uploads and deletion.

## Screenshots

Screenshots use isolated local QA records; no production accounts were changed. The [Phase 2 screenshot gallery](docs/phase2-screenshots.md) contains light/dark desktop and mobile evidence.

| Light mode | Dark mode |
| --- | --- |
| ![Phase 2 catalog in light mode](docs/screenshots/phase2-catalog-light.jpg) | ![Phase 2 catalog in dark mode](docs/screenshots/phase2-catalog-dark.jpg) |

## Technical challenges

- **Overlapping team branches:** consolidated routing and one file-storage contract while retaining the newer pages and dashboard workflows.
- **Capacity and ownership:** MongoDB transactions and server-side checks prevent cross-organization edits and competing reservations taking the last place.
- **Persistent uploads:** bounded, validated files live in MongoDB rather than an ephemeral host filesystem; downloads are authorized and deletion removes owned files.
- **Deployment and refresh:** Vercel's SPA rewrite supports direct links; the frontend API origin connects Vercel to Render. Credits for reused UI components and photography remain in source and page captions.
