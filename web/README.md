# Pharma Finder Web

The Next.js dashboards serve pharmacy and admin accounts in Arabic RTL. Follow [local setup](../README.md#1-inspect-the-mock-dashboards) to start Web on port **3001**. The Express API uses port **3000**.

## Mock walkthrough

1. Set `NEXT_PUBLIC_DATA_SOURCE=mock` in `.env.local` and restart the dev server after changes.
2. Visit [sign-in](http://localhost:3001/sign-in) as `pharmacy@example.com` with any nonempty test password. Open [the inbox](http://localhost:3001/pharmacy/inbox).
3. In a separate browser profile sign in as `admin@example.com`. Mock emails beginning with lowercase `admin` select the admin role. Open [Drug Requests](http://localhost:3001/admin/requests).
4. Compare the pending and responded rows with the [shared example](../delivery-plan/acceptance.md). The inbox shows the pharmacy's view. The admin list shows the total response count. Verify full IDs in the fixtures because the table abbreviates them.
5. Try opening the admin route as a pharmacy. Expect access denial. The mock pharmacy and patient account screens also let you try the forms using browser-local demo records.

## Switch to the integration API

1. Prepare a development database with `npm run db:deploy` and, for an empty disposable database, `npm run db:seed` in `backend/`.
2. Set `NEXT_PUBLIC_DATA_SOURCE=api` and `NEXT_PUBLIC_API_URL=http://localhost:3000` in the Web environment. `API_URL` optionally supplies a private URL reachable from Next.js, and `WEB_ORIGIN` can set the public dashboard origin behind a host-rewriting proxy. Restart Web and the API after changing their configuration.
3. On a seeded local database, use `admin@pharma-finder.local` or `nour@pharma-finder.local` with the development password defined in [seed.ts](../backend/prisma/seed.ts). Configure backend SMTP and `WEB_URL` to send credentials for a newly created pharmacy. A failed delivery stays visible in the pharmacy list with a retry action.
4. Sign in as the new pharmacy, replace its temporary password, then save an address, pin and seven weekly schedule entries. Click the map or drag the pin to place it. The map uses MapLibre with free OpenFreeMap tiles and needs no key. Its look is the project style in `public/map/pharma-finder-style.json`: brand colours, Arabic names and no shops or other places. Pharmacies appear only as our own markers. The location form also accepts device location or explicit coordinates.

5. Create a request as the seeded patient through `POST /api/requests` at a Sohag location, for example `26.5569, 31.6948`. Signed in as `nour@pharma-finder.local`, open the [inbox](http://localhost:3001/pharmacy/inbox) or the `/pharmacy/inbox/{requestId}` link from the email. The Tahta pharmacy `amal@pharma-finder.local` is out of range and sees nothing. The admin finds the request under [Drug Requests](http://localhost:3001/admin/requests).
6. For browser notifications set the `NEXT_PUBLIC_FIREBASE_*` values, including the VAPID key, in Web and `FCM_SERVICE_ACCOUNT_PATH` in the API. Without them the inbox refreshes every 30 seconds while visible.
7. In the request detail pick a reservation duration and send the response. Follow it under [active responses](http://localhost:3001/pharmacy/active). As the patient call `POST /api/requests/{id}/select`, then `PUT .../complete` or `PUT .../cancel`. The active list, inbox and [history](http://localhost:3001/pharmacy/history) follow within 30 seconds or on refresh.

The Next.js server keeps live dashboard tokens in HTTP-only cookies and relays calls to the API. Use HTTPS outside local development.

## After changing the contract

Run in `web/` after editing [OpenAPI](../delivery-plan/openapi.yaml). Keep the generated types under version control. When the [Web fixture](../delivery-plan/fixtures/web-02-mocks.json) changes, copy it to `src/mocks/web-02-mocks.json` and recheck both lists.

```powershell
npm run gen:api
npm run typecheck
npm run lint
npm run build
```
