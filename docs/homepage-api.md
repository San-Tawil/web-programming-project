# Homepage API

`features/homepage-api` is independent of the dashboard changes and includes the shared MongoDB/login foundation from `feature/login`.

`GET /api/home` returns `{ data: { opportunities: [], summary: { listings, causes, regions } } }`. The public route returns the latest three published listings and aggregate counts from MongoDB. The homepage displays loading, empty, retry and error states. Other homepage content remains static.

Run `npm ci` in the root and backend, configure `backend/.env` with `MONGO_URI` (including the database name), `JWT_SECRET` and `PORT=5000`, then run `npm start` in backend and `npm run dev` in the root. Set frontend `VITE_API_URL` to the backend origin. Swagger documents `/api/home` at `/api-docs`.

Open the homepage pull request against `main`. The dashboard branch builds on this branch and should initially target `features/homepage-api` so its PR shows dashboard changes only.
