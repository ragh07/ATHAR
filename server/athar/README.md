# ATHAR backend

ATHAR uses the project's managed MySQL database through the existing `getDb`, Manus OAuth through the existing SDK, and private Manus object storage. It does **not** use Supabase, PostgreSQL, or Supabase Auth. No Supabase credentials are available in this project. Client contracts remain in `shared/athar.ts`.

## Run and migrate

From `/home/ubuntu/athar`, run `pnpm db:migrate` before serving the application. Migration `drizzle/0001_athar_environment.sql` adds seven ATHAR tables, extends `users.role` with `staff`, and seeds only parks and settings. It preserves existing users and does not insert reports. Migrations are intentional one-time operations, not startup side effects. Both development and production use the same managed database.

The REST router is mounted at `/api/athar` before the starter's body parser. ATHAR accepts JSON bodies up to 12 MB and enforces its smaller decoded image limit separately. Normal API failures are `{ "error": "رسالة عربية" }` with an appropriate HTTP status. JSON containing unknown write fields is rejected.

Platform-owned environment names are documented in `.env.example` in this directory. Server-side credentials come from the project runtime. Never expose them to the client or replace them with sandbox LLM credentials.

## Administrator provisioning

The existing SDK verifies the `webdev_app_session` cookie or a Manus JWT in `Authorization: Bearer …`. It validates the signature, expiry and project ID, synchronizes users, and uses the existing owner-upsert behavior. `OWNER_OPEN_ID`, when supplied with the actual owner's verified Manus identity, gives that owner the `admin` role. Existing database roles are authoritative for other users.

At backend verification, `OWNER_OPEN_ID` was absent and the managed `users` table was empty. A secure one-time administrator capability was therefore issued by `create-setup.ts`. Its plaintext is saved only in `/home/ubuntu/athar-admin-setup.txt`, outside the repository, with filesystem mode 0600. Deliver that file privately to the owner. It contains Arabic `/setup` instructions and a 256-bit random code, expiring on 2026-12-21 at 09:53:50 UTC. The database stores only SHA-256, expiry and consumed state under the `admin_bootstrap` settings key. No real user or report was created by this configuration step.

The owner must leave demo mode, open `/setup`, sign in using their real Manus account, then submit the private code in the form. The code must never appear in a URL or public message. Activation verifies SDK authentication, compares the hash with `timingSafeEqual`, checks expiry, and atomically checks that no administrator exists. It promotes only that authenticated account, consumes the code and writes an audit entry. Anonymous, demo, cron, wrong-code and reused-code requests are rejected. Creation refuses when an administrator or valid pending capability exists. The issuer never prints the code. Once an admin exists, role changes use the team API. At least one administrator must remain; a configured owner cannot be demoted.

`POST /session/demo` sets a separate, signed `athar_demo` cookie for four hours. It never creates a Manus login or database user. Its visible identity is `عرض تجريبي — قراءة فقط`, role `demo`. A valid demo indicator overrides even an admin's ambient Manus session until logout, so demo mode cannot accidentally write. Real report lists, individual reports, alerts and team members are hidden in demo. With a demo cookie, stats and map use an empty report scope while retaining the five verified parks, zero counts and null degradation. Public requests without that demo cookie receive genuine aggregate values. Demo export contains only CSV headings.

## REST endpoints

All paths below are relative to `/api/athar`.

| Method and path | Access | Request and result |
| --- | --- | --- |
| `GET /parks` | Public | `Park[]` |
| `GET /stats` | Public | `Stats` containing only genuine aggregates |
| `GET /map` | Public | `ParkSummary[]`, no report photos or references |
| `POST /analyze` | Public; not demo | `{image: "data:image/jpeg;base64,…", consent:true, locale?:'ar'|'en'}` or PNG → `{analysisId, analysis}` |
| `POST /reports` | Public; not demo | `{analysisId, parkId, zone, note, humanReview?}` → HTTP 201 `{reference,id}` |
| `GET /track/:reference` | Secret capability | Public-safe `EnvironmentalReport` with a redacted timeline and five-minute signed photo URLs |
| `GET /session` | Public | `StaffSession` for admin/staff/demo, otherwise `null` |
| `POST /session/demo` | Public | Read-only demo `StaffSession`; sets separate cookie |
| `POST /session/logout` | Public | Clears ATHAR demo and application Manus session cookies; `{ok:true}` |
| `GET /setup/status` | Public | `{available:boolean}`; no identity, code or hash |
| `POST /setup` | Actual Manus user + private capability; not demo | `{code:string}` → promoted admin `StaffSession`, single use |
| `GET /reports` | Admin/staff/demo | `EnvironmentalReport[]`; demo always `[]` |
| `GET /reports/:id` | Admin/staff | Full report and audited timeline; demo gets 404 |
| `PATCH /reports/:id` | Admin/staff | Optional `status`, `severity`, `category`, `reason`, `note`, `afterImage`, `assignedTo`; returns updated report |
| `POST /reports/:id/unmerge` | Admin/staff | Separates a child report into independent `review`; returns updated report |
| `GET /alerts` | Admin/staff/demo | `Alert[]`; demo `[]` |
| `PATCH /alerts/:id` | Admin/staff | `{read:boolean}` → updated alert |
| `GET /team` | Admin/demo | `{id,name,email,role}[]`; demo `[]` |
| `PATCH /team/:id` | Admin | `{role:'admin'|'staff'|'user'}` → updated team entry |
| `GET /settings` | Admin/staff/demo | `Settings` |
| `PUT /settings` | Admin | Validated `Settings` → saved settings |
| `GET /export` | Admin/staff/demo | UTF-8 BOM CSV attachment, formula-safe cells, no photo URLs/object keys |

Public analysis and reporting are the explicit anonymous-submission exception to staff-only management writes. Being a signed-in ordinary `user` never grants dashboard read or management-write access. A staff session cannot manage roles or settings. Cron identities are excluded.

`assignedTo` is a numeric user ID represented as a string, or `null` to unassign. The target must currently have an admin/staff role. PATCH `note` is a staff audit comment and does not replace the original reporter's note. PATCH `reason` is stored in the audit note. Marking an alert read is shared team state, not a per-user preference.

## Images, visual analysis and privacy

JPEG/PNG uploads are limited to 8 MiB decoded bytes. Magic bytes must match the declared format. Sharp fully validates and re-encodes the image, rotates orientation, strips EXIF/GPS/XMP, and bounds the output to 2048 pixels per side. Both dimensions must exceed 200 pixels. Animated/multipage or over-40-megapixel input is rejected. Source image bytes are kept only in memory during processing. Persistent bytes go exclusively to `private/athar/…` object keys, never to the filesystem or MySQL.

The analysis endpoint requires explicit `consent:true` before storage or model processing. Missing or false consent is rejected server-side. `locale` is validated as Arabic or English and defaults to Arabic. The visual prompt requests the substantive description, visual reasons, suggested action and qualitative confidence in that language. Category/severity enum codes remain stable. Repeat tests verify consent failures make neither a storage upload nor a model call; no extra live vision call was made for localization.

The visual request uses `invokeLLM` with explicit `gemini-3-flash-preview`, actual image input, `max_tokens:1000`, low reasoning, and a strict JSON schema. The output is parsed and validated server-side. The prompt rejects instructions inside photos and avoids identifying people, plates or personal data. Confidence is qualitative and uncalibrated. Empty, invalid or unavailable visual output yields actionable HTTP 503; there is no invented classification fallback.

The server stores a cryptorandom 192-bit draft identifier, the trusted analysis, image key and perceptual hash. The draft expires after 24 hours. Submission reads this stored analysis; the client cannot replace it. Expired drafts fail with 410. A consumed draft returns its original report reference idempotently. An unclear image cannot create a report. A `none` category requires explicit `humanReview:true` and starts in review.

Tracking references carry 160 bits of cryptographic randomness. Possessing one authorizes that report's original image and its completion evidence. Treat the reference like a secret. Tracking responses omit reporter notes, assignees, parent identifiers, staff names, staff comments and rejection free text. All timeline actor names become `الفريق البيئي`. Responses set `Cache-Control:no-store` and `Referrer-Policy:no-referrer`. Staff and secret-reference readers receive image URLs signed for 300 seconds; no stable private-storage URL is exposed.

Timeline activities include optional stable `code` values such as `created`, `accepted`, `processing`, `resolved`, `merged` and `unmerged`, alongside the existing human-readable `action`. This allows client localization without exposing private notes or staff identity.

Rate buckets are stored atomically in MySQL, keyed by an HMAC of the remote IP and UTC hour. Analysis allows eight requests per hour. Submission allows twelve; tracking allows one hundred. Setup allows five attempts. The router does not trust arbitrary `X-Forwarded-For` input. Behind an upstream proxy, clients sharing the observed remote IP share a bucket unless the deployment configures a verified trusted-proxy policy. Cross-site browser writes and mismatched Origin headers are rejected.

Runtime storage has no delete API. Expiry removes permission to consume a draft; it does not physically erase its object. Failed analysis can leave an unreachable private object. An operator must apply object-retention/deletion policy through the storage administration surface. Do not promise automatic physical erasure. One tiny private storage-service verification image was uploaded; it is not a report or seeded application data.

## Priorities and duplicate handling

Default priority weights are severity `.60`, duplication `.25`, waiting `.15`. Settings must sum to one. Severity values are high 100, medium 60, low 25. Duplicate count saturates at five linked reports; waiting saturates at 72 hours. Each component is normalized to 0–100. Terminal tasks have priority zero. Sorting is severity first, numeric priority second, oldest first as a final tie-breaker.

Report reads recompute derived priorities and link counts. Derived writes preserve the report's business `updatedAt`. No unattended scheduler is required. The implementation scans current reports and is intended for the initial application scale; pagination and incremental aggregate jobs would be needed for a large deployment.

Automatic linking requires the same park, exact selected zone, category, age difference below 24 hours, and Hamming distance at most six on a 64-bit 8×8 grayscale average hash. Only open root reports qualify. Clean-image human-review reports are never auto-linked. A park-row lock serializes submissions so simultaneous matching reports cannot create separate roots accidentally.

Linking retains every original report, reference and photo. It sets `parentId` and logs activities and alerts for the merge. A linked report cannot be edited directly until unmerged. Public tracking follows the root's processing status and completion photo while retaining the child's own original image. Staff can unmerge a child, which returns to independent review. The perceptual rule is a screening heuristic, not an identity guarantee.

## Workflow and indicators

Allowed transitions are `new → review/accepted/rejected`, `review → accepted/rejected`, `accepted → processing/review/rejected`, `processing → resolved/review/rejected`. A terminal task can reopen into `review`. Resolving requires a valid after-treatment image. Rejecting requires a nonblank reason. Changing category or severity also requires a documented reason on the server. Assignment, category/severity changes, comments, merges, unmerges, settings, role changes and alert reads are audited. Creation, updates, merges and unmerges create alerts. Active-fire output is high severity and requires human review; the reporting flow is not an emergency service.

Public totals include every submitted report. Open/high/processing/resolved/completion metrics count root tasks, excluding rejected tasks from completion denominators. `averageResponseHours` measures the first staff status response, not a simulated SLA. Daily creation counts include submissions; daily completions count resolved root tasks. Dates use UTC.

`degradationIndexFor` is a pure experimental workload heuristic. Its five 0–100 components are mean active severity (weight .45), active tasks saturating at ten (.15), linked duplicates saturating at five (.15), average wait saturating at 72 hours (.15), and active root tasks as a share of park submissions (.10). The final value is rounded and clamped to 0–100. No reports yields `null`; reports without active tasks yield zero. Density is a logical workload proxy, not a physical measurement per square metre. An empty site is not declared environmentally safe. This is not a calibrated scientific measurement, and no official municipality partnership is claimed.

Reading staff alerts recomputes threshold and overdue conditions. A park whose index reaches the configurable threshold receives a degradation alert. An open root task older than 72 hours receives an overdue alert. Unique internal keys deduplicate each condition per park/task and UTC day, including simultaneous reads. Read state is not reset by repeated reads. Demo reads create no alerts. These checks run on demand, without an unattended scheduler.

## Park identifiers and coordinates

| ID | Name | Coordinate source |
| --- | --- | --- |
| `raghdan` | منتزه غابة رغدان | `20.0206063, 41.4327877`; [municipality](https://baha.gov.sa/en/Albums/ImageDetails/raghadan-forest-park) |
| `hussam` | منتزه الأمير حسام | `20.012892, 41.450364`; [municipality](https://baha.gov.sa/en/Albums/ImageDetails/prince-hussam-park) |
| `shukran` | منتزه السكران | `19.8396942, 41.6996565`; [municipality](https://baha.gov.sa/en/Albums/ImageDetails/AlSakran-Park) |
| `khairah` | منتزه غابة خيرة | Coordinates `null`; [Saudi Press Agency](https://www.spa.gov.sa/N2080956) |
| `mishari` | منتزه الأمير مشاري | Coordinates `null`; [Saudi Press Agency](https://www.spa.gov.sa/N2080956) |

The municipality names the third mapped park Al Sakran / السكران. The document's الشكران name is not verified as an equivalent. The stable `shukran` ID is retained only for API compatibility. Migration `0002_verified_park_name.sql` corrects the displayed source name without changing coordinates or reports.

## Verification completed

`pnpm check` passed. Unit coverage passed 12 tests in `rules.test.ts` and three in `degradation.test.ts`. Fifteen integration tests passed against a fresh isolated TiDB database using:

```sh
manus-test-db run --empty -- sh -c 'pnpm db:migrate && ATHAR_DB_TEST=1 pnpm exec vitest run server/athar/integration.test.ts server/athar/rules.test.ts server/athar/degradation.test.ts'
```

The integration suite verifies real schema migration, empty aggregates, actual signed SDK sessions, forged-token rejection, ordinary-user restrictions, demo isolation, trusted drafts, idempotent submission, expiry, duplicate linking/unlinking, completion evidence, public redaction, audit records, admin limits, atomic rate limits and CSV output. Storage and model boundaries are mocked only in repeatable tests. The suite is skipped unless explicitly enabled **and** the database host is loopback. No test data was written to the shared managed database.

Exactly one small live multimodal check was made using the existing `client/public/images/raghadan-trail.jpg`, resized in memory to 512 pixels. Despite the sandbox catalog's false vision metadata and the project catalog's sparse metadata, the actual `invokeLLM` request succeeded with schema-valid content. It returned `category:none`, `severity:low`, `imageClear:true`, `activeFire:false`. The exact result is in `vision-check-result.json`. This verifies transport and structured response behavior, not model accuracy across environmental cases. `vision-check.ts` is an opt-in paid-service check, not part of normal tests; do not rerun it as a unit test.

A separate actual object-storage check uploaded private bytes, requested a five-minute signed URL, received HTTP 200, and verified identical SHA-256 bytes. No URLs, credentials or customer photos appear in the check output. Managed migration verification found five parks, zero reports, and five applied migrations including source-name correction, bootstrap metadata and derived-alert keys. Public parks/stats/map/session HTTP checks returned 200. Anonymous reports access returned HTTP 401 with an Arabic JSON error body. The secure bootstrap was issued as intentional application configuration, without creating fake users or reports.
