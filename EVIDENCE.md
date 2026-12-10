# Chaos, Resilience, and Accessibility Testing
Student: Guadalupe Toledo
Project: Real Estate Platform
Branch: feature/chaos-resilience-accessibility
Testing date: December 9, 2026
Environment: Windows, Git Bash, Docker Compose, React, TypeScript, Express, PostgreSQL, Redis, BullMQ, Chrome, and Windows Narrator.

## Chaos & Resilience Drill Log


### 1. Resilience Implementation
The application was enhanced to handle database outages, broken property images, upstream API failures, and accessible keyboard interactions.

#### Frontend implementation
- Implemented dynamic property listings and search filters.
- Added an accessible error message using role="alert" and aria-live="assertive".
- Added a keyboard-accessible Retry Connection button.
- Preserved the application header and search controls during database failures.
- Implemented an inline SVG fallback for unavailable property images.
- Preserved original image alternative text and 16:9 image dimensions.
- Added semantic headings, landmarks, labeled form controls, and visible keyboard focus indicators.
- Implemented favorite buttons with accessible names and aria-pressed states.
- Identified sponsored content using an accessible complementary landmark.

#### Backend implementation
- Installed BullMQ and ioredis.
- Created the ingestion queue and worker.
- Configured exponential retry backoff.
- Added an authenticated administrative sync endpoint.
- Added upstream request timeout handling.
- Configured failed-job retention in Redis.
- Added graceful server and worker shutdown.
- Updated the production Docker Compose configuration.

#### BullMQ configuration

```typescript
defaultJobOptions: {
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 2000,
  },
  removeOnComplete: 50,
  removeOnFail: false,
}
```

This configuration permits three total attempts, consisting of one initial attempt and two automatic retries.

### 2. Drill 1 — Database Outage and Recovery
Objective: Verify that the frontend remains usable when PostgreSQL becomes unavailable.

#### Failure simulation

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml stop db
```

Only the PostgreSQL service was stopped. The frontend, API, and Redis services remained running.

#### Observed results

| Test | Observed result | Status |
| --- | --- | --- |
| Database container stopped | Exited with code 0 | PASS |
| Property API request | HTTP 500 | PASS |
| Application header | Remained visible | PASS |
| Search filters | Remained available | PASS |
| Error message | Service Temporarily Unavailable | PASS |
| Accessible alert markup | role="alert" and aria-live="assertive" | PASS |
| Retry button | Available and keyboard focusable | PASS |
| Loading state | No indefinite loading spinner | PASS |


#### Database recovery

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml start db
```

Health endpoint verification:

```bash
curl -i http://localhost:5000/health
```

Observed response:

```text
HTTP/1.1 200 OK
{"status":"healthy","database":"connected"}
```

Following recovery, the browser network panel showed:

```text
Properties request: HTTP 200 — 79 ms
Sponsors request:   HTTP 200 — 75 ms
```

All three property listings and sponsored content returned, and the error alert disappeared.
Result: PASS. Database failure handling and application recovery succeeded using the Retry Connection button without refreshing the browser.

### 3. Drill 2A — Broken Property Image
Objective: Verify that a broken image does not disrupt the property card layout or remove alternative text.
The image URL for property `prop-101` was temporarily changed using PostgreSQL:

```sql
UPDATE properties
SET image_url = 'https://example.invalid/broken-property.jpg'
WHERE id = 'prop-101';
```


#### Observed results

| Test | Observed result | Status |
| --- | --- | --- |
| Broken image request | Failed as expected | PASS |
| SVG fallback | Property Photo Unavailable | PASS |
| Property card layout | Remained aligned | PASS |
| Image aspect ratio | 16:9 maintained | PASS |
| Original alternative text | Preserved | PASS |
| Other property images | Loaded normally | PASS |
| Property API | HTTP 200 | PASS |



Chrome Developer Tools confirmed that the fallback used an inline SVG data URL.

Image attributes:

```text
width="800"
height="450"
loading="lazy"
```

Rendered image dimensions:

```text
341.042 × 191.823 pixels
```

Preserved alternative text:

```text
Front view of single-story mid-century home with large
floor-to-ceiling windows and xeriscaped lawn
```


#### Image restoration

```sql
UPDATE properties
SET image_url = 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=800&q=80'
WHERE id = 'prop-101';
```

The SQL update affected one record. All three property images subsequently loaded successfully.
Result: PASS.

### 4. Drill 2B — Upstream RESO API Failure
Objective: Verify that upstream HTTP 500 errors trigger exponential retries without deleting existing PostgreSQL property records.

#### External endpoint limitation
The assignment's suggested endpoint was initially configured:

```text
https://httpstat.us/500
```

The request failed at the TLS layer with:

```text
ERR_SSL_TLSV1_UNRECOGNIZED_NAME
```

Because the external endpoint did not return an HTTP response, a controlled local HTTP server was used inside the API container to produce a reproducible HTTP 500 response.
Temporary endpoint:

```text
http://127.0.0.1:5001
```

Verified response:

```text
HTTP status: 500
{"error":"Simulated upstream RESO failure"}
```

TLS verification was not disabled. The production environment file was not permanently modified.

#### Administrative endpoint verification
Requests with missing or incorrect administrative API keys returned:

```text
HTTP 401 Unauthorized
```

An authenticated request to the following endpoint successfully queued an ingestion job:

```text
POST /api/admin/trigger-sync
```

Observed response:

```text
HTTP status: 202
{"message":"Ingestion job queued successfully","jobId":"1","status":"queued"}
```

The administrative API key was accessed through the container environment and was not printed.

#### Ingestion worker terminal logs
Relevant excerpts from the Docker API logs, with timestamps in UTC:

```text
2026-12-10T01:14:10.550271272Z [Admin] Ingestion job 1 queued

2026-12-10T01:14:10.557149187Z [Ingestion Worker] 2026-12-10T01:14:10.556Z Job 1: Attempt 1/3
2026-12-10T01:14:10.584453971Z [Ingestion Worker] Job 1: Attempt 1/3 failed: Upstream RESO API returned HTTP 500
2026-12-10T01:14:10.591773708Z [Ingestion Worker] Job 1: Attempt 1/3 failed. Automatic retry scheduled.

2026-12-10T01:14:12.617218505Z [Ingestion Worker] 2026-12-10T01:14:12.616Z Job 1: Attempt 2/3
2026-12-10T01:14:12.619783227Z [Ingestion Worker] Job 1: Attempt 2/3 failed: Upstream RESO API returned HTTP 500
2026-12-10T01:14:12.620609664Z [Ingestion Worker] Job 1: Attempt 2/3 failed. Automatic retry scheduled.

2026-12-10T01:14:16.660189985Z [Ingestion Worker] 2026-12-10T01:14:16.659Z Job 1: Attempt 3/3
2026-12-10T01:14:16.663846044Z [Ingestion Worker] Job 1: Attempt 3/3 failed: Upstream RESO API returned HTTP 500
2026-12-10T01:14:16.667136546Z [Ingestion Worker] Job 1: FINAL FAILURE after 3 attempts. Failed job retained in Redis.
```


#### Measured retry intervals

| Retry | Expected delay | Observed delay | Status |
| --- | --- | --- | --- |
| First retry | 2 seconds | 2.033 seconds | PASS |
| Second retry | 4 seconds | 4.040 seconds | PASS |
| Final failure | After 3 attempts | After 3 attempts | PASS |


### 5. Redis Failed-Job Retention
The Redis failed-job collection was inspected directly:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml exec -T redis redis-cli ZRANGE bull:reso-ingestion:failed 0 -1
```

Observed result:

```text
1
```

The failed job metadata was inspected:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml exec -T redis redis-cli HMGET bull:reso-ingestion:1 name atm failedReason opts
```

Observed values:

```text
sync-properties
3
Upstream RESO API returned HTTP 500
{"removeOnFail":false,"removeOnComplete":50,"backoff":{"delay":2000,"type":"exponential"},"attempts":3}
```

Result:PASS. Job 1 remained available in Redis for inspection after exhausting its retries.

### 6. PostgreSQL Data Integrity Verification
The property count and a checksum of all property rows were calculated before and after the upstream failure.

```sql
SELECT COUNT(*) AS property_count,
       MD5(STRING_AGG(ROW_TO_JSON(p)::text, '|' ORDER BY p.id))
       AS data_checksum
FROM properties p;
```



| Verification | Before failure | After failure |
| --- | --- | --- |
| Property count | 3 | 3 |
| Data checksum | 90fdfcd5e149a36d5e9642ba921c55d4 | 90fdfcd5e149a36d5e9642ba921c55d4 |

Property records preserved:

| Property ID | Property title | Price |
| --- | --- | --- |
| prop-101 | Mid-Century Modern Villa | $1,250,000 |
| prop-102 | Downtown High-Rise Loft | $789,000 |
| prop-103 | Craftsman Family Residence | $915,000 |

Result: PASS. The identical checksums and property counts confirmed that existing property records were unchanged during the simulated upstream failure.

### 7. Environment Restoration
The temporary RESO endpoint was removed by recreating the API container without the environment override:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --no-deps --force-recreate api
```

The original RESO configuration was restored to its previous unconfigured state.

| Verification | Result |
| --- | --- |
| API container | Running |
| Client container | Running |
| PostgreSQL container | Running and healthy |
| Redis container | Running and healthy |
| API health endpoint | HTTP 200 |
| Temporary mock server | Removed; connection refused |
| Failed ingestion job | Retained in Redis |

Final health response:

```json
{"status":"healthy","database":"connected"}
```

Result: PASS.

### 8. Drill 3 — Keyboard and Screen Reader Defense
Screen reader: Windows Narrator
Browser: Google Chrome
Interaction method: Keyboard navigation

| Task | Observed announcement or behavior | Pass / Fail |
| --- | --- | --- |
| 1. Landmark Navigation | Featured Real Estate, heading level 1; Property search filters, search; Sponsored Content, complementary | PASS |
| 2. Filter Form | Min Price and Property Type announced as labeled controls; Search Properties button announced | PASS |
| 3. Sponsor Identification | Sponsored label announced before promotional content; Check Eligibility: Pacific Coast Mortgage, opens in a new tab, link | PASS |
| 4. Property Card Facts | Price, property title as heading level 3, full address, three bedrooms, two bathrooms, and 2,100 square feet announced | PASS |
| 5. Save Favorite Toggle | Save 1428 Elm Avenue to favorites, toggle button, not pressed; pressed state announced after keyboard activation | PASS |


#### Additional keyboard search verification
The minimum price filter was changed to $1,000,000 using the keyboard.
Observed results:
- Narrator announced the selected minimum price.
- Narrator announced the Search Properties button.
- The search returned one matching property.
- Narrator announced the updated property count.
- Mid-Century Modern Villa remained visible at $1,250,000.

#### Favorite button state verification

| Interaction | Button text | aria-pressed | Result |
| --- | --- | --- | --- |
| Initial focus | Save Favorite | false | PASS |
| First Spacebar activation | Saved | true | PASS |
| Second Spacebar activation | Save Favorite | false | PASS |

Accessibility result: All five assigned screen reader tasks passed.

Narrator announced the corresponding pressed and unpressed states. Keyboard focus remained on the button during both activations. Accessibility testing was performed independently with the screen visible and without a teammate recording the results.


## Screenshots and Supporting Evidence

Eight screenshots have been verified and saved in `docs/evidence/`.

| Filename | Evidence | Status |
| --- | --- | --- |
| 01-frontend-healthy.png | Healthy application | Saved |
| 02-database-outage.png | Database outage alert | Saved |
| 03-retry-keyboard-focus.png | Keyboard focus on retry button | Saved |
| 04-database-recovery.png | Restored listings | Saved |
| 05-broken-image-fallback.png | SVG image fallback | Saved |
| 06-fallback-image-accessibility.png | Alternative text and image dimensions | Saved |
| 07-property-image-recovery.png | Restored property image | Saved |
| 12-accessibility-keyboard-search.png | Keyboard search results | Saved |

Additional supporting evidence is documented in this file:

- Worker retry logs and exponential backoff timestamps.
- Redis failed-job metadata.
- PostgreSQL property counts and matching checksums.
- Final application health response.
- Manually verified favorite button pressed and unpressed states.

Separate screenshots for these additional tests were not saved.

## Build and Dependency Verification

| Verification | Result |
| --- | --- |
| Frontend TypeScript and Vite build | PASS |
| Backend TypeScript build | PASS |
| Production Docker image build | PASS |
| Redis connectivity | PONG |
| API health check | HTTP 200 |
| Unauthorized administrative requests | HTTP 401 |
| Authorized ingestion request | HTTP 202 |



During implementation, BullMQ initially failed to load ioredis inside the production container. Installing ioredis as an explicit production dependency and rebuilding resolved the issue.

### Dependency Security Audit

| Audit | Vulnerabilities | Result |
| --- | --- | --- |
| Frontend - all dependencies | 2 (1 moderate, 1 high) | Known limitation |
| Frontend - production dependencies | 0 | PASS |
| Backend - all dependencies | 0 | PASS |
| Backend - production dependencies | 0 | PASS |

Installed frontend development dependencies:
- Vite: 5.4.21
- esbuild: 0.21.5
- React plugin: 4.7.0
- Local Node.js: 24.20.0

The frontend audit identified an esbuild development server vulnerability and an affected Vite dependency chain. The recommended forced upgrade to Vite 8.4.2 introduces breaking changes.

The existing versions were retained to preserve the tested implementation. The production frontend serves compiled static files through Nginx rather than the Vite development server.

The development vulnerabilities remain unresolved. A compatible dependency upgrade and regression testing are recommended before broader deployment. No forced audit fix was performed.


## Known Limitations

- The prescribed screen-dimming and teammate observation procedures were not performed. All five functional screen reader tasks were tested independently and passed.
- The ingestion worker demonstrates upstream failure handling and retry behavior. Complete production RESO synchronization and database writes are outside the implemented drill.
- The external HTTP 500 endpoint was replaced with a controlled local mock because of a TLS connection failure.
- Existing property alternative text was preserved as required by the image fallback test. Stock photographs and their descriptions require further accuracy review.
- Sponsor content is demonstration data and is not a verified commercial mortgage offer.
- The five accessibility tasks passed, but full WCAG compliance has not been established.
- Final production verification passed. Git and submission checks remain pending.

## AI Assistance and Human Verification
ChatGPT assisted with implementation guidance, debugging, test procedures, and preparation of this evidence document. I executed the terminal commands, inspected Docker service status, reviewed browser network requests, verified PostgreSQL records, inspected Redis job metadata, and manually tested Windows Narrator announcements.

## Final Test Summary

| Assignment component | Result |
| --- | --- |
| Resilience implementation | PASS |
| Database outage handling | PASS |
| Database recovery | PASS — recovered without browser refresh |
| Broken image fallback | PASS |
| Image restoration | PASS |
| Upstream HTTP 500 simulation | PASS — local mock |
| Exponential retry backoff | PASS |
| Failed-job retention | PASS |
| PostgreSQL data integrity | PASS |
| Environment restoration | PASS |
| Screen reader tasks | 5 of 5 PASS |
| Evidence and submission preparation | IN PROGRESS |

## Final Production Verification

| Verification | Observed result | Status |
| --- | --- | --- |
| Docker Compose configuration | Exit code 0 | PASS |
| Production image build | 33/33 stages completed using build cache | PASS |
| API container | Running | PASS |
| Client container | Running | PASS |
| PostgreSQL container | Healthy | PASS |
| Redis container | Healthy | PASS |
| API health endpoint | HTTP 200, database connected | PASS |
| Frontend Nginx server | HTTP 200 | PASS |
| Redis connectivity | PONG | PASS |
| PostgreSQL property count | 3 | PASS |
| PostgreSQL checksum | 90fdfcd5e149a36d5e9642ba921c55d4 | PASS |
| Redis failed-job retention | Job 1 retained | PASS |

All final production health and data integrity checks passed.
The original property records remain unchanged, and the failed
ingestion job remains available for inspection.

Previously documented security and accessibility testing
limitations remain applicable.
