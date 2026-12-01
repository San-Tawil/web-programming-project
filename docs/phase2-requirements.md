# Phase 2 requirements check

Reviewed against CSC443 Project Phase 2.pdf on 1 December 2026.

| Requirement | Implementation / evidence |
| --- | --- |
| Node/Express REST API | server.js, auth, catalog, dashboard, listingWrites, activity and profileFiles routes |
| Registration/login with bcrypt and JWT | Auth/register routes; registration/login and expired-token tests |
| Read all / read by ID / create / update / delete | Catalog reads and authenticated listing writes; integration ownership/capacity tests |
| User CRUD | Register; authenticated profile read/update; account deletion with related-record cleanup |
| JSON, logging and error middleware | Express JSON parser, logger and errorHandler |
| Public interactive Swagger | /api-docs, including catalog/dashboard/integration paths |
| Hosted database and relationships | Atlas users, listings, applications, files, hours, plans, ratings and messages; owner/volunteer/listing IDs |
| Protected operations and ownership | JWT/live actor checks, role checks and tenant-scoped writes; integration denial tests |
| Replace mock interactions | API-backed homepage, catalog, auth, dashboards, profile, uploads, plans, hours, ratings and contact |
| Loading, success and errors | API hooks, busy states, retry, form notices and expired-session redirect |
| Documentation | README links setup, complete API reference, test scenarios, screenshots, contributions and challenges |
| Deployed application | Current Vercel, Render, Swagger and /api/home respond HTTP 200. Final merged code still needs pushing and redeployment, then an online end-to-end check |

## Profile files

Choosing a file does not upload immediately. Select **Save profile**. Photos (JPG/PNG/WebP, up to 2 MB) and volunteer PDF CVs (up to 5 MB) are stored as binary records in MongoDB `files`. User records reference `photoFileId`, `cvFileId`, and `cvName`. Authorized downloads fetch binary content from the API. No persistent Render disk is needed.

Browser verification selected both a QA photo and PDF through profile settings, saved them, then reloaded. The photo loaded successfully and the saved CV filename remained. Automated tests also check file bytes, replacement, private access and cleanup.

## Final deployment

Push local main only after the checks pass:

```powershell
git push origin main
```

Render: branch main, root backend, build `npm ci`, start `npm start`; configure private MONGO_URI and JWT_SECRET. Vercel: branch main, Vite build `npm run build`, output dist, VITE_API_URL=https://aidconnect-api.onrender.com. Redeploy after changing Vercel environment variables. Never put Mongo credentials or JWT_SECRET in VITE variables.

After both deploy the final commit: register/login for both roles; upload and reload a photo/CV; reserve/cancel, review an application, save hours/plans, and verify page refresh. Inspect browser Network requests to confirm the Render origin rather than localhost.
