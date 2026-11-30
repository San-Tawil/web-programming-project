# AidConnect

AidConnect is a CSC443 Phase 1 frontend for volunteer coordination in Lebanon. Volunteers can discover opportunities, reserve shifts or apply for approval, and track their hours. Organizations can publish listings and manage applications and participants.

- **Team** JavaJunkies
- **Assigned topic** Volunteer Opportunity Board
- **Repository** [San-Tawil/web-programming-project](https://github.com/San-Tawil/web-programming-project)
- **Live demo** [AidConnect](https://aid-connect-web.vercel.app/)

## Phase 2 catalog and public reads — Adam M. Al Dayekh

The catalog at `/opportunities` queries Express and MongoDB. It searches titles, descriptions and locations, combines region, cause and date filters, and preserves filters during pagination and refresh. Cards link to database-backed listing details and the organizer's public route. Empty results, loading and API failures have distinct states and failed requests can be retried.

### Run the integrated app

1. Install dependencies with `npm ci` in the repository root and again in `backend`. Use Node 22.16 or later in the Node 22 line.
2. Copy `backend/.env.example` to `backend/.env` and set `MONGO_URI` to the approved database URI **including its database name**, plus the login team's `JWT_SECRET` and `PORT` (default 5000). Keep this file private. In a development database, use the [listing model](backend/models/Listing.js) to create published records referencing organization account IDs.
3. Run `npm start` from `backend`. Set `VITE_API_URL=http://localhost:5000` in the root frontend environment, or use the deployed API origin. Restart Vite after changing the URL. Run `npm run dev` in the root.
4. Open `/opportunities` on Vite's URL. Swagger UI on the backend at `/api-docs` includes query parameters, examples and errors. The original Phase 1 walkthrough below describes demo workflows.

### Public GET endpoints

| Resource | Behavior |
| --- | --- |
| `/api/catalog` | One ordered page of opportunities and shifts across organizations. |
| `/api/opportunities`, `/api/shifts` | One ordered page of the selected listing kind. |
| `/api/opportunities/:id`, `/api/shifts/:id` | One published listing of the requested kind. |
| `/api/organizations/:id` | Public organization profile and explicitly public contact fields. |
| `/api/organizations/:id/opportunities`, `/api/organizations/:id/shifts` | Published listings belonging to this organization. |

All reads are public. Collection queries accept `q`, `region`, `cause`, `from`, `to`, `page` and `limit`. Region and cause use exact matches. Date bounds include the entire UTC day. Undated opportunities appear when no date bound is supplied. Page numbering starts at 1, with 12 results per page by default and a maximum of 100. Responses use `data` and collection responses include `pagination`. Invalid query values or malformed IDs return 400, unavailable resources return 404 and unexpected errors return a generic 500.

### Verification and handoff

All 22 Node tests passed with a local MongoDB replica set, including five endpoint tests. To reproduce, set `CATALOG_TEST_MONGO_URI=mongodb://127.0.0.1:27017` for a running local test server and run `npm test` in the root. The endpoint suite creates and removes its own uniquely named database and skips when the variable is absent. Coverage includes a newly published listing, literal search, combined filters, inclusive end dates, pagination, missing records and private fields. Lint and the frontend build passed. Chromium checks exercised mobile layout, keyboard navigation, refresh, empty results, details and retry.

![Catalog showing three published local MongoDB listings](docs/screenshots/phase2-catalog.png)

The [model and API handoff](docs/catalog-contract.md) records the proposed contract. The organization page at `/organizations/:id` reads its profile and both paginated listing feeds from the public API. Browser checks covered catalog-to-organizer navigation, refresh, empty feeds, missing profiles, retry and pagination. [Organization page screenshot](docs/screenshots/phase2-organization.png). Team schema confirmation, integration with the protected create/edit and signup actions, and verification against the shared hosted database remain pending. The screenshot shows an isolated local MongoDB database. Phase 1 contribution evidence is recorded separately in [PR #6](https://github.com/San-Tawil/web-programming-project/pull/6).
## Phase 2 dashboard API

See [dashboard setup, API contracts, demo data and verification](docs/dashboard-api.md). The `features/dashboard-api` branch merges the latest MongoDB login foundation and connects homepage reads, dashboard applications/reservations/reviews, summaries, and profile text updates to Express. Teammate-owned catalog, registration and listing-edit integrations remain separate.

## Team and page ownership

Page ownership and contributions recorded for the project.

| Team member | Page or view 1 | Page or view 2 | Contributions |
| --- | --- | --- | --- |
| Hassan ElTawil | Homepage | Volunteer and organization dashboards | Led homepage development and built workflows for both dashboards. Also worked on the opportunities catalog, contributed to login and registration, and integrated the final project changes. |
| Melissa T. Mourad | Log in | Opportunity details | Login form and error feedback, session handling, and opportunity details and signup actions. |
| Adam M. Al Dayekh | Not documented | Not documented | Individual page ownership needs confirmation from the team; no attribution has been inferred. |
| Tarek N. Kronfol | Sign up | Full-page posting form | Role-specific registration and the opportunity/shift posting flow. |

## Run locally

Use Node.js 22.12 or later with npm. From the folder containing `package.json`, run:

```bash
npm ci
npm run dev
```

Open the URL printed by Vite. For the Phase 2 catalog and login, also run the backend described above.

```bash
npm run lint
npm test
npm run build
npm run preview
```

The production build goes to `dist/`. Use the preview URL to try the production build locally.

## Optional backend from `feature/login`

Login now uses the MongoDB backend. Configure the backend before signing in; the old browser-local registration flow still awaits its separate API integration.

```bash
cd backend
npm ci
cp .env.example .env
npm run dev
```

On PowerShell, use `Copy-Item .env.example .env`. Generate the JWT secret using the command in `.env.example` and set `JWT_SECRET` before using authentication. The default API port is 5000; Swagger documentation is at `http://localhost:5000/api-docs`.

## Feedback fixes

`features/main-pages-feedback` starts from `feature/login` (including its two commits ahead of main). It adds organization profiles, combined catalog filters, the existing brand logo as a favicon, compact homepage photo content, and registration passwords requiring at least eight characters with a letter and a number. Existing inline comments and team documentation are retained and the leftover README branch label is removed. Git history and submission deadlines cannot be changed by these fixes.

## Try the demo

| Role         | Email                     | Demo password |
| ------------ | ------------------------- | ------------- |
| Volunteer    | `hassan@example.com`        | `password123` |
| Organization | `team@aidconnect.example` | `password123` |

1. Visit **Opportunities**, search by title, cause, or location, and combine region, date, and cause filters. Filters stay in the URL and can be cleared together. Open a listing to see its details, then select its organizer to view the organization profile.
2. Sign in as the volunteer and open **Find shifts**. Reserve **Coastal cleanup** or apply for **After-school homework club**. See the result under **My shifts** or **Applications**.
3. In the same browser tab, log out and sign in as the organization. Open **Applications** to review requests and view volunteer profiles. Under **Listings → Participants**, select a confirmed participant’s name to open their profile.
4. Open **Listings → Open full posting form** to create an opportunity or shift. Use **My opportunities** to edit, close, or delete an opportunity.
5. Open volunteer **Profile settings** to edit contact details, a bio, and tags, or attach a CV. Use **Hours & planning** to log hours and estimate planned time.

## Views and entities

| View                                  | Route or entry point                                                                    |
| ------------------------------------- | --------------------------------------------------------------------------------------- |
| Homepage                              | `/`                                                                                     |
| Opportunity catalog                   | `/opportunities`                                                                        |
| Organization details                  | `/organizations/:id`                                                                    |
| Opportunity or shift details          | `/opportunities/:id`                                                                    |
| Volunteer profile details             | **View profile** under organization Applications or select a participant under Listings |
| Add or edit listings                  | `/organizations/opportunities/new` to post, or **Edit** under organization Listings     |
| Volunteer and organization dashboards | `/volunteer/dashboard` and `/organizations/dashboard`                                   |
| Login                                 | `/login`                                                                                |
| Registration                          | `/register`                                                                             |
| About and Contact                     | `/about` and `/contact`                                                                 |

The primary entities are **volunteers**, **organizations**, **opportunities**, **shifts**, and **applications or reservations**. An organization owns its listings. A shift can stand alone or belong to an opportunity. Volunteer profiles also track availability-related activity through hours and planned shifts, and organizers can rate confirmed volunteers.

## Mock data and accessibility

`src/data/dashboardDemo.js` seeds listings, signups, and completed-shift examples. A shared React reducer applies posting, editing, closing, deleting, reservation, and application-review changes immediately. Listings, applications, ratings, and activity reset on refresh. Registered demo accounts and text profile edits use browser storage, while photos and CVs are temporary. The Contact form demonstrates validation and confirmation without delivering messages.

The app uses React, React Router, Tailwind CSS, and Vite. It includes semantic landmarks, labeled controls, a keyboard skip link, visible focus, status announcements, and reduced-motion behavior. React Bits supplied animation and navigation components, and photo credits appear on the site. [React Bits](https://reactbits.dev/)

## Challenges and how we addressed them

- **Combining overlapping branch changes.** The posting form and opportunity details branches both touched routing and the organization dashboard. We integrated the full-page form and the newer details and login improvements while keeping the working signup routes and participant profiles.
- **Keeping volunteer and organization actions separate.** Both roles use the same demo state, but their workflows differ. We matched listings to organization IDs, limited organizers to their own listings, and kept volunteer reservations and applications in the volunteer flow.
- **Keeping opportunities and shifts consistent.** A shift can belong to a larger opportunity or stand alone. We added checks for dates and capacity, and made linked shifts standalone when their parent opportunity is deleted so those shifts remain available.
- **Improving mobile layout and keyboard navigation.** We found that the opportunity details page inherited the dashboard's scroll lock and that some homepage effects were disabled on small screens. We limited the scroll lock to dashboards, adapted the effects for mobile, and checked the keyboard skip link at desktop and mobile widths.
- **Supporting direct links after deployment.** React Router handles navigation in the browser. We added a Vercel rewrite so opening or refreshing a URL loads the app and reaches the correct page.

## Screenshots

### Homepage

![AidConnect homepage with Browse opportunities and Post an opportunity actions](docs/screenshots/home.png)

### Mobile opportunities catalog

![Mobile catalog with a search field, account links, and opportunity cards](docs/screenshots/catalog-mobile.png)

### Organization application review

![Organization dashboard showing a pending application and View profile, Accept, and Decline buttons](docs/screenshots/organization-applications.png)

### Opportunities catalog on desktop

![Desktop opportunity catalog with search and listing cards](docs/screenshots/opportunities.png)

### Opportunity details

![After-school homework club details showing the location, schedule, and signup options](docs/screenshots/opportunity-details.png)

### Volunteer dashboard

![Volunteer dashboard overview with applications, shifts, and hours navigation](docs/screenshots/volunteer-dashboard.png)

### Organization dashboard

![Organization dashboard overview with listing management, applications, and schedule navigation](docs/screenshots/organization-dashboard.png)
