# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

HelpDesk is a centralized issue-tracking and internal knowledge-base app built with Next.js 16 (App Router) and React 19. Users submit issues, which are routed by department/issue-type to an agent, tracked through a status workflow (pending → in-progress → resolved/escalated → closed → reopened), and backed by a searchable article/FAQ library, in-app notifications, and email alerts. It supports local email/password login, Microsoft Entra ID (Azure AD) SSO, and a signed-link SSO for embedding the app inside another portal (hence "issue-desk-embedded").

The extended reference doc is `docs/README-full.md` — read it for a fuller feature/role breakdown before making structural changes.

## Commands

- `npm run dev` — start the dev server
- `npm run build` — production build
- `npm run start` — run the production build (after `npm run build`)
- `npm run lint` — ESLint (flat config in `eslint.config.mjs`, extends `eslint-config-next`)

There is no test suite/framework configured in this project (no `test` script, no Jest/Vitest). Don't assume one exists.

Local dev requires a `.env.local` with Postgres connection vars (`DATABASE_HOST`, `DATABASE_USER`, `DATABASE_PASSWORD`, `DATABASE_NAME`, `DATABASE_PORT`), JWT secrets (`ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET`), and a running PostgreSQL instance. `.env*` files are excluded from Claude's read/edit permissions in `.claude/settings.json` — don't try to read or write them.

## Architecture

### Data layer — raw SQL, no ORM

`lib/Db.ts` exposes a singleton `pg` `Pool` (reused via `global.postgresPool` in dev to survive HMR) and a `query<T>(text, params)` helper that checks out a client, runs the query, and always releases it. All DB access in the codebase goes through this helper with parameterized queries — there is no ORM/query builder. `issues_schema.sql` has the full table DDL (`users`, `issues_table`, `issue_escalation`, `issue_reopening`, `verification_codes`, `super_admins`, `company_user_records`, etc.) — check it before writing new queries so column names match.

### Departments — two lists

- **Staff departments** (the department a user belongs to: `users.department`, `issues_table.issue_submitter_department`) and each one's **issue reference prefix** (the `RTL` in `RTL-042`) live in `public.departments` (`migrations/006_departments.sql`), managed from the super admin Departments modal (`components/Modules/SuperAdmin/Departments/`, routes under `app/api/superadmin/departments/`): add, change the prefix (new references only), activate/deactivate - no rename or delete. `lib/departments.ts` loads them (cached under the `Departments_Data` tag - the routes revalidate it; refresh via `/api/revalidate-tags` after a manual SQL edit) and matches names case-insensitively, since the HR records in `company_user_records` spell some differently. Forms get options through `hooks/useDepartmentOptions.ts` (`serverActions/GetDepartments.ts`, not session-gated because registration needs them): forms that set a user's department offer active ones only, filters list every department. Registration, SSO completion and the super admin add/edit-user routes validate with `resolveDepartmentName` (active only; editing a user may keep their current department) and store the table's spelling; users created on someone's behalf (`CheckBehalfUser`) get the canonical spelling of their HR-record department. Reference prefixes come from `issuePrefixFor` (`UNK` only for a department missing from the table). Deactivate rather than delete or rename a department.
- **Target departments** (the department an issue is raised _to_) are a separate list in `group_emails` (`serverActions/GetBaseDepartments.ts`), managed from the super admin **Group Emails** modal. Issue types are found by matching the issue's target department to the issue type admin's staff department, so the two lists must spell shared departments the same way.

### Staff records (`company_user_records`)

The people an issue can be submitted for: the "submit for a user" autocomplete (`serverActions/GetCachedUsers.ts`, cached under `CachedUserRecords`) and the accounts `CheckBehalfUser` creates on someone's behalf. Managed from the super admin **Staff Records** modal (`components/Modules/SuperAdmin/CompanyRecords/`, routes under `app/api/superadmin/company-records/`): add, edit, activate/deactivate - no delete. `migrations/011_company_user_records.sql` added `is_active`, `updated_at` and `updated_by`, and a CHECK that keeps emails trimmed and lowercase, so compare with `email = LOWER(TRIM($1))`. Consumers read active records only. Deactivating a record never touches the person's account: they can still sign in and have issues raised for them (`QuickCreate` accepts an active record or an existing account), and deactivating the account stays a separate action. A deactivated account (`is_user_active = false`) is the other way round: whatever its record says, the person is left out of the autocomplete and `CheckBehalfUser` refuses them, so `superadmin/user-status` revalidates the same tag. Deleting an account (`softDeleteUser`, used by `superadmin/delete-user` and `delete-agent`) also deactivates the person's record in the same transaction; a super admin can activate it again. The department must be an active staff department (`resolveDepartmentName`; an edit may keep the current one). Every write calls `revalidateCompanyRecords()` (`lib/companyRecords.ts`), and the modal also invalidates the `CompanyUserRecordsData` query.

- **Accounts and records stay in step:** every route that creates an account (`register/complete-registration`, `sso/complete`, `superadmin/add-user`, `add-agent`) calls `ensureCompanyUserRecord`, which never changes a record that already exists and never fails the request. The modal's "Missing from records" tab lists active accounts without a record and adds the ticked ones (`add-missing`); an account whose department isn't active is listed but can't be ticked.
- **Bulk import** (`lib/excel/companyRecordsImport.ts`, `import-template` and `import` routes): the template is built on request with the active departments as a dropdown. `import` takes the file with `mode=validate` (report only) or `mode=commit`; the client sends the same file both times and the server parses it again, so nothing from the first call is trusted. Any problem in the file imports nothing. A valid file upserts by email in one statement: new emails are added, existing ones get the file's name and department and are reactivated, and records missing from the file are left alone. Limits: `.xlsx`, 2 MB, 2,000 rows.

### Auth — JWT cookies + route middleware

- `lib/Auth.ts` handles password hashing (bcrypt), and signs/verifies short-lived access tokens (1h) and longer-lived refresh tokens (7d) with `jose`, stored as httpOnly cookies (`accessToken`, `refreshToken`). `requireSession` (refresh-token based) and `requireTemporarySession` (SSO pending-registration token) are `React.cache`-memoized per request.
- `proxy.ts` is the Next.js middleware: it redirects unauthenticated users away from `/dashboard/*` and authenticated users away from auth pages (`/login`, `/register`, `/forgot-password`, `/reset-password`). It respects `NEXT_PUBLIC_BASE_PATH` when building redirect URLs.
- `lib/api-middleware/ApiMiddleware.ts` exports `withAuth(handler)`, a wrapper for `app/api/*/route.ts` handlers that runs a DB health check (503 if unhealthy), verifies the access token (401 if missing/invalid), resolves route params, and injects `{ request, params, user }` into the handler. Use this wrapper for any new authenticated API route rather than re-implementing auth checks inline.
- The `AuthJWTPayload` shape (`userId`, `email`, `username`, `role`, `department`, `isSuper`) is the canonical "current user" object threaded through the app via `contexts/UserContext.tsx` (`useUser()` hook).
- Cross-tab/embedded-iframe session sync uses a `BroadcastChannel("embed_auth_session_sync")`: `UserProvider` posts `EMBEDLOGIN` on mount, `hooks/useAuthSync.ts` listens for `EMBEDLOGIN` (different user → reload) and `EMBEDLOGOUT` (→ redirect to login). `hooks/useIsEmbedd.ts` detects iframe embedding via `window.self !== window.top`.
- Signed-link SSO for embedding (`app/api/sso/external`, `app/(auth)/sso/page.tsx`) and Microsoft Entra ID SSO (`app/api/sso/microsoft/*`, `@azure/msal-node`) are the two SSO paths, in addition to local email/password login. The Microsoft callback is hardened by `lib/microsoftSso.ts`: the authorization-code exchange is retried once **only** when the connection never opened (`retryOnConnectFailure` - codes are single-use), `/oidc/userinfo` goes through `fetchMicrosoftProfile` (timeout, one retry, throws on non-2xx), a profile without an email is rejected, and failures land on `/login?sso_error=unreachable|failed`, which `Login.tsx` shows as an alert.

### Account lock vs. deactivation

Two separate states on `users`: `is_user_active = false` is a **deactivated** account (super admin action, `app/api/superadmin/user-status`; blocks password login, SSO and token refresh). `locked_at` (`migrations/007_account_lock.sql`) is a **lock** that `app/api/login` sets after `MAX_LOGIN_ATTEMPTS` wrong passwords; it blocks password login only (423 with `locked: true`, which `Login.tsx` turns into a reset-password link). A successful reset (`app/api/reset-password`), a password set by a super admin (`superadmin/set-password`) or the super admin Unlock action (`superadmin/unlock-user`) clears it; the first two also revoke existing sessions. Super admin user management is split into single-purpose routes - `edit-user` (profile only), `user-status`, `unlock-user`, `set-password`, `send-reset-link` (`lib/passwordReset.ts`), `delete-user` - sharing the checks in `lib/userAccounts.ts`: an account that is the agent/admin of an issue type or has open assigned issues can't be deactivated or deleted, and a soft delete renames the email to `deleted_<timestamp>_<email>`.

### Roles & permissions

Three roles on `users.role`: `user` (submit/view own issues, read articles), `agent` (works assigned issues), `admin` (manages issues/agents/issue-type mappings for their department - the admin panel routes `add-agent`, `delete-agent` (agents only), `add-issuetype`, `update-issuetype`, `delete-issuetype` are scoped to the admin's own department, and an issue type's agent must be an active agent/admin of it; access to the IT Team page). A separate `isSuper` boolean (backed by `super_admins`) grants full Super Admin panel access (users, staff departments, issue types, department→agent mappings, group emails, company news - the `News` modal; `PostNewsAction`/`DeleteNews` check `isSuper`) independent of `role`. When adding UI or API routes, gate on both `role` and `isSuper` as appropriate — they are orthogonal.

### App Router structure

- `app/(auth)/` — login/register/password-reset/SSO pages (route group, no `/auth` in the URL)
- `app/(DashBoardRoutes)/dashboard/` — authenticated dashboard: issues, articles, analytics, superadmin panel
- `app/api/*/route.ts` — REST-style route handlers (most wrapped in `withAuth`); this is where server-side mutation/query logic for client components lives
- `app/articles/`, `app/it-team/`, `app/manual/`, `app/changelog/` — public/semi-public informational pages
- Server actions in `serverActions/` are used instead of API routes when a server component needs to fetch/mutate data directly (e.g. `GetIssueTypes`, `QuickCreate`, `CheckBehalfUser`). Prefer server actions for server-component data needs and `app/api` routes for client-triggered fetches/mutations that go through `AxiosClient`/TanStack Query.

### Client state

Two separate state systems are used for different purposes — don't blur them:

- **TanStack Query** (`queries/`, wired up via `components/Navigation/QueryProvider.tsx`) — server data fetching/caching/invalidation (issues, analytics, attachments, cards).
- **Zustand** (`store/`) — client-only UI state: alerts, overlays/modals, confirm dialogs, sidebar toggle, active tab, table column visibility, search, and DB connectivity status (`useDbStore`, consumed by `components/Modules/DbStatus/DbStatusPill.tsx` / `DbRecoveryManager.tsx`).

Toasts (`store/useAlertStore.ts`, `components/Modules/Alert.tsx`) stack in `components/Modules/AlertLayer.tsx`: up to 4, each with its own timer. Repeating one still on screen replaces it and adds to its `x2` count pill, unless the repeat comes within 300ms, which counts as one event firing twice (React runs effects twice in development). The layer sits above modals (`z-9999` against their `z-100`), moves to the top of the screen on phones while one is open (`useModalStackStore`), and `useFocusTrapping` includes its buttons in an open modal's Tab cycle, finding it by `data-alert-layer`. Forms that turn their submit button red during an error use `useHasErrorAlert`.

The same layer shows the "Update available" alert (`UpdateAlert.tsx`, `useUpdateAvailable.ts`) on every page: `next.config.ts` inlines `GITHUB_SHA` as `NEXT_PUBLIC_APP_VERSION` at build, and a tab compares its own with public `GET /api/version` when it comes back into view and every 5 minutes while visible, ignoring failed checks. Later hides the alert until the next of those. A build without the SHA (local dev, a local build) has no version and never offers an update. The check uses plain `fetch` with `basePath`, not `AxiosClient`, whose interceptors react to 401 and 503. Embedded in the hub, Reload reloads only the iframe, on the page it's showing. `deploymentId` uses the same SHA, so a tab that ignores the alert gets a full page load on its next navigation that reaches the server. A link prefetched before the deploy can still navigate client-side once, since that click asks the server nothing.

The dashboard navigation — the desktop sidebar (`components/Navigation/DashboardSidebar.tsx`) and the mobile drawer (`MobileSideBar.tsx`) — renders from `lib/dashboardNav.ts`: page links and modal-opening actions (New Issue, Admin Panel), their role gates, `isNavItemActive` (a section stays active on its sub-pages; Home owns the issue pages at `/dashboard/[uuid]`) and the shared row colours (`NAV_ITEM_ACTIVE_CLASSES`: a soft neutral tint, not a solid pill). Add nav items there, not in either component. From the `custom` breakpoint the sidebar is either expanded (`w-64`: logo and name, group headings, labelled rows) or collapsed to an icon rail (`w-19`, labels in tooltips portaled to `<body>`); it's never hidden. The topbar toggle (`SidebarToggleIcons.tsx`) and Shift+S switch it, `sidebarExpanded` in `useSidebarToggleStore` holds it, and the `helpdesk_sidebar` cookie (default expanded) lets the server render it, with `DashboardLayoutShell` offsetting the content panel to match. The nav scrolls when the window is too short. Expanded at 1200-1300px the content panel is only ~925px wide, so grids that switch on viewport breakpoints (`lg:grid-cols-4`) get narrow cards there; check new card content at that width. The drawer keeps `useFocusTrapping` and is `inert` while closed.

Scrollbars ("Scrollbars" in `css/globals.css`, colors from the `--scrollbar-thumb*` tokens, with their own dark values): `.app-scrollbars`, on `#main-content`, the mobile sidebar's nav and every `Modal` panel, gives itself and every scroller inside it an arrowless pill thumb (Chromium/Safari, mouse or trackpad only; touch screens keep native overlay bars, Firefox gets `scrollbar-color`); `.small-scrollbar` is the thin variant for dropdowns, menus and small card scrollers; `.layout-scrollbar` alone keeps the native scrollbar (public pages). The track is inset at both ends by the non-inherited `--scrollbar-inset` so the thumb stays off rounded corners: scrollers with `rounded-lg/xl/2xl` (and `ModalBody`) get it automatically, and a square scroller on the edge of a rounded card sets it to the card's radius (`[--scrollbar-inset:1rem]` in a `rounded-2xl` card). `#main-content` has its own rule: from the `custom` breakpoint (1200px) up it's inset at the top only; at the bottom, and on narrower screens, its bar deliberately runs under the corner ears. Don't clip the card with `overflow-hidden` instead - that slices the thumb and adds a rounded clip mask. Chromium ignores the webkit styling on any element with `scrollbar-color`/`scrollbar-width` (and `scrollbar-color` inherits), so don't use Tailwind's `scrollbar-thin` inside the scope; `scrollbar-none` is fine.

Indicators (status, priority, time labels, stat card and card header icons, issue flags, collaborator chips, account state, article type) are defined in `lib/indicatorStyles.ts`: neutral chips with no coloured borders or gradients, a dot for status, and strong colour only for High, Critical, escalated and aged unresolved issues. Use that map rather than adding a colour to one component, and keep the emails (`templates/IssueEmailTemplate.ts`) and the analytics chart status colours (`PriorityStatusChart`) in step with it. The `ColorCodes` manual section describes these rules, so update its copy when they change.

Issue permissions (what a viewer may do on an issue) live in `lib/issues/issuePermissions.ts` (`getIssuePermissions`), mirroring the server checks in `lib/IssueAccess.ts`; the issue page reads them through `useIssuePermissions`. An agent an issue was escalated away from (listed in `issue_escalation`, `isPastEscalatedAgent`) keeps read-only access: read routes and `post-comment` pass `canViewIssue`'s `allowPastAgents`, `/get-issue` returns `viewer_is_past_agent` and `getIssuePermissions` turns every action off; the issue lists don't show it to them. Reassignment keeps no history, so a reassigned agent loses the issue. The issue list's table and cards offer the critical actions (status, Reassign, Escalate, Reopen) from a ⋯ menu built in `components/Modules/IssuesData/IssueListActions.tsx`: `/get-issues` returns `viewer_is_collaborator` so rows need no extra request, the modals are hosted once in `IssuesData` (a click inside a portaled modal still bubbles through the React tree, so a modal inside a row would also open the issue), and the table's sticky Actions column only appears when some row on the page has an action. `ActionMenu` portals its menu to `<body>` with fixed positioning so scrollers can't clip it. Pins are saved copies, kept current by `useSyncPinnedIssues` (list and issue page) and the status/reopen modals.

Client HTTP calls go through the shared `lib/AxiosClient.ts` instance; `utils/AxiosErrorHelper.ts` normalizes error handling.

### Email

All mail goes through the Microsoft Graph `sendMail` API (app-only token via `@azure/msal-node`; the old Nodemailer code in `services/EmailService.ts` is commented out) using HTML built from `templates/*.ts`. There are two send functions, both returning `{ success, error? }` instead of throwing:

- `sendEmail` (`services/EmailService.ts`) — sends as `EMAIL_SENDER`. Issue notifications go through the `emailSender` wrapper in `services/EmailSender.ts`, which looks up recipients and builds the issue template. Reminders (`app/api/triggers/*`), verification codes, password resets, first-login links and `services/SendBugReport.ts` call it directly.
- `sendCustomGraphEmail` (`services/CustomEmailSender.ts`) — sends from a caller-chosen address; used only by Mail Dispatch (`/dashboard/mail-dispatch`, `components/Modules/MailDispatch/MailDispatch.tsx`, formerly "PostMail"). Page and `app/api/send-custom-email` are super admin only, since it sends as any mailbox the Graph app can reach; the route validates addresses and the 2 MB attachment limit and logs who sent each dispatch.

Both build the Graph message and hand it to the shared transport. The actual Graph call lives in `services/GraphMailClient.ts` (`sendGraphMail`): one shared MSAL client, at most 2 concurrent sends per PM2 worker (Exchange caps ~4 concurrent requests per mailbox), a 30s per-attempt timeout, and up to 4 attempts with backoff for 429 (honouring `Retry-After`), 5xx, network failures and token-acquisition failures; other 4xx fail immediately. A timed-out attempt may still have been delivered, so a retry can rarely duplicate an email. Callers that `await` a send can now wait noticeably longer during an outage (worst case ~2 minutes) before getting `{ success: false }`. Don't add another direct `fetch` to `sendMail`.

`sendEmail` wraps every email it sends (notifications and essentials) with `withNoReplyNotice` (`templates/NoReplyNotice.ts`): a slim "automated, don't reply" line at the top (after a hidden subject preheader so inbox previews stay useful) and an "unmonitored mailbox - open HelpDesk" footer linking `NEXT_PUBLIC_BASE_URL`. Mail Dispatch (`sendCustomGraphEmail`) deliberately doesn't get it. Templates must not add their own do-not-reply text.

`NOTIFICATION_EMAILS_ENABLED=false` (see `services/NotificationEmailSwitch.ts`) makes `sendEmail` skip notification emails, logging the subject and recipients and returning `{ success: true, skipped: true }`. Unset or `true` sends normally. Emails passed `essential: true` (verification codes, password resets, first-login links, bug reports) always send, as does Mail Dispatch. A new `sendEmail` call is a notification unless marked essential.

### Scheduled automation

`app/api/triggers/issues-reminder` and `app/api/triggers/autoclose-issues` are meant to be hit by an external scheduler (cron/task scheduler) and are protected by a shared `CRON_SECRET`, not by user auth — don't wrap these in `withAuth`.

### Path alias

`@/*` maps to the project root (see `tsconfig.json`), e.g. `@/lib/Auth`, `@/components/...`.

### Base path

The app is served under a sub-path (`NEXT_PUBLIC_BASE_PATH`, e.g. `/helpdesk`; `""` at the root), set as `basePath` in `next.config.ts`. Everything else imports it, and the URL helpers, from `lib/basePath.ts` - don't read the env var again.

- **Added automatically - don't prefix:** `<Link>`, `router.push`/`replace`, `redirect()` from `next/navigation`, static image imports, the metadata files in `app/` (favicon, icons, manifest link), and `request.nextUrl` (`proxy.ts` redirects by cloning it).
- **Needs `${basePath}` by hand:** `fetch`, `window.location`, `window.open`, `<form action>`, plain `<a href>`, `NextResponse.redirect`/`Response.redirect` built with `new URL(...)`, and the Microsoft SSO redirect URI. `AxiosClient` (`baseURL`) and `utils/ApiHandler.ts` already add it, so pass them app paths (`/api/...`). Paths inside `app/manifest.json` are relative so they resolve against the manifest's own URL.
- **Absolute links (emails):** build them with `appUrl(path)`; `homeUrl` is the home page URL. `NEXT_PUBLIC_BASE_URL` should be the origin only - a value that already ends with the base path is still accepted.
- **Apps Hub link** (rail and mobile drawer) goes to `NEXT_PUBLIC_HUB_URL` and is hidden when that isn't set or when HelpDesk is embedded.
- **Cookies** are set with `path: "/"`, so other apps on the same origin (the hub) receive them too. That's fine while the hub's cookie names differ from HelpDesk's (`accessToken`, `refreshToken`, `oauth_*`, `verify_email`, `sso_pending_registration`). If they could collide, scope them to `basePath || "/"` and pass the same `path` to every `cookies.delete()`.
- `public/` is served as-is under the base path - keep only static assets there, never source files (shared constants live in `lib/assets.ts`).

### Deployment config (`lib/config.ts`)

The repo is public, so nothing deployment-specific is hard-coded: no company email domain, addresses, hostnames, IPs or server paths. `lib/config.ts` reads them from environment variables in one place (base path, public URL, hub URL, `NEXT_PUBLIC_COMPANY_EMAIL_DOMAIN`, `NEXT_PUBLIC_HELPDESK_EMAIL`, `DEV_ALLOWED_ORIGINS`); `next.config.ts` imports it too, so keep it free of app imports. Add new values there. `NEXT_PUBLIC_*` values are inlined at build time, so they must be set before `next build`. `validateCompanyEmail` (`utils/Validators.ts`) rejects every address when the domain isn't set, and runs on the client and in `register`/`forgot-password`. Email inputs use `emailPlaceholder("you")`; user-facing text says "company email", not the company's domain. The deploy workflows take host paths, app names and ports from GitHub Actions repository variables (`APP_NAME`, `APP_ROOT_DIR`, `APP_PORT`, `CACHE_ROOT`, and `TEST_*` for the test pipeline) and only run where `DEPLOY_ENABLED` is `true`; `deploy.ps1` requires `-AppName` and `-AppRootDir`.

### Working on proposed changes (`.claude/skills/CHANGES.md`)

Proposed bug fixes and UI/UX changes are written up in `.claude/skills/CHANGES.md`. Each time you pick that file up:

- **Clarify first.** If anything in a proposal is ambiguous, ask before you implement. Put every open question in one round of multiple-choice questions, with a recommended option where you have one.
- **Critique and recommend.** Say so if a proposal has trade-offs, edge cases (mobile, dark mode, accessibility) or a better alternative, and point out related bugs you notice along the way.
- **Phase the work.** Split larger changes into phases. Verify each phase before you commit it, and use one focused commit per change.
- **Verify in the running app.** A signed-in dev server is usually running at `localhost:3000/helpdesk` in Chrome, so check there first. If none is running, start one (`npm run dev`). If you're blocked (e.g. a sign-in is needed, or the browser can't reach the server), ask the user to step in rather than skipping verification.

<!-- BEGIN:nextjs-agent-rules -->

### This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
