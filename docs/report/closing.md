# Release decision

**Decision: RELEASE the "Maintenance Requests → Work Orders" module (go), with two mandatory deployment conditions.**

This page closes the report. It restates the decision of §6.8 with the evidence it rests on: the three release
criteria chosen in the test plan (§2.2.6), each shown as actual against target.

| Release criterion | Target | Actual | Met? |
|---|---|---|---|
| **EX-1** Every BR-2 state-transition case executed; every failure a logged, triaged defect | 100 % executed; 0 untriaged failures | 9 of 9 cases executed (100 %). D1 (ST-07) fixed and passing; ST-08 (D4, #9) and ST-09 (D5, #10) are triaged defects; 0 untriaged failures | **Yes** |
| **EX-2** Statement and branch coverage of the in-scope `RequestService` methods | 100 % statement, 100 % branch | 100 % statement and 100 % branch for all 8 in-scope methods, enforced in CI | **Yes** |
| **EX-4** W1 submit under 5 concurrent users | p95 ≤ 500 ms; unexpected failures < 1 % | p95 47.2 ms and 38.1 ms in the two runs; 0 % failures (team re-run 38.5 / 37.0 ms; CI 24.9 / 25.0 ms) | **Yes** |

**Reading the table.** All three release criteria are met with clear margins. Every state transition of the
business rules was exercised, and the one high-risk defect it exposed (D1) is fixed and guarded by tests at
three levels. Every in-scope line and branch is covered, and a 100 % mutation score (EX-3) shows those tests
would notice a change. Submission under load is more than ten times faster than its limit, with no failures.
The two other exit criteria are also met: EX-3 mutation score 100 % (target ≥ 80 %) and EX-5 access decisions 8/8.

**Conditions before any real deployment.** These are configuration of the deployment, not code of the module:
1. **SEC-1:** replace the sample JWT signing key from `.env.example` with a newly generated key.
2. **SEC-3 / DEP-1:** upgrade Spring Boot so that Tomcat ≥ 10.1.58 and Spring Framework ≥ 6.2.20.

**Residual risk accepted for the next release:** D3 and D6 (major, deferred with recorded reasons), D2, D4, D5,
the W-series status codes, the remaining accessibility issues on the list pages, and SEC-2, SEC-4 to SEC-6.
Each is a GitHub issue or a recorded finding, linked to the risk register (§6.4).

*Recommended by the test team: Jaweria Abdul Hameed (24I-3025), Mohsin Khan (24I-3135), Muhammad Aun (24P-3099).
29 November 2026.*
