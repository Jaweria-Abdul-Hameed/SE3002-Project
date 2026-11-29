# Section 6 — Test completion report

Prepared by the team: Jaweria Abdul Hameed (24I-3025), Mohsin Khan (24I-3135), Muhammad Aun (24P-3099).
Test period 2026-11-25 to 2026-11-29.

| | |
|---|---|
| System | Atlas CMMS, module "Maintenance Requests → Work Orders" (W1 submit, W2 approve/reject) |
| Repository | https://github.com/Jaweria-Abdul-Hameed/SE3002-Project (public) |
| Upstream and baseline | https://github.com/Grashjs/cmms, commit `a3c7ce38adedeb90ac13c280e8ccad6622ff2a42` (tag `baseline-a3c7ce3`) |
| Build assessed | `main` after PR #28 (merge commit `f1a780fc`); CI run [46193986388](https://github.com/Jaweria-Abdul-Hameed/SE3002-Project/actions/runs/46193986388), all jobs green, image published to GHCR |
| Test basis | Section 1 (FR-01..FR-12, BR-1..BR-4, assumptions A-1..A-4) |

## 6.1 Results by testing activity

| Activity (section) | Technique | Executed | Result | Evidence |
|---|---|---|---|---|
| Static analysis (2.1) | SonarQube; hand-calculated CC | whole API: 41,833 ncloc | CC of `cancel` = 8 by hand and by SonarQube; ratings Reliability E, Security D, Maintainability A (whole upstream code) | `docs/evidence/sonar/` |
| Unit, white-box (2.3) | basis paths, MCC, MC/DC | 52 tests | 52 pass; **100 % line and branch** coverage of the 8 in-scope methods | CI `tests` job, JaCoCo |
| Custom mutation operators | unit tests of the PIT plugin | 9 tests | 9 pass | `tests/team/pit-mutators` |
| Mutation (2.8) | PIT 1.30.2 + 2 custom operators | 114 mutants | **114 killed (100 %)**, test strength 100 % | PIT report |
| API (2.4, 2.5) | EP, 3-point BVA from the OpenAPI spec, decision table, state transition | 115 tests | 70 pass; 45 `todo` = known defects, each linked to an issue; 0 unexpected failures | CI `system-tests`; API coverage 100 % of paths, operations and parameters |
| Use cases (2.6) | 6 use cases, 30 browser flows | 30 | all pass (known defects as `test.fail`) | Playwright report |
| Usability and accessibility (3) | keyboard-only and error-recovery tests; axe; Lighthouse | 2 + 6 + 6 | 10 distinct issues found; fixed screen: axe 4 rules → 0, Lighthouse accessibility 89 → 100 | `docs/evidence/a11y/` |
| Security (4) | access matrix (Playwright), ZAP passive, Dependency-Check | 11 checks; 1,746 proxied messages; 263 dependencies | 8/8 access decisions correct; 8 ZAP alert types; 69 vulnerable dependencies; findings SEC-1..6 | `docs/evidence/security/` |
| Performance (5) | k6, 1 and 5 users, 2 runs each | 4 runs (+ 4 re-runs, + 4 in CI) | all within limits (p95 ≤ 89.4 ms; 0 % failures) | `docs/evidence/perf/` |
| Recovery (5) | Testcontainers + test double | 1 test | passes; fails if `@Transactional` is removed | `docs/evidence/recovery/` |
| CI quality gate (2.8) | GitHub Actions; branch protection | every PR | fix PR #23 red → green; PR #24 blocked | `docs/evidence/ci/` |

## 6.2 Exit criteria: actual against target

The three **release criteria** chosen in the test plan (§2.2.6) are EX-1, EX-2 and EX-4.

| ID | Criterion | Target | Actual | Met? |
|---|---|---|---|---|
| **EX-1** (release) | Every BR-2 state-transition case executed; every failure a triaged defect | 100 % executed; 0 untriaged failures | 9/9 cases (ST-01..ST-09) executed = **100 %**. ST-07 failed on the baseline → D1 (#6), now **fixed** and passing. ST-08 → D4 (#9), ST-09 → D5 (#10): both triaged (defer). **0 untriaged failures** | **Yes** |
| **EX-2** (release) | Statement and branch coverage of the in-scope methods | 100 % / 100 % | **100 % / 100 %** for all 8 in-scope methods (CI step "Exit criterion EX-2") | **Yes** |
| EX-3 | Mutation score of `RequestService` | ≥ 80 % | **100 %** (114/114) | Yes |
| **EX-4** (release) | W1 submit under 5 concurrent users | p95 ≤ 500 ms; failures < 1 % | p95 **47.2 ms** and **38.1 ms**; failures **0 %** (team re-run: 38.5 / 37.0 ms; CI: 24.9 / 25.0 ms) | **Yes** |
| EX-5 | Access-matrix checks match the expected result | 100 % | **8/8 = 100 %** | Yes |

## 6.3 Findings register (all activities)

Every API, accessibility, security and performance finding, with its root cause, severity, risk and fix.
Severity uses the defect scale (critical, major, minor, trivial); "Risk" links to the risk register (§2.2).

### API and business-rule findings (Sections 2.5, 2.7)

| ID | Issue | Finding | Root cause | Severity | Risk | Fix | Status |
|---|---|---|---|---|---|---|---|
| D1 | #6 | A rejected request can still be approved | `approveInternal` checks only `workOrder != null`, never `isCancelled()` (state split over two fields) | major | PR-1 | guard `isCancelled()` → 406 (PR #23) | **fixed, verified** |
| D2 | #7 | Empty or spaces-only title accepted | no `@NotBlank` on the DTO; the UI's `required()` does not trim | minor | PR-3 | `@NotBlank`; `Yup.string().trim().required()` | open (defer) |
| D3 | #8 | `PATCH` wipes fields that were not sent | the update copies every DTO field, including nulls, onto the entity | major | PR-4 | copy only non-null fields (or require the full object for PUT) | open (defer) |
| D4 | #9 | A rejected request can be rejected again; reason overwritten | `cancel` checks only the approved state | minor | PR-1 | shared `assertPending()` guard | open (defer) |
| D5 | #10 | A rejected request can still be edited | `patch` checks only the approved state | minor | PR-1 | same `assertPending()` guard | open (defer) |
| D6 | #11 | Two simultaneous approvals create two work orders | check-then-act with no lock; no unique constraint on `work_order.parent_request_id` | major | PR-5 | `@Version` on `Request`; unique constraint | open (defer, next release) |
| W1 | #12 | Title > 255 characters → 500 | no `@Size(max=255)`; the database rejects it | minor | PR-9 | `@Size` validation → 400 | open (defer) |
| W2 | #13 | Description > 10,000 characters accepted | the length in the spec is not enforced | minor | PR-9 | `@Size(max=10000)` | open (defer) |
| W3 | #14 | A number is accepted for a string field | Jackson coerces scalars by default | trivial | PR-9 | disable scalar coercion | won't fix |
| W4 | #15 | Unknown enum value → 500 | `HttpMessageNotReadableException` not mapped to 400 | minor | PR-9 | global exception handler → 400 | open (defer) |
| W5 | #16 | Id ≤ 0 → 404 instead of 400 | ids are not validated before lookup | trivial | PR-9 | `@Positive` on the path id | won't fix |
| W6 | #17 | Non-numeric id → 500 | `MethodArgumentTypeMismatchException` not handled | minor | PR-9 | exception handler → 400 | open (defer) |
| W7 | #18 | Missing id in the path → 500 | the request falls through to an unhandled route error | minor | PR-9 | exception handler → 400/404 | open (defer) |
| W8 | #19 | Missing rejection reason → 500 | `MissingServletRequestParameterException` not mapped | minor | PR-9 | exception handler → 400 | open (defer) |

### Usability and accessibility findings (Section 3)

| ID | Finding (tool, impact) | Root cause | Severity | Risk | Fix | Status |
|---|---|---|---|---|---|---|
| A1 | Buttons without an accessible name (axe + Lighthouse, critical) | icon-only `IconButton`s with no `aria-label` | major | PR-11 | `aria-label` on each icon button | fixed on KS2; open on list pages |
| A2 | Insufficient colour contrast (both, serious) | primary `#5569ff` is 4.32:1; the priority chip took its text colour from unrelated theme colours | major | PR-11 | primary `#4a5cf0` (5.15:1); chip text from its own background | **fixed** (global) |
| A3 | Zoom disabled (both, critical) | `maximum-scale=1, user-scalable=0` in the viewport meta | major | PR-11 | remove both | **fixed** (global) |
| A4 | ARIA attribute not allowed on the badge (both, serious) | `aria-label` on a `span` | minor | PR-11 | label the button around it | open |
| A5 | Content outside landmarks (axe, moderate) | layout has no landmarks | minor | PR-11 | named `section` / `main` | fixed on KS2 |
| A6 | No main landmark (axe, moderate) | layout has no `<main>` | minor | PR-11 | wrap content in `<main>` | open |
| A7 | No level-1 heading (axe, moderate) | page title not an `h1` | minor | PR-11 | render the title as `h1` | open |
| B1 | Console errors (Lighthouse) | failing background calls | trivial | PR-11 | fix the failing calls | open |
| S1 | No meta description (Lighthouse SEO) | not set | trivial | — | add one | open |
| S2 | Blocked from indexing (Lighthouse SEO) | private app | — | — | none: accepted as intended | accepted |
| U1 | No confirmation after Reject (usability test) | no snackbar on cancel | minor | PR-11 | show "Request rejected" | open |
| U2 | Asset marked required but not enforced | asterisk without validation | minor | PR-11 | remove the asterisk or enforce it | open |
| U3 | Spaces-only title passes the form | same as D2 | minor | PR-3 | as D2 | open |

### Security findings (Section 4)

| ID | Finding | Root cause | Severity | Risk | Fix | Status |
|---|---|---|---|---|---|---|
| SEC-1 | The JWT signing key in use is the public sample from `.env.example` | the example ships a real key, and setup and CI copy it unchanged | major | PR-13 | placeholder in the example; generate per install; refuse the known key | open |
| SEC-2 | Session tokens readable by any script; CSP allows inline scripts and wildcards | tokens in `localStorage`; CSP copied from the SaaS version | major | PR-13 | nonce-based CSP; refresh token in an HttpOnly cookie | open |
| SEC-3 | Known-vulnerable components (Tomcat 10.1.55, Spring 6.2.19, httpclient5 5.5.2, axios 0.21.4, …) | dependencies not updated; no audit upstream | major (DEP-1, DEP-7), minor (rest) | PR-10 | upgrade (§4.5); keep the `dependency-audit` job | open |
| SEC-4 | API answers every origin (`ACAO: *`) | `ENABLE_CORS` defaults to `false` in compose | minor | PR-13 | `ENABLE_CORS=true` | open |
| SEC-5 | Frontend source maps are public | the CRA build emits `.map` and nginx serves them | minor | PR-13 | `GENERATE_SOURCEMAP=false` | open |
| SEC-6 | Server version disclosed; no HSTS | `server_tokens` not set; HTTP only locally | minor | PR-13 | `server_tokens off`; HSTS behind TLS | open |

Controls **verified** (no finding): server-side role checks (C1), own-requests-only access (C2),
authentication on every route (C3), logout revokes both tokens (C5), rate limiting with spoof-resistant client
IP (C7). All 8 access decisions were correct.

### Performance and recovery (Section 5)

| ID | Observation | Severity | Risk | Status |
|---|---|---|---|---|
| — | **No performance finding.** All runs within limits, with no failures and no 429s | — | PR-12 (Low, confirmed) | — |
| OBS-1 | p95 at 1 user is higher than at 5 users, caused by JVM warm-up outliers in a small sample. Not a defect | — | — | explained in §5.4 |
| REC-1 | Approve is atomic under a mid-way database failure; a retry creates exactly one work order | — (control verified) | PR-8 | verified |

## 6.4 Residual risk

| Risk | Before testing | After testing | Why |
|---|---|---|---|
| PR-1 Rejected request approved | High (20) | **Low** | D1 fixed and guarded by UT-APP-12, API-ST-07 and the `IGNORE_APPROVAL_STATE` operator. D4/D5 (same root cause, minor) remain |
| PR-2 Unauthorised decision | Medium (10) | **Low** | BR-1 enforced on the server (AC-02, AC-03); MC/DC; custom mutant killed; PR #24 shows the gate blocks a regression |
| PR-3 Blank title | High (15) | **High (open)** | D2 deferred |
| PR-4 PATCH wipes fields | High (15) | **Medium** | D3 open, but the UI always sends the full form, so only direct API clients are affected |
| PR-5 Duplicate work orders | Medium (8) | **Medium (open)** | D6 race open; needs two reviewers acting within milliseconds |
| PR-6 30-WO boundary | Medium (8) | **Low** | 29/30/31 boundaries pass |
| PR-7 Requester reads others' requests | Medium (8) | **Low** | AC-04, AC-05, API-AUTH-02/03 pass |
| PR-8 Partial state after a failed approval | Medium (8) | **Low** | REC-1 passes |
| PR-9 500 instead of 4xx | Medium (10) | **Medium (open)** | W1, W4, W6–W8 deferred |
| PR-10 Vulnerable packages | High (20) | **High (open)** | SEC-3; upgrades not in this release |
| PR-11 Accessibility barriers | Medium (12) | **Medium** | worst screen fixed (89 → 100); list pages still have A1, A4, A6, A7 |
| PR-12 Slow under load | Low (3) | **Low** | p95 ≤ 89.4 ms |
| PR-13 Session forged or stolen | High (15) | **High (open)** | SEC-1 and SEC-2 are configuration and design issues outside the module's code |

## 6.5 Estimation: actual against estimate

Actual hours are approximate. They come from the session log and the commit times, and include the team's
own screenshot, drawing and review time (rounded to 0.5 h).

| Area | Estimate E (h) | Actual (h) | Variance | Main reason |
|---|---|---|---|---|
| (1) SonarQube, unit, mutation, CI | 9.3 | 7.0 | −25 % | a full Sonar scan took 33 min; CI needed 4 fixes (Sonar start-up, password policy, gate level, Maven 429) |
| (2) OpenAPI, generator, API tests | 5.2 | 3.0 | −42 % | the generator reused the spec directly; rate limits and resets cost time |
| (3) Use cases, usability, security, performance | 7.3 | 8.0 | +10 % | Docker Desktop hung once; ZAP and the rate limit interacted; Dependency-Check needed the NVD feeds |
| Shared management (plan, risks, defects, reports, PDF) | 4.3 | 5.0 | +16 % | evidence collection and the final report |
| **Total** | **26.2** | **23.0** | **−12 %** | AI assistance shortened drafting; environment problems added time |

## 6.6 Metrics (GQM, final)

| Goal | Question | Metric | Value |
|---|---|---|---|
| Find defects early | How defect-dense is the in-scope code? | defects ÷ in-scope KLOC | 14 / 2.508 = **5.6 per KLOC** |
| | How effective are the tests? | mutation score | **100 %** (from 61 % before the 2.8 analysis) |
| Cover the basis | Are all requirements tested? | requirements with ≥ 1 executed test | **12/12 = 100 %** (+ 4 non-functional rows) |
| | Is the API covered? | API coverage (paths, operations, parameters) | **100 %**; status codes 18/22 |
| Control quality | Is the defect backlog under control? | open majors | 2 (D3, D6), both triaged and deferred with a reason |
| | Did a fix regress? | reopen rate | **0 %** (D1 stayed fixed in every later run) |

## 6.7 Lessons learned

1. **Coverage is not strength.** Coverage was 100 % while the mutation score was 61 %. Only the survivor
   analysis showed the weak assertions.
2. **Write the state model down.** D1, D4 and D5 share one root cause, a state split over two fields. A
   written lifecycle and state-transition tests found all three in minutes.
3. **Environment limits shape test design.** The anonymous rate limit (20/min) affected the UI login, the 401
   check, the ZAP run and k6. Each was solved deliberately: session injection, waiting out the limit, blocking
   SockJS under ZAP, and one account per simulated user.
4. **Prove that a test can fail.** The fix PR failed before the fix, PR #24 is blocked, and the recovery test
   fails without `@Transactional`.

## 6.8 Release or hold decision

**Decision: RELEASE the module (go), with two mandatory deployment conditions.**

Evidence for release:
- **All three release criteria are met:** EX-1 100 % with 0 untriaged failures; EX-2 100 % / 100 %; EX-4 p95
  47.2 / 38.1 ms with 0 % failures. EX-3 (100 %) and EX-5 (8/8) are also met.
- The only high-risk business-rule defect, **D1**, is fixed, guarded by tests at three levels, and verified.
- Access control held in every check, and approval is atomic under failure (REC-1).
- The pipeline blocks regressions on every pull request: tests, SonarQube and system tests are all required.

Conditions before any real deployment (these are configuration, not module code):
1. **SEC-1:** replace the sample JWT key with a newly generated one.
2. **SEC-3 / DEP-1:** upgrade Spring Boot so that Tomcat ≥ 10.1.58 and Spring Framework ≥ 6.2.20.

Accepted residual risk, recorded for the next release: D3, D6 (major, deferred with reasons), D2, D4, D5, the
W-series status codes, the remaining accessibility issues on the list pages, and SEC-2, SEC-4 to SEC-6.
