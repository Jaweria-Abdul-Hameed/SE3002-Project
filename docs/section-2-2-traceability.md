# Section 2.2 — Traceability matrix

Owner: Mohsin Khan. Test IDs are filled in as each suite is written, and the coverage line is updated with them.

ID prefixes:
- `UT` = unit test (JUnit);
- `API` = API test;
- `UC` = Playwright use case;
- `AC` / `SC` = Section 4 access-matrix check / security-control check (`security-access.spec.mjs`);
- `PERF-<users>-<run>` = k6 run; `REC` = failure-and-recovery test.

| Req | Rule | Risk | Unit | API | E2E / other | Status |
|---|---|---|---|---|---|---|
| FR-01 submit stored pending | — | PR-12 | UT-CRE-01, UT-CRE-05 | createRequest EP/BVA (24), ST-01 | UC1-M, UC1-A1, AC-01 | pass |
| FR-02 title required | — | PR-3 | — | createRequest/editRequest title.01–11 | UC1-E1, UC1-E2 (D2) | fail: D2, W1, W3 (known) |
| FR-03 no create permission → 403 | — | PR-2 | UT-CRE-02 | API-AUTH-01 | UC6-E1 | pass |
| FR-04 requester sees own requests only | — | PR-7 | UT-GET-01, UT-GET-02 | API-AUTH-02 | UC4-E1, UC4-E2, AC-04 | pass |
| FR-05 edit pending; keep unsent fields | BR-2 | PR-4 | UT-PAT-01..04 | ST-03, ST-06, API-AUTH-03, PATCH-01 | UC1-A2, UC5-M..E2, AC-05 | fail: D3 (known) |
| FR-06 approve creates OPEN work order | BR-2 | PR-1 | UT-APP-01, UT-WO-01..03 | ST-01, approveRequest EP/BVA (17) | UC2-M, UC2-A1, UC2-A2, UC6-M | pass |
| FR-07 only SETTINGS or Limited Admin decide | BR-1 | PR-2 | UT-BR1-01..08, UT-CAN-P2, P3 | API-BR1-01..03 (a/b) | UC2-A1, UC2-E1, UC3-A1, UC6-M, AC-02, AC-03, AC-06, AC-07 | pass |
| FR-08 reject needs a reason | BR-4 | PR-9 | UT-CAN-P1, P6, P7 | rejectRequest reason.01–07 | UC3-M, UC3-E1, UC3-E2, UC6-A1 | pass; W8 (missing reason → 500) |
| FR-09 approved request is final | BR-2 | PR-5 | UT-APP-02, UT-CAN-P5, UT-PAT-02 | ST-04, ST-05, ST-06, REP-01 | UC5-E2, UC6-E2 | fail: D6 race (known) |
| FR-10 30-work-order limit; request stays pending | BR-3 | PR-6, PR-8 | UT-BR3-01..04, UT-APP-04 | API-BR3-01..03 | UC2-E2; REC-1 (failure and recovery, Section 5) | pass |
| FR-11 unknown request → 404 | — | — | UT-APP-03, UT-CAN-P4, UT-PAT-04, UT-GET-03 | path id cases (404 observed) | — | pass |
| FR-12 rejected request cannot be approved | BR-2 | PR-1 | UT-APP-12 | ST-07 | — (UI hides the buttons; API only) | pass (D1 fixed in PR #23) |
| NFR-S1 signed-out access denied | — | PR-2 | — | — | AC-08 | pass |
| NFR-S2 session ends on logout; token storage; security headers | — | PR-13 | — | — | SC-1, SC-2, SC-3; ZAP passive scan | pass (SC-2); weaknesses SEC-1, SEC-2, SEC-4..6 recorded |
| NFR-S3 no known-vulnerable components | — | PR-10 | — | — | Dependency-Check (CI job `dependency-audit`) | fail: SEC-3 (69 of 263 dependencies) |
| NFR-P1 W1 submit under 1 and 5 users within limits (EX-4) | — | PR-12 | — | — | PERF-1-1, PERF-1-2, PERF-5-1, PERF-5-2 (k6) | pass (p95 ≤ 89.4 ms, 0 % failed) |

**Requirements coverage:** 12 / 12 requirements have at least one executed test (100 %) after step 2.5;
10 / 12 are also covered by a browser use case after step 2.6. FR-11 and FR-12 cannot be reached from the UI.
8 / 12 passed at every level on the baseline; **9 / 12 after the D1 fix** (FR-12 now passes). 3 have a known
failing case, each a filed, triaged defect: FR-02 (D2), FR-05 (D3) and FR-09 (D6).

**Security rows (Section 4):** NFR-S1 to NFR-S3 come from the brief's security section, not from FR-01..FR-12.
All 8 access decisions (AC-01..AC-08) match the access matrix (EX-5 met). NFR-S3 fails on known-vulnerable
components (SEC-3). NFR-P1 (Section 5) passes in all four k6 runs.
