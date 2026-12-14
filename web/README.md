# Pharma Finder Web

The Next.js dashboards serve pharmacy and admin accounts in Arabic RTL. Follow [local setup](../README.md#1-inspect-the-mock-dashboards) to start Web on port **3001**. The Express API uses port **3000**.

## Mock walkthrough

1. Set `NEXT_PUBLIC_DATA_SOURCE=mock` in `.env.local` and restart the dev server after changes.
2. Visit [sign-in](http://localhost:3001/sign-in) as `pharmacy@example.com` with any nonempty test password. Open [the inbox](http://localhost:3001/pharmacy/inbox).
3. In a separate browser profile sign in as `admin@example.com`. Mock emails beginning with lowercase `admin` select the admin role. Open [Drug Requests](http://localhost:3001/admin/requests).
4. Compare the pending and responded rows with the [shared example](../delivery-plan/acceptance.md). The inbox shows the pharmacy's view. The admin list shows the total response count. Verify full IDs in the fixtures because the table abbreviates them.
5. Try opening the admin route as a pharmacy. Expect access denial. The sign-in form and two lists use fixtures. Other dashboard pages identify upcoming [Web tasks](../delivery-plan/WEB.md).

## Switch to the integration API

Set `NEXT_PUBLIC_DATA_SOURCE=api` and `NEXT_PUBLIC_API_URL=http://localhost:3000` for local integration when the corresponding endpoints are available. The current backend only mounts health. Browser-visible configuration must contain no private credentials.

## After changing the contract

Run in `web/` after editing [OpenAPI](../delivery-plan/openapi.yaml). Keep the generated types under version control. When the [Web fixture](../delivery-plan/fixtures/web-02-mocks.json) changes, copy it to `src/mocks/web-02-mocks.json` and recheck both lists.

```powershell
npm run gen:api
npm run typecheck
npm run lint
npm run build
```
