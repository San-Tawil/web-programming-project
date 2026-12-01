# Phase 2 verification

Checked locally on 1 December 2026 against the final integration branch. Browser scenarios used an isolated Atlas database and the real Express API. Production accounts were not modified.

| Scenario | Expected result | Evidence |
| --- | --- | --- |
| Homepage and catalog | API counts, combined filters, empty results and reset work | Browser, light/dark |
| Listing and organization pages | Public schedule, capacity, contact and listings appear | Browser, light/dark |
| Registration validation | Capital letter, number, special character and matching confirmation; independent password visibility | Browser and automated |
| Invalid login | Clear rejected-credentials feedback | Browser |
| Role routing | Login and homepage redirect to the relevant dashboard | Browser |
| Reservation | Cancel frees capacity; reserve restores participation | Browser and integration |
| Hours and plans | Saved entries and selected shifts survive reload; totals match | Browser and integration |
| Application review | Organizer accepts an applicant and sees reviewed status | Browser and integration |
| Applicant profile | Phone, website, bio and tags are visible to the organizer | Browser |
| Rating and profile | Saved rating and website survive reload | Browser and integration |
| Contact | Success appears after the API stores the message | Browser |
| Mobile and keyboard | No horizontal overflow at 390 px; filters expand; skip link focuses main content | Browser, both themes |
| Uploads and account deletion | Validated private files persist; ownership enforced; deletion cleans related data | Automated integration |
| Listing writes and ownership | CRUD, capacity rules and cross-organization denial | Automated integration |
| Expired JWT | Protected request rejects expired token with 401 | Automated |

Browser checks are functional and visual checks, not a full screen-reader or WCAG certification. Uploads, account deletion and listing CRUD were checked automatically rather than manually in the browser during this pass. Screenshots are in the [gallery](phase2-screenshots.md).

## Reproduce

Run `npm run lint`, `npm test`, and `npm run build` from the root. Run `npm run test:integration` from `backend` with the private MongoDB configuration. Integration scripts create uniquely named temporary databases and clean them up. Never point manual destructive test requests at a production account.

If the dashboard shows “waiting for the listing or activity API integration”, it is an older frontend build: the final branch calls `POST /api/hours` and `PUT /api/plans/:id`, then reloads dashboard data from MongoDB. Confirm both frontend and backend run the final branch, and restart/redeploy them together.

## Final automated results

Lint and production build passed. All 23 standard tests passed with local HTTP access enabled. All 26 MongoDB integration tests passed against disposable databases.
