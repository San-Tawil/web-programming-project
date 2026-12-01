# AidConnect API reference

Local base: `http://localhost:5000/api`. Hosted base: `https://aidconnect-api.onrender.com/api`. Swagger: `/api-docs/` on the backend. Hosted routes reflect the deployed branch; this reference describes the final integration branch.

## Requests and responses

Send JSON with `Content-Type: application/json`, except file uploads below. Protected endpoints require `Authorization: Bearer <token>`. Login/register return `{token,user}`; most other successful reads/writes return `{data:...}`. Collection reads also include `pagination`; deletes return 204 without a body. Errors return `{message}` or public-catalog `{error:{message}}`.

| Status | Meaning |
| --- | --- |
| 400 | Invalid input, ID or upload |
| 401 | Missing, invalid or expired JWT, or deleted account |
| 403 | Wrong role or ownership |
| 404 | Unavailable record/file |
| 409 | Duplicate email/application, full capacity or conflicting state |
| 413 / 415 | Upload too large / unsupported file contents |
| 500 | Unexpected server failure; no internal details exposed |

## Authentication and profiles

| Method | Path | Access and body | Success |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public JSON or multipart: `name,email,password,role`; optional `phone,website,location`. Organizations also require `location,contactName,description` (20–2000 characters). Volunteers may attach `photo` and `cv`. | 201 `{token,user}` |
| POST | `/auth/login` | Public `{email,password}` | 200 `{token,user}` |
| GET | `/auth/me` | JWT; current profile and canonical file fields | 200 user object (not wrapped in `data`) |
| PATCH | `/users/me` | JWT owner; any of `name,location,phone,website,bio,tags,description` | 200 `{data:{id,...changes}}` |
| DELETE | `/users/me` | JWT owner; no body. Deletes owned files/activity and related applications; organization deletion also removes owned listings. | 204 |

Roles are `volunteer` and `organizations`. Passwords require at least eight characters, at most 72 UTF-8 bytes, an ASCII capital letter, a number and a non-whitespace special character. Emails are normalized and unique. JWTs expire after one hour. Existing passwords remain verified by bcrypt.

```json
{"name":"Volunteer Name","email":"person@example.com","password":"StrongPass1!","role":"volunteer","location":"Beirut"}
```

## Public reads

| Method | Path | Result |
| --- | --- | --- |
| GET | `/home` | `{data:{opportunities:[...],summary:{listings,causes,regions}}}` |
| GET | `/catalog` | Combined published opportunity/shift page |
| GET | `/opportunities`, `/shifts` | Published page of the selected kind |
| GET | `/opportunities/:id`, `/shifts/:id` | One published listing, organization name and confirmed count |
| GET | `/organizations/:id` | Public organization fields; private login email/phone are not fallback contacts |
| GET | `/organizations/:id/opportunities`, `/organizations/:id/shifts` | Organization-scoped published pages |

Collection filters: `q` (literal title/description/location search), `region`, `cause`, `from`, `to`, `page`, `limit`. Dates use `YYYY-MM-DD`; bounds include the full UTC day. Page defaults to 1, limit to 12 (maximum 100). Responses include `{data:[...],pagination:{page,limit,total,totalPages}}`; unscoped pages also include filter choices. Closed/cancelled/draft records are omitted.

## Listings and applications

| Method | Path | Access and body | Success |
| --- | --- | --- | --- |
| POST | `/listings` | Organization; listing body below | 201 listing |
| PATCH | `/listings/:id` | Owning organization; allowlisted listing fields | 200 listing |
| PATCH | `/listings/:id/close` | Owning organization; no body. Closes programs or cancels shifts. | 200 status |
| DELETE | `/listings/:id` | Owning organization; removes related applications/plans; child shifts become standalone | 204 |
| GET | `/applications` | JWT; current volunteer's or organization's applications; optional `page,limit` | Paginated applications |
| POST | `/applications` | Volunteer `{listingId}`; creates Reserved for open signup or Pending for approval | 201 application |
| PATCH | `/applications/:id/cancel` | Volunteer owner; no body | 200 Withdrawn application |
| PATCH | `/applications/:id/review` | Owning organization `{status:"Accepted"}` or `{status:"Declined"}` | 200 application |
| GET | `/dashboard` | JWT; role-scoped profile, listings, signups, activity and summary | 200 dashboard data |

Listing example (a shift requires a date and start/end time; programs can have flexible dates):

```json
{"kind":"shift","title":"Coastal cleanup","description":"Help care for shared spaces.","cause":"Environment","region":"Beirut","location":"Ramlet el Baida","capacity":8,"signup":"open","date":"2027-01-10","startTime":"09:00","endTime":"11:00"}
```

Optional listing fields: `parentId` (an organization-owned program), `bring`, `status` (`Draft`, `Published`, `Closed`). Signup is `open` or `approval`. Writes check ownership, future schedules, parent compatibility and confirmed capacity; reservation/review transactions protect the last place.

## Files and activity

| Method | Path | Access and body | Success |
| --- | --- | --- | --- |
| PUT | `/users/me/files/photo` | Owner; raw JPG/PNG/WebP bytes, matching Content-Type, optional URL-encoded `X-File-Name`; max 2 MB | 200 file metadata |
| PUT | `/users/me/files/cv` | Volunteer owner; raw PDF bytes; max 5 MB | 200 file metadata |
| GET | `/files/:id` | Owner or organization reviewing that volunteer's non-withdrawn application | Binary file |
| GET | `/users/:id/files/:kind` | Same authorization; adapter to the current `photo`/`cv` file | Binary file |
| POST | `/hours` | Volunteer `{title,date,hours}`; current/past date and `0 < hours <= 24` | 201 entry |
| DELETE | `/hours/:id` | Volunteer owner | 204 |
| PUT | `/plans/:id` | Volunteer `{planned:true}` or `{planned:false}`; ID is an upcoming shift | 200 planned state |
| PUT | `/volunteers/:id/rating` | Organization with a confirmed participant `{stars:1..5}` | 200 stars |
| POST | `/contact` | Public `{name,email,message}`; message max 5000 characters | 201 acknowledgment |

User documents store `photoFileId`, `cvFileId`, `cvName`; binary data lives in `files`. Replacement is transactional. Downloads use bearer headers and private/no-store responses; CVs are attachments. Contact messages persist in MongoDB; they do not send email. Calendar history derives from stored schedules, while logged hours derive only from saved time entries.
