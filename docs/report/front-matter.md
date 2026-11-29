# Software Quality Engineering: Final Project Report

<p style="text-align:center;font-size:14pt;margin-top:4mm">SE3002 · Fall 2026 · Section {{SECTION}}</p>
<p style="text-align:center;font-size:13pt">Atlas CMMS: <b>Maintenance Requests → Work Orders</b></p>

| Member | Roll number | GitHub | Area owned |
|---|---|---|---|
| Jaweria Abdul Hameed | 24I-3025 | `Jaweria-Abdul-Hameed` | (1) Static analysis, white-box unit testing, mutation, CI; test plan |
| Mohsin Khan | 24I-3135 | `mohsinkhandevs` | (2) OpenAPI specification, data generator, API testing; defects and RCA; traceability; weekly report |
| Muhammad Aun | 24P-3099 | `m-aun-005` | (3) Use cases, usability and accessibility, security, performance and recovery; risk register |

| | |
|---|---|
| Public repository | https://github.com/Jaweria-Abdul-Hameed/SE3002-Project |
| Upstream reference | https://github.com/Grashjs/cmms (Atlas CMMS) |
| Baseline commit | `a3c7ce38adedeb90ac13c280e8ccad6622ff2a42` (2026-11-21), tag `baseline-a3c7ce3` |
| Final build | `main`, CI run [46193986388](https://github.com/Jaweria-Abdul-Hameed/SE3002-Project/actions/runs/46193986388) (all jobs green, image deployed) |
| Release decision | **RELEASE** with two deployment conditions (§6.8) |
| Date | 29 November 2026 |

## Area ownership

Every member wrote and automated two use cases, and every member can be asked about any part.

| Area (brief) | Owner | Sections in this report |
|---|---|---|
| (1) SonarQube, white-box (statement, branch, MCC, MC/DC), mutation, CI | Jaweria Abdul Hameed | 2.1, 2.3, 2.8 |
| (2) API testing and data generation | Mohsin Khan | 2.4, 2.5 |
| (3) Use cases, usability, accessibility, security, performance | Muhammad Aun | 2.6, 3, 4, 5 |
| Test management: test plan and estimation | Jaweria Abdul Hameed | 2.2 (plan), 6 |
| Test management: risk register | Muhammad Aun | 2.2 (risks) |
| Test management: traceability, defects and RCA, weekly report | Mohsin Khan | 2.2 (traceability), 2.7, 2.9 |
| Use cases (2 each) | UC-1, UC-2 Jaweria; UC-3, UC-4 Mohsin; UC-5, UC-6 Aun | 2.6 |

## Where each requirement of the brief is answered

| Brief requirement | Where |
|---|---|
| System, two workflows, requirements, business rules, roles, scope, setup and reset | Section 1 |
| SonarQube metrics; hand-calculated cyclomatic complexity compared with the tool | 2.1 |
| Test plan, entry and exit criteria, estimation; risk register; traceability | 2.2 |
| White-box tests: statement, branch, MCC, MC/DC (100 % coverage) | 2.3 |
| OpenAPI specification and own data generator; effect of changing constraints | 2.4 |
| API tests: EP, BVA, decision table, state transition; API coverage | 2.5 |
| Six use cases with Playwright tests | 2.6 |
| Defects as GitHub Issues; 5 Whys and fishbone for two majors; Pareto | 2.7 |
| Mutation testing with custom operators; CI gate; documented fix PR; blocked PR | 2.8 |
| Weekly progress report with GQM metrics | 2.9 |
| Usability and accessibility (axe, Lighthouse, before and after) | 3 |
| Defensive security (access matrix, ZAP passive, dependency audit) | 4 |
| Performance (k6, 1 and 5 users, twice) and failure and recovery | 5 |
| Completion report, findings with root cause, severity, risk and fix; residual risk; release decision; actual vs target for three release criteria | 6, and the closing page "Release decision" (the report ends with it) |
| AI-use record | Appendix A |
| Repository contents, tool versions, evidence links | Appendix B |
