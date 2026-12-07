# Security Hardening and Production Deployment

Author: Lupe Toledo
Project: Real Estate Platform
Date: December 7, 2026

## Part 1: Secrets and Git History Audit

- Audited Git history for exposed credentials.
- Rotated development database credentials.
- Removed exposed credentials from active branch history.
- Generated separate production credentials.
- Protected environment files using .gitignore.
- Preserved existing development database records.
- Excluded sensitive files from Docker build contexts.

## Part 2: HTTP Security Headers and CORS

- Installed and configured Helmet.
- Implemented strict CORS origin validation.
- Limited JSON request bodies to 10 KB.
- Removed the X-Powered-By header.
- Implemented centralized error handling.
- Protected internal database error details.

## Part 3: Rate Limiting and Input Validation

- Limited public API requests to 100 per IP per 15 minutes.
- Validated minimum prices as nonnegative integers.
- Enforced allowed property types.
- Preserved parameterized SQL queries.
- Limited property query results to 50 records.
- Administrative endpoint protection is not applicable
  because no administrative endpoint currently exists.

## Part 4: Production Docker Configuration

- Created multi-stage frontend and backend Dockerfiles.
- Configured non-root application containers.
- Configured Nginx security headers and asset caching.
- Added PostgreSQL and Redis health checks.
- Created separate persistent production volumes.
- Removed published database and Redis host ports.
- Restricted frontend and API access to localhost.

## Part 5: Security Test Results

| Test | Observed Result | Status |
|---|---|---|
| TypeScript build | Successful | PASS |
| Production Docker build | Successful | PASS |
| PostgreSQL health | Healthy | PASS |
| Redis health | Healthy | PASS |
| Backend non-root user | node | PASS |
| Frontend non-root user | nginx | PASS |
| Unauthorized CORS | HTTP 403 | PASS |
| Authorized CORS | HTTP 200 | PASS |
| Content type protection | nosniff | PASS |
| Frame protection | SAMEORIGIN | PASS |
| X-Powered-By | Not exposed | PASS |
| Negative price validation | HTTP 400 | PASS |
| Database connectivity | Healthy | PASS |
| Property API | Three records returned | PASS |
| Property filtering | Correct condo returned | PASS |
| Sponsor API | Record returned | PASS |
| Frontend HTTP response | HTTP 200 | PASS |
| Rate limiting | Five HTTP 429 responses | PASS |
| PostgreSQL host port | Not published | PASS |
| Redis host port | Not published | PASS |
| Environment file protection | Ignored and untracked | PASS |

## Local Deployment URLs

- Frontend: http://localhost
- Backend: http://localhost:5000
- Health: http://localhost:5000/health
- Properties: http://localhost:5000/api/properties

## Limitations and Future Improvements

- Deployment is local, not publicly accessible.
- HTTPS and a production domain remain future improvements.
- Redis is provisioned but not integrated with rate limiting.
- Rate limiting currently uses an in-memory store.
- Node.js 20 should be upgraded to a supported version.
- Full browser-based functionality requires separate testing.
- Local Git backup references may retain historical credentials.
- Application records are synthetic demonstration data.

## AI Collaboration

ChatGPT assisted with security configuration, input
validation, Dockerfiles, deployment commands, and
interpretation of security test results.

Lupe Toledo implemented the changes and executed the
build, deployment, and security verification commands
in the local development environment.

## Conclusion

The local production environment was successfully deployed.
All reported security tests passed, including non-root
execution, CORS enforcement, security headers, input
validation, and public API rate limiting.
