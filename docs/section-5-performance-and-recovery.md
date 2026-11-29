# Section 5 — Performance and recovery

Owner: Muhammad Aun (Area 3).

| Part | Tool | Script | Evidence |
|---|---|---|---|
| Workloads | Grafana k6 OSS v2.4.0 | `tests/team/perf/submit-request.k6.js` (one script for both workloads); runner `tests/team/perf/run-perf.mjs`; accounts `tests/team/perf/seed-perf-users.mjs` | `docs/evidence/perf/` |
| Failure and recovery | JUnit 5 + Spring Boot test + Testcontainers (PostgreSQL 16) + Mockito test double | `tests/team/unit/src/test/java/com/grash/integration/ApproveFailureRecoveryIT.java` | `docs/evidence/recovery/` |

Both also run in CI:
- the recovery test is a step in job `tests`;
- the k6 runs are job `performance` (artifact `performance-results`).

## 5.1 Operation under test

**W1 "submit a maintenance request": `POST /api/requests`.**
- It is the most frequent action in the module: every requester uses it, and every request starts there.
- It is a real write path. It validates the input, inserts the request, then creates a notification for each
  admin and Limited Admin (`RequestService.create` → `onRequestCreation`).

W2 "approve" could not be measured for 60 seconds. The free tier allows only 30 incomplete work orders (BR-3),
so approval stops after 30 calls.

## 5.2 Limits, set before testing

| Workload | p95 response time | Unexpected failures | When it was set |
|---|---|---|---|
| 1 simulated user | **≤ 300 ms** | **< 1 %** | In the k6 script, before the first measured run |
| 5 simulated users | **≤ 500 ms** | **< 1 %** | In the test plan on 27 Nov as exit criterion **EX-4** (`docs/section-2-2-test-plan.md`), before any test |

**Why these limits suit this operation**
- **The user waits for it.** After pressing **Add**, the requester waits for "Work Order successfully
  requested". Up to about 0.1 s feels instant, and up to about 1 s keeps the user's flow (the usual web
  response-time guidance).
  - At 1 user, a 300 ms p95 means almost every submission feels immediate, with headroom for a laptop
    running the whole stack in Docker.
  - At 5 users, requests can queue at the API and the database, so 500 ms is allowed. That is still well
    under the 1 s that would interrupt the user.
- **A failure is a lost report.** A failed submission is a maintenance problem nobody hears about, so the
  failure limit is strict. Below 1 % means **zero** failures in a 1-user run (about 70 requests) and at most
  3 in a 5-user run (about 340 requests).
- **What counts as "unexpected".** Any response other than HTTP 200, or a 200 that does not come back as a
  pending request (k6 checks `cancelled == false` and no work order).
  - A **429 counts as a failure.** Each simulated user has its own requester account and sends about
    60 requests a minute, below the API's limit of 100 per user per minute. A 429 would therefore mean the
    rate limiter misbehaved, not that the test was too aggressive.
- **These are user-facing limits, not tuned to pass.** The feasibility spike on 26 Nov had shown about
  90 ms. The limits come from the user-facing need, not from that number.

## 5.3 Workload design and environment

**Shape, the same for every run**
1. Ramp up for 10 s to the target number of users.
2. Hold the target for **70 s**. Only requests in this phase are tagged `phase:steady` and measured.
3. Each simulated user signs in once (in k6 `setup`, not measured), then repeats: submit a request, wait 1 s.
   This models a person filling in the form again.

**Same build, machine and starting data**
- Before **every** run, `run-perf.mjs` resets the system (`tests/team/env/reset.mjs`: empty database, the
  seeded company and 4 users) and adds the 5 k6 requesters.
- All 4 runs used one build and one machine, recorded in `docs/evidence/perf/environment.json`:

| | |
|---|---|
| Build | git commit `617f2283` (HEAD at run time); API image `sha256:7d0eb00e…`, frontend image `sha256:9427ab34…`; `postgres:16-alpine` |
| Machine | Windows 11 Home (10.0.26300), Intel Core 9 270H, 20 logical cores, 15.6 GiB RAM |
| Docker | Docker Desktop, engine 29.9.3, 7.6 GiB and 20 CPUs available to containers; the whole stack (nginx, frontend, API, Postgres, MinIO) on the same machine as k6 |
| Tools | k6 v2.4.0 (windows/amd64), Node v26.13.1 |
| Date | 2026-11-28, 23:10–23:17 PKT; nothing else under load (the Maven build had finished) |

**Raw output per run** (in `docs/evidence/perf/vus<N>-run<R>/`)
- `stdout.txt`: k6's console summary and thresholds;
- `raw.json.gz`: every data point, from `k6 --out json`;
- `k6-summary.json`;
- `summary-steady.json`: the measured phase only.

## 5.4 Results (measured phase: 70 s at the target number of users)

| Workload | Run | Requests | Requests/s | p95 (ms) | Median (ms) | Unexpected failures | p95 limit | Within limits |
|---|---|---|---|---|---|---|---|---|
| 1 user | 1 | 68 | 0.97 | 89.4 | 30.4 | 0.00 % | ≤ 300 | **yes** |
| 1 user | 2 | 68 | 0.97 | 54.0 | 30.5 | 0.00 % | ≤ 300 | **yes** |
| 5 users | 1 | 340 | 4.86 | 47.2 | 25.9 | 0.00 % | ≤ 500 | **yes** |
| 5 users | 2 | 344 | 4.91 | 38.1 | 23.9 | 0.00 % | ≤ 500 | **yes** |

(p95 and requests/s come from k6, in `results.md` and `results.json`. The medians come from `raw.json.gz`.)

**Interpretation against the limits**
- **Every run meets its limits by a wide margin.**
  - p95 is at most 30 % of the 1-user limit and at most 10 % of the 5-user limit.
  - There were no failures and no 429s in 820 measured requests.
  - EX-4 is met in both 5-user runs.
- **Throughput scales with the number of users.** 5 users completed 5.0× the requests of 1 user (4.86–4.91
  vs 0.97 requests/s). Each user's loop is about 1 s of think time plus about 25 ms of response, so the
  server never became the bottleneck at this load.
- **Why p95 at 1 user is higher than at 5 users.** A 1-user run has only 68 measured requests, so its p95 is
  set by the 4th-slowest request.
  - The slowest requests were the first ones after the reset. In run 1, 3 of the 5 slowest were requests
    #0, #1 and #18 (108–127 ms), while the JVM was still warming up.
  - Without the first quarter, run 1's p95 is 44 ms.
  - The medians show the real cost: about 30 ms at 1 user and 24–26 ms at 5 users. The 5-user runs are not
    slower; they warm up faster because they send more requests.
- **Run-to-run variation.** At 5 users the two runs differ by 9 ms in p95 (47.2 vs 38.1). Run 1 had one short
  burst of 4 consecutive slow requests (125–161 ms, requests #150–153), most likely a garbage-collection
  pause or a background job. Run 2 had none.
- **Limits of this measurement.**
  - k6 and the system share one laptop, so these are best-case numbers with no network latency.
  - 5 users is a small load. The results say nothing about 50 or 500 users.
  - The free-tier caps (5 paid users, 30 work orders) would stop a much larger realistic test first.
- **Repeated on the CI runner** (job `performance`, run
  [46175317182](https://github.com/Jaweria-Abdul-Hameed/SE3002-Project/actions/runs/46175317182): Linux, Intel Xeon,
  4 cores). All four runs were again within the limits: p95 37.8 and 37.7 ms at 1 user, 24.9 and 25.0 ms at
  5 users, 0 % failures, 0.99 and 4.93 requests/s. The same pattern (1 user slower at p95 than 5) appears on
  different hardware, which supports the warm-up explanation. The reported figures above remain the team
  machine's; the CI ones are in the artifact `performance-results`.
- **Re-run by the team on 29 Nov** (same script and machine, `docs/evidence/perf/own-run/`): all four runs again
  within the limits. p95 was 41.9 and 44.0 ms at 1 user and 38.5 and 37.0 ms at 5 users, with 0 % failures and
  0.97 and 4.91–4.93 requests/s. The screenshots are in `docs/evidence/perf/screenshots/`.
- **Risk PR-12** ("submitting is slow or fails under concurrent use") stays **Low**. It is now confirmed by
  measurement, not only by the spike.

## 5.5 Controlled failure and recovery: approve (W2)

**What fails and where.** Approving a request makes two writes (`RequestService.createWorkOrderFromRequest`):
1. insert the work order;
2. link the request to it.

The test double is a Mockito spy on the real `RequestRepository` (`@MockitoSpyBean`) with an on/off switch.
While "the database is down", it throws `DataAccessResourceFailureException` on the second write. That is the
moment a dropped database connection would hurt most: after the work order exists, before the approval is
complete. Every other repository call goes to the real repository and a real PostgreSQL (Testcontainers). The
test class is **not** `@Transactional`, so each service call really commits or rolls back.

**Steps and assertions (REC-1)**

| Step | Action | Assertion |
|---|---|---|
| 0 | Create a pending request | 0 work orders for it |
| 1 | Switch the dependency off; approve | The approval fails with the simulated outage; the failure was injected exactly once |
| 2 | Read the persisted state | **0 work orders** for the request (no orphan); the request is not linked to any work order; it is still pending (not cancelled) |
| 3 | Restore the dependency; retry the approval | It succeeds |
| 4 | Read the final state | **Exactly 1** work order, OPEN; the request points to that work order |
| 5 | Retry once more (a second click) | Refused ("already approved"); still **exactly 1** work order: no duplicate |

**Results**
- **Pass:** 1 test, 0 failures, 83 s including container start-up. It also passes in CI (job `tests`, step
  "Section 5: failure-and-recovery test of approve", run 46175317182).
  Evidence: `docs/evidence/recovery/ApproveFailureRecoveryIT-pass.txt` and `TEST-ApproveFailureRecoveryIT-pass.xml`.
- **The test can fail.** To prove it detects partial writes, we temporarily removed `@Transactional` from
  `RequestService.approve` and ran the test again. It **failed at step 2**:
  `no orphan work order is left behind (PR-8) ==> expected: <0> but was: <1>`.
  Evidence: `docs/evidence/recovery/ApproveFailureRecoveryIT-without-transaction-FAILS.txt`. The
  annotation was then restored. The committed code was never changed.
- **What this shows.** The approval is atomic. A database failure half-way through rolls back the work-order
  insert, leaves the request decidable, and a retry produces exactly one work order. **Risk PR-8**
  ("a failed approval leaves partial state") is controlled. The protection is a single annotation, and this
  test now guards it.

**Out of scope, noted.** E-mail is sent asynchronously (`@Async` in `EmailService2` and `SendgridService`), so a
mail-server outage cannot roll back an approval and was not a meaningful failure point. A concurrent double
approval is a different failure (defect D6, issue #11: no unique constraint on `work_order.parent_request_id`).

## 5.6 How to re-run (Aun, for the report and the viva)

From the repo root, with the app running:

```bash
node tests/team/perf/run-perf.mjs          # 4 runs, about 12 min; writes docs/evidence/perf/ (results.md has the table)
k6 run -e VUS=5 tests/team/perf/submit-request.k6.js     # one run by hand (after reset + seed-perf-users)
```

The recovery test needs Maven and Docker. Without a local Maven, use the Maven image:

```bash
docker run --rm -v se3002-m2:/root/.m2 -v "%cd%:/work" -w /work -v /var/run/docker.sock:/var/run/docker.sock \
  -e TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal maven:3.9-eclipse-temurin-17 \
  mvn -B -f api/pom.xml -Pteam -Dtest=ApproveFailureRecoveryIT -Dsurefire.failIfNoSpecifiedTests=false test
```

(Install the PIT plugin first if the `se3002-m2` volume is new: `mvn -f tests/team/pit-mutators/pom.xml -DskipTests install`.)
