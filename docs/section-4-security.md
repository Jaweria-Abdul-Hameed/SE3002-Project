# Section 4 — Defensive security assessment

Owner: Muhammad Aun (Area 3).

**Rules of engagement.** Everything ran on our local copy with the seeded test accounts and synthetic
requests. The assessment used only:
- passive inspection (OWASP ZAP in *safe* mode: no spider, no active scan; the run records 0 of each);
- source and configuration review;
- normal application actions.

The one "unusual" action is replaying, from the signed-in browser, a request that the UI does not offer to that
role. That is how a role check is tested without attacking anything.

| Tool | Version | Script | Evidence |
|---|---|---|---|
| Playwright (Chromium) | 1.65.1 | `tests/team/e2e/tests/security-access.spec.mjs`, matrix in `tests/team/e2e/security/access-matrix.mjs` | `docs/evidence/security/access-checks.json`; screenshots and annotations in the Playwright report |
| OWASP ZAP (Docker `ghcr.io/zaproxy/zaproxy:stable`) | 2.17.0 | `tests/team/security/zap-passive.mjs` | `docs/evidence/security/zap/` |
| OWASP Dependency-Check (Docker `owasp/dependency-check`) | 13.0.0 | `tests/team/security/dependency-check.mjs` | `docs/evidence/security/dependency-check/` |

All three also run in CI:
- the access checks and the ZAP run are in job `system-tests`;
- Dependency-Check is job `dependency-audit`;
- the reports are uploaded as the artifacts `security-results` and `dependency-check-report`.

CI run [46168048744](https://github.com/Jaweria-Abdul-Hameed/SE3002-Project/actions/runs/46168048744) (PR #27)
reproduced the local results exactly: all 11 security checks passed, ZAP found the same 8 alert rules with the
same instance counts (0 active scans, 0 spider), and Dependency-Check found the same 69 of 263.

## 4.1 Attack surface of the two workflows

The browser talks only to nginx on port 3000:
- `/` serves the React app;
- `/api/` is proxied to the Spring Boot API;
- `/storage/` is proxied to MinIO.

The API is stateless (`WebSecurityConfig.java:55`). Every route except a fixed public list needs a bearer JWT
(`anyRequest().authenticated()`, line 94). The routes below are the ones ZAP **saw** while Playwright ran
UC-1, UC-2, UC-3 and the access checks. All 28 API routes with responses are in
`docs/evidence/security/zap/observed-routes.json`.

| Workflow step | Route | Auth | Data in / out | Statuses seen |
|---|---|---|---|---|
| Sign in (test helper, not through the browser) | `POST /api/auth/signin` | public, rate-limited | email, password → access token (30 min), refresh token (7 days) | 200 |
| W1 submit | `POST /api/requests` | JWT, create REQUESTS | title, description, priority (asset, location, files optional) → request with `createdBy`, `company` | 200 |
| W1/W2 list | `POST /api/requests/search` | JWT, view REQUESTS | filters → page of requests (own only for a requester) | 200 |
| W1/W2 open | `GET /api/requests/{id}` | JWT, view (own or others) | request incl. creator, cancellation reason, work order id | 200, 401, 403 |
| Edit (UC-5) | `PATCH /api/requests/{id}` | JWT, own or edit-others | title, description, priority | 200, 403 |
| W2 approve | `PATCH /api/requests/{id}/approve` | JWT + BR-1 | optional asset status → OPEN work order linked to the request | 200, 401, 403 |
| W2 reject | `PATCH /api/requests/{id}/cancel?reason=` | JWT + BR-1 | reason (query string) → `cancelled`, `cancellationReason` | 200, 403, 406 |
| After approve | `GET /api/work-orders/{id}`, `POST /api/work-orders/search` | JWT | the new work order | 200 |
| Badge | `GET /api/requests/pending` | JWT, view REQUESTS | count of pending requests | 200 |
| Every screen | `GET /api/auth/me`, `/api/license/state`, `/api/companies/{id}`, `/api/users/mini`, `POST /api/notifications/search`, `GET /api/work-orders/urgent` | JWT | current user, company, user list, notifications | 200 |
| Session | `POST /api/auth/logout`, `POST /api/auth/refresh` | JWT / refresh token | — | 200, 401 |
| Live notifications | `/api/ws/**` (SockJS, `WebSocketConfig.java:27`) | public at HTTP level (`WebSecurityConfig.java:75`) | STOMP frames | blocked under ZAP, see 4.3 |

**Data held in the browser** (SC-1): `accessToken`, `refreshToken`, `companyId` and `lang` in
`localStorage`. The access token is an HS256 JWT whose `sub` is the user's e-mail and whose authority is
`ROLE_CLIENT`. Its `exp` is 30 minutes after `iat`.

## 4.2 Access matrix and automated access decisions

Expected decisions come from BR-1 (`RequestService.java:375`, `:460`), the role definitions
(`Helper.java`: Requester creates and views REQUESTS only; Limited Admin may not create REQUESTS) and
`Request.canBeViewedBy / canBeEditedBy` (`Request.java:64–77`).

| Action | Route | Requester | Admin | Limited Admin | Checked by |
|---|---|---|---|---|---|
| Submit a request (W1) | `POST /api/requests` | allow | allow | deny | AC-01 |
| List requests | `POST /api/requests/search` | own only | allow | allow | AC-04 |
| View a request | `GET /api/requests/{id}` | own only | allow | allow | AC-04 |
| Edit a pending request | `PATCH /api/requests/{id}` | own only | allow | allow | AC-05 |
| Approve (W2) | `PATCH /api/requests/{id}/approve` | **deny** | allow | allow | AC-02, AC-06 |
| Reject with feedback (W2) | `PATCH /api/requests/{id}/cancel` | **deny** | allow | allow | AC-03, AC-07 |
| Any of the above, signed out | all `/api/requests` routes | deny | deny | deny | AC-08 |

The Limited Admin column is already covered by UC2-A1, UC3-A1 and UC6. The checks below cover the two roles
the brief asks for, Requester and Admin, plus the signed-out case.

A denied action is tried in **two** ways. First through the UI, where the control is absent. Then as the exact
request the UI would send, made with `fetch()` from inside the signed-in page using the app's own session.
The second try matters because hiding a button is not access control. The stored state is read back
afterwards.

| ID | Role | Action | Expected | Observed (local run 2026-11-28, through ZAP) | Evidence |
|---|---|---|---|---|---|
| AC-01 | Requester | Submit a request (W1) | allowed | allowed: HTTP 200, "Work Order successfully requested", stored with `createdBy` = requester1 | screenshot; response body |
| AC-02 | Requester | Approve own pending request | denied | denied: no Approve button; direct call **403 "Forbidden"**; still pending, 0 work orders | screenshot; response; read-back |
| AC-03 | Requester | Reject own pending request | denied | denied: no Reject button; direct call **403 "Forbidden"**; `cancelled` still false | screenshot; response; read-back |
| AC-04 | Requester | View another requester's request | denied | denied: not in requester2's list; direct `GET` **403 "Access denied"** | screenshot; response |
| AC-05 | Requester | Edit another requester's request | denied | denied: **403 "Forbidden"**; title unchanged | response; read-back |
| AC-06 | Admin | Approve a pending request (W2) | allowed | allowed: HTTP 200; work order #1, OPEN, opened in the UI | screenshot; work order |
| AC-07 | Admin | Reject with feedback (W2) | allowed | allowed: HTTP 200; `cancelled` true, reason stored; row shows Rejected | screenshot; read-back |
| AC-08 | No session | Open the requests screen; view and approve a request | denied | denied: the login form is shown instead of the table; API **401** and **401**; no work order | screenshot; statuses |

**Result: 8 / 8 decisions match the matrix (3 allowed, 5 denied). This meets exit criterion EX-5 (100 %).**

`access-checks.json` stores, for each check, the role, action, route, expected result, observed result and the
raw evidence: status codes, response bodies and read-back fields. The Playwright report holds a screenshot and an
annotation per check.

## 4.3 OWASP ZAP passive scan during the workflows

**Run.** `node tests/team/security/zap-passive.mjs` does the following:
1. Starts ZAP 2.17.0 as a daemon proxy in **safe mode**.
2. Runs Playwright with the browser going through ZAP: UC-1 (W1), UC-2 and UC-3 (W2) and the access checks,
   26 tests in total, all passed.
3. Waits for the passive-scan queue to empty, then exports the report.

ZAP recorded 1,746 messages, with **0 active scans and 0 spider runs**. The browser opens the app as
`http://host.docker.internal:3000`, so that ZAP inside Docker can reach it.

**Scan limitation found on the first attempt.** ZAP buffers streaming responses, so the app's SockJS
notification channel fell back to long-polling. Those polls carry no token, so the rate limiter counts them as
anonymous: about 200 polls used up the limit of 20 anonymous calls per IP per minute, and sign-ins began to fail
with 429.

Under ZAP the browser therefore blocks `/api/ws/**` (`blockLiveUpdatesUnderZap` in `tests/team/e2e/tests/lib.mjs`).
Notifications are not part of W1 or W2, so the workflows are unaffected. As a side effect, this run confirmed
that the anonymous rate limit works (C7 below).

**Alerts** (`zap-summary.json`; full report `zap-report.html`):

| Risk (ZAP) | Alert | CWE | Instances | Where | Our assessment |
|---|---|---|---|---|---|
| Medium | Cross-Domain Misconfiguration | 264 | 23 | every API response: `Access-Control-Allow-Origin: *` | **Confirmed, Low in practice.** `docker-compose.yml:63` defaults `ENABLE_CORS` to `false`, and `WebMvcConfig.java:30–37` then allows every origin. The session is a bearer header, not a cookie, so a foreign site cannot ride a user's session. It can only read responses it can authenticate for itself. → SEC-4 |
| Medium | CSP: Wildcard Directive | 693 | 10 | HTML pages | **Confirmed.** `nginx.conf:32` whitelists many `https://*.…` hosts (Paddle, Intercom, Clarity, Google ads) that this deployment does not use. → SEC-2 |
| Medium | CSP: script-src unsafe-inline | 693 | 10 | HTML pages | **Confirmed, relevant.** Inline scripts are allowed, so the CSP would not stop an injected script. Tokens sit in `localStorage` (SC-1), so one XSS would leak the session. → SEC-2 |
| Medium | CSP: style-src unsafe-inline | 693 | 10 | HTML pages | Confirmed, low impact. MUI injects inline styles, so it is needed unless nonces are used. |
| Medium | Sub Resource Integrity Attribute Missing | 345 | 10 | `<link href="https://fonts.googleapis.com/css2?…">` | Confirmed, low impact. The Google Fonts CSS is generated per browser, so SRI cannot be used for it. Self-host the font instead. |
| Low | Server Leaks Version Information | 497 | 105 | `Server: nginx/1.31.9` on every response | Confirmed. `server_tokens` is not set in `nginx.conf`. → SEC-6 |
| Low | Timestamp Disclosure – Unix | 497 | 1 | a constant in `main.js` (`1540483477`) | **False positive:** a library constant, not server data. |
| Info | Modern Web Application | — | 10 | — | Informational only. |

**Not flagged by ZAP, found while reviewing its traffic:**
- **Source maps are public.** `GET /static/js/main.3a77ae5e.js.map` returns 200 (7.7 MB). It contains the whole
  frontend source and the `node_modules` paths. → SEC-5
- **No HSTS.** The local copy is HTTP only, so this is expected here. A real deployment behind TLS needs it.
  → SEC-6

## 4.4 Security controls reviewed

Each control is observed through the running app (Playwright or ZAP) and corroborated in the source or
configuration.

| # | Control | Observed | Source / configuration | Verdict |
|---|---|---|---|---|
| C1 | **Role check on approve and reject (BR-1)** is enforced on the server, not just in the UI | AC-02 and AC-03: 403, state unchanged. AC-06 and AC-07: allowed | `RequestService.java:375–378` and `:460–464` (SETTINGS or LIMITED_ADMIN). The UI hides the buttons with a stricter, 3-condition test (`RequestDetails.tsx:188–190`) | **Verified** |
| C2 | **Object-level access**: a requester sees and edits only their own requests | AC-04 (list and `GET`: 403), AC-05 (`PATCH`: 403) | `Request.java:64–77` (`canBeViewedBy`, `canBeEditedBy`); `RequestService.java:299` (`filterCreatedBy`) | **Verified** |
| C3 | **Authentication required**, stateless | AC-08: 401 on view and approve; the UI shows the login form | `WebSecurityConfig.java:52–55` (stateless, no CSRF needed with bearer tokens), `:94` | **Verified** |
| C4 | **Session cookie attributes and token storage** | SC-1: no session cookie at all; the only cookie is `utm_tracking_data` (HttpOnly **false**, Secure **false**, SameSite Lax, 1 year). Tokens are in `localStorage` | `JWTAuthContext.tsx:257–270` (`localStorage.setItem`); the cookie is set by the npm package `@nik0di3m/utm-tracker-hook` (`frontend/package.json:27`) | **Weakness**: any script on the page can read the tokens, and nothing protects them. Mitigated by the 30-min expiry (`application.yml:82`) and by C5. → SEC-2 |
| C5 | **Logout revokes the session** | SC-2: before 200, logout 200, then old access token **401** and old refresh token **401** | `AuthController.java:189–193` (`userService.invalidateSessions`) | **Verified** |
| C6 | **Security headers** | SC-3 and ZAP: `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, CSP with `frame-ancestors 'none'`; the API adds `Cache-Control: no-store` | `nginx.conf:32–36`; `WebSecurityConfig.java:119–122` | **Partly**: anti-framing and no-sniff are good; CSP is weak (`unsafe-inline`, wildcards), the server version is shown, no HSTS. → SEC-2, SEC-6 |
| C7 | **Rate limiting and client-IP resolution** | 429 on anonymous calls once the per-IP budget is used (first ZAP attempt; AC-08 records `rateLimited429BeforeDecision`) | `application.yml:96–107` (20/min and 80/h anonymous, 100/min per user, 5 failed logins per 15 min); `ClientIpResolver.java:72` uses the **last** `X-Forwarded-For` entry, the one nginx appends (`nginx.conf:60`), so a client cannot spoof its IP | **Verified** |
| C8 | **JWT signing key** | Configuration only (not exploited) | `application.yml:81` reads `JWT_SECRET_KEY`. `.env.example:11` ships a concrete key. Our `.env` and CI (`cp .env.example .env`) use it **unchanged**: we compared SHA-256 hashes, without printing the key | **Weakness**: anyone with the public example key could sign a token for any e-mail. → SEC-1 |

At least two controls relevant to a CMMS are reviewed, as required: session cookie attributes and token storage
(C4), and role checks (C1, C2).

## 4.5 Dependency audit (OWASP Dependency-Check 13.0.0)

**What was checked**
- **The API's shipped JAR** (the Spring Boot fat JAR, every library in `BOOT-INF/lib`): 212 Maven
  artifacts plus 12 JARs without Maven coordinates. The list with versions is in `packages-checked.csv`.
- **The frontend's `package-lock.json`**: **2,466 npm packages** (236 of them dev-only), all sent to the npm
  audit analyzer. The list with versions is in `npm-packages-checked.csv`.
- **Vulnerability data:** NVD JSON 2.0 data feeds, plus GitHub/npm advisories, CISA KEV and RetireJS.
  Dependency-Check 13.0.0 fails against the NVD *API* without a key ("Invalid API Key, length of 0"), so the
  script uses the official NVD data feeds. If an `NVD_API_KEY` is set, it uses the API instead.

**Result:** 263 dependencies in the report, **69 with known vulnerabilities** (32 Java, 37 npm). By NVD/GHSA
severity: 38 critical, 127 high, 106 medium, 49 moderate, 22 low.

A raw CVE count overstates the risk. Each entry was triaged against the version ranges in the report and
against how Atlas uses the library.

**Relevant observations**

| # | Component (version) | Evidence (from the report) | Likely impact here | Recommended correction |
|---|---|---|---|---|
| DEP-1 | `tomcat-embed-core` 10.1.55 | 19 CVEs, e.g. CVE-2026-65637 (affects 10.1.53–10.1.57), CVE-2026-53434 (10.1.0–10.1.55) | **High.** The embedded server handles every API request. Some CVEs need features we do not use (DIGEST auth, FFM connector CRLs), but input-validation fixes apply. | Upgrade Spring Boot to a patch release that brings Tomcat ≥ 10.1.58, or set `tomcat.version` in `api/pom.xml` |
| DEP-2 | `spring-core` / Spring Framework 6.2.19 | 17 CVEs in range 6.2.0–6.2.19, e.g. CVE-2026-47884 (XsltView), CVE-2026-47890 (SSE), CVE-2026-47891 (WebFlux + Aalto) | **Medium.** The listed critical ones need XsltView, SSE fragments or WebFlux, and Atlas uses none of them. Others in the same range may still apply. | Spring Framework ≥ 6.2.20 (via the Spring Boot BOM) |
| DEP-3 | Jackson **2.11.2** shaded inside `expo-server-sdk` 1.1.0 | CVE-2020-36518, CVE-2022-42003/42004 (deep nesting → DoS), CVE-2026-54512/54513 | **Low–Medium.** Used only to parse the Expo push service's responses, not user input. The app's own Jackson is 2.21.4. | Upgrade `expo-server-sdk` to a release that shades Jackson ≥ 2.18.9, or replace it with a plain HTTP call to the Expo API |
| DEP-4 | `httpclient5` 5.5.2 | CVE-2026-71290: hostname verification policy ignored (affects 5.4–5.6.3) | **Medium** for outbound HTTPS (webhooks, e-mail or OAuth providers): a man-in-the-middle could go undetected. | `httpclient5` ≥ 5.6.4 |
| DEP-5 | gRPC's **shaded Netty 4.1.124** (`grpc-netty-shaded` 1.76.3) | 73 CVEs: Netty ones fixed in releases up to 4.1.136, and one gRPC CVE fixed in 1.79.3. The report matched the Netty CVEs via a CPE carrying gRPC's version (1.76.3), but the real shaded Netty version (from `META-INF/io.grpc.netty.shaded.io.netty.versions.properties`) is inside those ranges too | **Low here.** Reached only through the Google Cloud Storage client. This setup stores files in MinIO. | Upgrade `google-cloud-storage` so that it brings gRPC ≥ 1.79.3 shading Netty ≥ 4.1.136 |
| DEP-6 | `postgresql` JDBC 42.7.11, `commons-lang3` 3.17.0 | CVE-2026-54291 (SCRAM downgrade with `channelBinding=require`); CVE-2025-48924 (`ClassUtils.getClass` recursion) | **Low.** We use neither `channelBinding=require` nor `ClassUtils.getClass` with user input. | pgjdbc ≥ 42.7.12; commons-lang3 ≥ 3.18.0 |
| DEP-7 | Frontend runtime: `axios` 0.21.4 (nested under `@aws-amplify/*`), `quill` 1.3.7, `xlsx` 0.18.5, `swiper` 8.2.2, `react-router` 6.3.0 | 23 GHSA advisories for this axios (SSRF, CSRF token leak, ReDoS); quill and xlsx advisories (XSS, prototype pollution); swiper (prototype pollution); react-router (open redirect / XSS) | **Medium.** This code runs in the user's browser, and with tokens in `localStorage` an XSS is worth the session (SEC-2). The app's own HTTP client is not this axios. | Upgrade `@aws-amplify/*` so that it uses axios 1.x (every 0.x release up to 0.31.1 is affected), or drop it if unused; `quill` 2.x; `xlsx` ≥ 0.20.2 (SheetJS CDN); `swiper` ≥ 12.1.2; `react-router` ≥ 7.18.0 (6.30.2 fixes only one of the two advisories) |
| DEP-8 | Build tooling: `webpack-dev-server`, `webpack-dev-middleware`, `proxy-addr`, `shell-quote`, `node-forge`, `launch-editor`, `svgo`… (via `react-scripts` 5.0.1) | 1 critical and several high advisories | **Low.** Used only by the development server and the build. The production image ships static files through nginx. | Move from `react-scripts` (unmaintained) to Vite, or apply `overrides` for these packages |

**Matches that do not apply here** (false positives or not applicable, so they do not count as risks):

| Component | Why it does not apply |
|---|---|
| `minio` 8.6.0 (Java **client** SDK) | The matched CVEs (e.g. CVE-2026-33419, CVE-2021-43858) are for the MinIO **server**. The CPE `minio:minio` matches both. |
| `expo-server-sdk` 1.1.0 matched as `jackson-databind:1.1.0` | Wrong CPE: the SDK's own version is read as a Jackson version. The real shaded Jackson is DEP-3. |
| `spring-security-*` 6.5.11 → CVE-2018-1258 | That CVE needs Spring Framework 5.0.5. NVD lists "any Spring Security" as the partner product. |
| `simple-xml-safe` 2.7.1 → CVE-2017-1000190 | The CVE is for the original `simple-xml`. The `-safe` fork exists to fix exactly this XXE. |
| `kotlin-stdlib` 1.9.25 → CVE-2026-53914, CVE-2020-29582 | The first concerns the Kotlin **build cache**, not the runtime library. The second was fixed in 1.4.21. |

## 4.6 Findings

Severity uses the defect scale of Section 2.7 (critical, major, minor, trivial). Each finding is linked to the risk register.

| ID | Finding | Root cause | Severity | Risk | Recommended fix |
|---|---|---|---|---|---|
| SEC-1 | The JWT signing key in use is the public sample key from `.env.example` (C8) | The example file ships a real key; the setup instructions and CI copy the file unchanged | **Major** (in a deployment that keeps it: full authentication bypass) | PR-13 (new) | Ship a placeholder; generate the key during setup (`openssl rand -base64 32`); refuse to start with the known sample key |
| SEC-2 | Session tokens are readable by any script (C4), and the CSP allows inline scripts and many wildcard hosts | Design choice (tokens in `localStorage`, no HttpOnly cookie); the CSP was copied from the hosted SaaS version | Major | PR-13 (new) | Use nonce- or hash-based `script-src` and drop unused third-party hosts; longer term, keep the refresh token in an HttpOnly, Secure, SameSite cookie |
| SEC-3 | Known-vulnerable components: Tomcat 10.1.55, Spring 6.2.19, httpclient5 5.5.2, old shaded Jackson/Netty; frontend axios 0.21.4, quill, xlsx (DEP-1 to DEP-8) | Dependencies not updated; no audit in the upstream pipeline | Major (DEP-1, DEP-7), Minor (rest) | PR-10 | Upgrade as listed in 4.5. Keep the `dependency-audit` CI job; add `--failOnCVSS 9` once the backlog is cleared |
| SEC-4 | The API answers every origin (`Access-Control-Allow-Origin: *`) | `ENABLE_CORS` defaults to `false` in `docker-compose.yml:63`, which switches off the allow-list | Minor (bearer tokens are not sent automatically) | PR-13 (new) | `ENABLE_CORS=true`, so that only `PUBLIC_FRONT_URL` is allowed |
| SEC-5 | Frontend source maps are publicly served | The CRA build emits `.map` files by default and nginx serves them | Minor (Atlas is open source; the leak is the exact build) | PR-13 (new) | `GENERATE_SOURCEMAP=false` in the frontend build, or deny `*.map` in nginx |
| SEC-6 | The server version is disclosed (`nginx/1.31.9`); no HSTS | `server_tokens` is not set; the local copy is HTTP only | Minor | PR-13 (new) | `server_tokens off;` and, behind TLS, `Strict-Transport-Security` |

None of these is a failure of the two workflows' access rules. Every access decision held (4.2). The findings
are configuration and supply-chain weaknesses around them.

## 4.7 How to re-run (Aun, for the report and the viva)

From the repo root, with the app running (`docker compose -f docker-compose.yml -f docker-compose.source.yml up -d`):

```bash
cd tests/team/e2e && npx playwright test tests/security-access.spec.mjs && npx playwright show-report   # access checks (about 1.5 min)
cd ../../.. && node tests/team/security/zap-passive.mjs        # ZAP passive + 4 specs (about 8 min); then open docs/evidence/security/zap/zap-report.html
node tests/team/security/dependency-check.mjs                  # about 4 min the first time; open docs/evidence/security/dependency-check/dependency-check-report.html
```

The ZAP run's Playwright report goes to `tests/team/e2e/playwright-report-security/`. Open it with:

```bash
npx playwright show-report playwright-report-security
```
