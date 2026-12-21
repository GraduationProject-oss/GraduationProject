# Pharma Finder release handoff

The API runs as a persistent Node.js 24 service. The web app uses Next.js with a separate root directory. The local verification on 21 December 2026 used isolated PostgreSQL and synthetic accounts. Both new migrations were subsequently applied to the shared Supabase database. Those seven migrations are current there. The eighth, `20261221200000_staff_recovery`, has run only on disposable databases. Apply it with `npm run db:deploy` before running this version against any other database. The application has not been deployed.

Hosting uses the [Render Blueprint](../render.yaml) and Vercel. Follow the [deployment steps](deploy.md).

## 1. Configure the two environments

Keep local values in `backend/.env` and `web/.env.local`. Use the matching example files for the full key list. Store hosting values privately in the respective service environment. Rebuild Web after changing public values.

| Service | Configuration |
|---|---|
| API database | Use a clean PostgreSQL database. Set pooled `DATABASE_URL` for runtime and `DIRECT_URL` for Prisma. Keep development accounts out of production. |
| API origin | Set `NODE_ENV=production`, `WEB_URL` to the HTTPS dashboard origin without a trailing slash and `CORS_ORIGINS` to allowed origins including that exact origin. Use a trusted reverse proxy with HTTPS and one forwarded hop. |
| API sessions | Generate separate random `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` values of at least 32 characters. Rotation invalidates existing tokens. |
| Rate limits | Set the same random `WEB_PROXY_SECRET` (32 characters or more) in both services. The web server then forwards each visitor's address, so pharmacies do not share one sign-in limit. Use it only where the host writes `x-real-ip` itself, as Vercel does. `TRUST_PROXY_HOPS` is the number of proxies in front of the API. |
| Email | Fill `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and verified `MAIL_FROM`. Verify pharmacy onboarding, failed delivery retry, patient recovery and request links using designated test accounts. |
| Google | Set `GOOGLE_CLIENT_ID_WEB`, `GOOGLE_CLIENT_ID_ANDROID` and `GOOGLE_CLIENT_ID_IOS` for the corresponding patient clients. Confirm provider sign-in and retries on a device. |
| Firebase | Mount the service account JSON privately and set `FCM_SERVICE_ACCOUNT_PATH` to its absolute path. Use the same project for Web's five `NEXT_PUBLIC_FIREBASE_*` settings. Test foreground, background, denied permission, logout and the inbox link. |
| Images | Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. Check an authenticated upload and deletion with synthetic images. Keep the storage account stable while images exist. |
| Retention | Set approved `UNUSED_UPLOAD_HOURS` and `CLOSED_UPLOAD_DAYS`. Zero disables that category. Each hour the API processes up to 50 uploads. Closure is completion, cancellation or expiry. Deletion revokes the database reference before storage removal and retries failed storage calls. A signed URL should be treated as sensitive until the asset is deleted. |
| AI | Set `AI_SERVICE_URL` to the HTTPS FastAPI base and `AI_SERVICE_TOKEN` if bearer authentication is required. Verify GET /health, POST /correct with drugName, and POST /ocr with multipart image. Use the [AI examples](fixtures/ai-01-examples.json). Measure OCR separately. |
| Web | Set `NEXT_PUBLIC_DATA_SOURCE=api`, `WEB_ORIGIN` equal to `WEB_URL`, and both `API_URL` and `NEXT_PUBLIC_API_URL` to the API origin without /api. MapLibre uses the included style unless overridden. |

Run `npm --prefix backend run release:check` from the repository root. This checks local configuration without contacting providers or printing secrets. Use `-- --backend` if checking just the backend. A passing check only confirms configuration.

## 2. Prepare the database and run Node

| Component | Root | Build | Run |
|---|---|---|---|
| API | backend | `npm run release:build` | `npm start` |
| Web | web | `npm ci && npm run build` | Vercel Next.js preset or `npm start` on port 3001 |

The API uses the host's PORT, default 3000. Keep the process running for notifications, expiry and cleanup. Configure the health check at `/api/health`. Read the AI status separately.

1. After the API build and before starting the new version, verify the database destination and take a backup. Run `npm run db:deploy` once in backend. The two new migrations add deletion tracking and patient reset fields. Keep the previous build available for rollback. The new columns are nullable.
2. On a fresh database, set `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` (16 characters minimum, 72 bytes maximum). Run `npm run ops:setup -- --admin` then `npm run ops:setup -- --admin --apply`. Remove both variables immediately. Existing administrator accounts prevent bootstrap. Do not seed production.
3. Set `DRUG_DICTIONARY_PATH` to the approved UTF-8 JSON file. The expected shape is `{"source":"supplier and version","names":["Example A","Example B"]}`. Run `npm run ops:setup` for a preview and `npm run ops:setup -- --apply` to add missing normalized entries. Existing entries are preserved. The repository contains development data only.
4. Start the API and Web with the settings above. Confirm the final Sohag service boundary, pending timeout, closed-pharmacy policy, admin permissions and metric definitions with the team.

## 3. Verify the handoff

- From backend, set `TEST_DATABASE_URL` in the shell to an empty disposable loopback PostgreSQL database named pf_test_* and run `npm run test:integration`. The helper migrates, seeds and writes fixtures there. It disables external senders.
- Run `npm run probe` from backend with `PROBE_URL` and an optional temporary patient `PROBE_TEST_TOKEN` for session and dictionary timings. Use `PROBE_COUNT` and `PROBE_INTERVAL_MS` for sequential sample size and spacing. Remove the temporary token afterwards. A short local sample cannot establish 99% uptime or load capacity.
- Pharmacies and administrators recover a password from the sign-in page. The emailed `/reset-password` link lasts 15 minutes and works once. A super admin adds team members under `/admin/admins`; their invitation lasts 24 hours.
- The Flutter team can use POST /api/auth/recovery with email and POST /api/auth/recovery/confirm with email, token and password. Password accounts with email support this flow. Codes expire after 15 minutes, work once, and revoke previous sessions on success.
- Repeat [AT-01 through AT-13](acceptance.md) on the hosted build with Flutter and the real providers. Compare admin CSV and dashboard over identical timestamps. Record uptime for the agreed observation window and API, search and OCR performance under the agreed load.
