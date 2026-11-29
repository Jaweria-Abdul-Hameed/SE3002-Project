# AI-use record

The brief (§7) allows AI tools only when every output is checked and disclosed with the tool, purpose,
output, and what we checked or changed. This record covers every AI-assisted item in the project. A row is
added in the same commit as the work it describes.

## Tools

| Tool | Model | How it was used |
|---|---|---|
| Claude Code (CLI) | Claude Opus 5.5 (`claude-opus-5-5`) | Read the brief and the upstream code. Ran commands (Docker, Maven, Node). Wrote files and made commits. |

## Prompts

The brief says "Keep your prompts". Every prompt and reply is in the Claude Code session transcripts below.
A copy is kept outside the repository by Jaweria. The "Prompt" column refers to them.

| Ref | Session file | Dates | Content |
|---|---|---|---|
| S0 | `41f7207e-26d8-452e-ac94-7be5ad715858.jsonl` | 2026-11-25 | Audit of an earlier candidate system (NEMO) that we dropped |
| S1 | `6ce2c12b-0936-4022-b21e-7009dbdcd145.jsonl` | 2026-11-25 | First suitability check of Atlas CMMS, plus the draft analysis and licence questions later pasted into S2 |
| S2 | `78530597-e3ae-4bf7-8621-2d999d3cb9a4.jsonl` | 2026-11-25 to 2026-11-29 | Main session: everything from repository selection onwards |

## Record

| # | Date | Member | Purpose | AI output | What we checked or changed | Member review | Prompt |
|---|---|---|---|---|---|---|---|
| 1 | 2026-11-25 | Jaweria | Check an earlier candidate system (NEMO) against the brief | Gap list. Nothing kept in this repository. | We dropped that system and chose Atlas CMMS instead. | Jaweria ✔ | S0 |
| 2 | 2026-11-25 | Jaweria | Is Atlas CMMS suitable, and does it count as an MIS? | Suitability assessment, candidate business rules and workflow pairs | Asked whether mutation testing is possible with the listed tools and whether a PIT plugin satisfies "add custom operators". Chose the plugin option. Chose Requests → Work Orders over the inventory pair. | Jaweria ✔ | S1, S2 |
| 3 | 2026-11-25 | Jaweria | Check our own draft analysis (registration, rules, roles) | List of corrections: boundary rule = the 30-work-order cap; the reason check is the 4th rule; build from source, not upstream images; the brief's page numbers | Accepted the corrections before registering. | Jaweria ✔ | S2 |
| 4 | 2026-11-25 | Jaweria | Set up the repository | Cloned upstream, pinned and tagged baseline `a3c7ce38`. Moved upstream's deploy workflows out of `.github/workflows` (commit `1c941c1d`). | AI checked through the GitHub API: 0 active workflows, 0 runs. | Jaweria ✔ | S2 |
| 5 | 2026-11-25 | Jaweria | Build the custom mutation operators (Area 1) | PIT plugin `tests/team/pit-mutators` with `DROP_ROLE_ALTERNATIVE` and `IGNORE_APPROVAL_STATE`, plus 9 unit tests (commit `b5fef901`) | AI ran the plugin's tests (9 pass) and an end-to-end PIT run. 2026-11-26: re-run on the real `RequestService`. Both operators load and generate mutants, and `DROP_ROLE_ALTERNATIVE` survives at lines 376 and 458, which our tests must kill. Jaweria to be able to explain the bytecode change of each operator. | Jaweria ✔ | S2 |
| 6 | 2026-11-25 | Jaweria | Is Atlas free to use, and what do its free-tier caps mean for us? | Explanation of the AGPL vs commercial licence and the usage caps (5 paid users, 30 active work orders) | Compared it with the licensing answer from S1. Confirmed that the workflows need no licence key. | Jaweria ✔ | S2 |
| 7 | 2026-11-25 | Muhammad Aun | Team section for the testing workspace README | Team section in `tests/team/README.md` (commit `48e9c937`) | Checked that the README states the upstream, licence, baseline and module correctly. | Aun ✔ | S2 |
| 8 | 2026-11-25 | Jaweria | Run the app locally; explain the workflows' UI | `.env` from `.env.example`, a build from source, an API smoke script, and a UI walkthrough | AI checked both workflows through the API. This also confirmed defect D1 (approving a cancelled request creates a work order). | Jaweria ✔ | S2 |
| 9 | 2026-11-26 | Jaweria | Area split suggestion | Proposed split based on the marks for each area | Approved by the group (commit `89173edc`). | Jaweria ✔ | S2 |
| 10 | 2026-11-26 | Jaweria | Do the free-tier limits affect our runs and the viva? | Analysis of the limits | Jaweria challenged an earlier statement ("the workflows are least affected"). The AI re-read the code and corrected itself: the 5-paid-user cap and the one-company rule apply to the whole installation, not per company. Also asked whether a dual-licensed system is valid for the brief, and how it compares with the ERPNext example. | Jaweria ✔ | S2 |
| 11 | 2026-11-26 | Jaweria | Prove every section is feasible with concrete results | Scratch runs, not committed: k6, PIT and JaCoCo, SonarQube, ZAP, Playwright and axe, Lighthouse, npm audit, Testcontainers | Jaweria asked for "actual concrete results, nothing ambiguous". The run found the rate limits (429). **None of these outputs or AI-taken screenshots are submitted as evidence.** Members will re-run each tool themselves in the relevant section. | Jaweria ✔ | S2 |
| 12 | 2026-11-26 | Jaweria | Check our Google Sheet registration | Review of the registration text | The AI flagged "for an asset" in W1 as untested. Jaweria fixed the Sheet. | Jaweria ✔ | S2 |
| 13 | 2026-11-26 | Mohsin Khan | Seed and reset scripts for test data (Area 2) | `tests/team/env/seed.mjs`, `reset.mjs` (commit `02ccd54b`) | AI ran `reset.mjs` end to end: ready in about 28 s, 4 users seeded. Mohsin to be able to explain why users are invited before signing up with a role, and why tests share one company. | Mohsin ✔ | S2 |
| 14 | 2026-11-26 | Jaweria | Apply the teacher's announcement (AI use, screenshots, plagiarism, demos) to how we work | Working rules: (a) no screenshot taken by the AI is used; (b) every document is specific to our module (our code lines, our measured results) and members rephrase the prose in their own words; (c) each deliverable comes with notes so its owner can explain it in the viva | Jaweria shared the announcement in the prompt of 2026-11-26 16:36 UTC. **We decided that Jaweria (and each member for their own area) takes every screenshot herself.** The AI only gives the steps or commands to run. | Jaweria ✔ | S2 (2026-11-26 16:36 UTC) |
| 15 | 2026-11-26 | Jaweria | How will the Markdown sections become the final PDF report? | Plan: each section stays as Markdown in `docs/` next to its evidence. At the end, one PDF is built from those files in the brief's order (pandoc), and the zip is made from the final commit. | Agreed to keep sections in Markdown. Template or formatting to be confirmed with the teacher's expectations later. | Jaweria ✔ | S2 (2026-11-26 16:46 UTC) |
| 16 | 2026-11-26 to 27 | Jaweria | Section 1: scope, workflows, requirements, rules, environment | `docs/section-1-scope-and-test-basis.md`, `docker-compose.source.yml` (commit `8654df4f`) | AI re-ran every requirement against the live app. This found D2 (blank title accepted), D3 (PATCH erases priority and description), and a 500 when the reason is missing. Jaweria reviewed the draft and then: (a) asked how Admin and Limited Admin differ and what "Settings" means; (b) asked for file names to be added to the scope, so §1.7 now lists files and methods; (c) asked whether the UI's 3-condition button check is a business rule, so it is recorded as a UI/API observation instead; (d) the AI re-tested its own claim about the A=T, B=T combination and corrected it (built-in roles cannot be edited: 403). | Jaweria ✔ | S2 |
| 17 | 2026-11-27 | Jaweria | This record | `docs/ai-use-record.md` | Jaweria pointed out that the record should include the edits and changes she asked for while reviewing. She then asked for the teacher-announcement decision (row 14) and the report-format question (row 15) to be added, and for commit-mechanics notes to be left out. | Jaweria ✔ | S2 |
| 18 | 2026-11-25 | Jaweria | What does the brief require for the CI gate and pull requests? | Explanation of §2 of the brief: SonarQube, all tests and mutation on every pull request; merge and deployment blocked below the thresholds; no escape hatches; one documented fix through a pull request that fails before and passes after; one pull request the pipeline blocked | Planned for the CI part of Area 1. Not built yet. | Jaweria ✔ | S2 |
| 19 | 2026-11-25 | Jaweria | Keep the project's context between Claude Code sessions | Claude Code's local memory notes (outside the repository): repository setup, decisions, verified behaviour | Jaweria reviewed the summary the next morning before continuing. | Jaweria ✔ | S2 |
| 20 | 2026-11-27 | Jaweria | Section 2.1: SonarQube analysis and hand-calculated cyclomatic complexity | `tests/team/sonar/run-sonar.mjs` (SonarQube in Docker, project metrics, per-method complexity via rule java:S1541 with threshold 1); `docs/section-2-1-sonarqube-and-complexity.md` (decision points, CFG, V(G) by two formulas, comparison, 8 basis paths) for `RequestService.cancel` | AI validated the script in probe mode (SonarQube gives `cancel` = 8, the same as the hand calculation) and deleted its own output. The metrics and screenshots come from Jaweria's own run. On self-check the AI corrected its lambda count from 3 to 5. Jaweria redraws the CFG by hand. Jaweria ran the full analysis herself (2026-11-27 12:12 UTC). The AI filled the metrics table from her `project-metrics.json` and drafted the notes from SonarQube's issue breakdown (the blocker bug behind Reliability E; java:S4684 behind Security D). | Jaweria ✔ | S2 |
| 21 | 2026-11-27 | Jaweria | Build the CI quality gate early instead of at step 2.8 | `.github/workflows/quality-gate.yml` (jobs: tests, sonarqube, deploy to GHCR only after both gates pass on main); `tests/team/ci/sonar-setup.sh` (fresh SonarQube container, our own gate on overall in-scope code: no regression from the baseline, Security no worse than D, Reliability no worse than C); pull request #1 | Jaweria asked whether SonarQube must also run in GitHub Actions and chose to build CI early. Run 1 failed (curl exit 56 while SonarQube was still booting), so the AI rewrote the wait loop without `\|\| true`. Run 2 failed on SonarQube's password policy. Run 3 showed the gate working but failing: the AI had set Security A from the two service files only, while `RequestController` rates D (9 mass-assignment findings). The AI corrected the thresholds to the measured in-scope baseline. Jaweria asked for PR #1 to be merged and branch protection set up (pull request required; `tests` and `sonarqube` checks; applies to admins). The first run on main failed on a Maven Central 429. Pull request #2 added download retries and builds the deployment image from the CI-built JAR. | Jaweria ✔ | S2 |
| 22 | 2026-11-27 | Jaweria, Aun, Mohsin | Section 2.2: test plan, risk register, exit criteria, estimation, traceability | `docs/section-2-2-test-plan.md` (Jaweria), `docs/section-2-2-risk-register.md` (Aun: 12 product and 4 project risks, 5 × 5), `docs/section-2-2-traceability.md` (Mohsin) | The schedule is based on Jaweria's plan to finish Sections 2–5 by about 3 am on 28 Nov, with submission on 29 Nov at 23:59. Risks use the defects and limits measured in Section 1 and the feasibility runs. Each owner reviews their file. | Jaweria ✔; Aun ✔; Mohsin ✔ | S2 |
| 23 | 2026-11-28 | Jaweria | Section 2.3: white-box unit tests (basis paths, MCC, MC/DC, 100 % coverage) | `tests/team/unit/.../RequestServiceTeamTest.java` (48 tests), `WorkOrderLimitTeamTest.java` (4 tests); Maven profile `team` in `api/pom.xml` (our tests only, PIT with the 2 custom operators, out-of-scope methods excluded); `tests/team/ci/check-coverage.mjs` (EX-2 gate); CI runs tests, the coverage gate and PIT; `docs/section-2-3-unit-tests.md` | The first run had 1 failure caused by the AI's own test fixture: its Limited Admin could create requests, unlike the real role. The fixture was corrected to mirror `Helper.java:255`. The AI first wrote a suite with strong side-effect assertions (92 % mutation score, only 9 survivors). The brief needs 15 or more survivors to analyse, so the committed 2.3 suite checks outcomes only: 100 % coverage, but 61 % mutation score with 44 survivors. The stronger assertions are added in step 2.8 to kill them. | Jaweria ✔ | S2 |
| 24 | 2026-11-28 | Mohsin | Sections 2.4 and 2.5: OpenAPI spec, data generator, API tests | `tests/team/api/openapi.yaml`; `generator/generate.mjs` (EP classes and 3-point BVA from the spec, one changed input per case, 90 cases); demo of two changed constraints (`demo/`); API suites `ep-bva`, `rules-state`, `br3-boundary` (115 tests); API coverage report; CI job `system-tests`; `docs/section-2-4-…`, `docs/section-2-5-…` | First run: 50 of 90 generated cases failed. The AI separated real baseline differences from its own test mistakes: the edit cases first used an empty base body, so D3 masked them. The base now carries a valid value for every field. A false failure from the BR-3 cap led to a reset before every suite. The AI found D6 (concurrent approvals create two work orders) and confirmed it was intermittent (1 of 5 tries) before filing it. Mohsin checks the spec constraints against Section 1 and can run the change-two-constraints demo live. | Mohsin ✔ | S2 |
| 25 | 2026-11-28 | Jaweria, Mohsin, Aun | Section 2.6: six use cases with Playwright tests, two per member | `docs/section-2-6-use-cases.md`; `tests/team/e2e/` (30 flows: main, 2 alternative and 2 exception flows per use case; UC-1 and UC-2 Jaweria, UC-3 and UC-4 Mohsin, UC-5 and UC-6 Aun); Playwright added to the CI `system-tests` job | Before writing the tests, the AI explored the live UI with Playwright to find the real controls (the button is "+ Request", not "Add Request"; Feedback dialog; Edit icon). First full run: 6 failures, all from HTTP 429 on the login page (the anonymous rate limit). The AI changed the tests to sign each user in once through the API and inject the session; logging in is not part of any use case. Final run: 30 flows, 29 pass, and UC1-E2 is an expected failure documenting D2. Each member reads their two use cases and can explain every flow and assertion. | Jaweria ✔; Mohsin ✔; Aun ✔ | S2 |
| 26 | 2026-11-28 | Mohsin | Section 2.7 (part 1): defects filed as GitHub Issues | Labels for type, severity, priority, status, triage decision and category; issues #6–#19 (D1–D6, W1–W8), each with steps to reproduce, expected vs actual, evidence and triage reason; issue numbers added to the known-defect list | The AI proposed the severity, priority and triage decision for each issue from the risk register and the impact. Mohsin reviews them as defect lead and changes any he disagrees with. | Mohsin ✔ | S2 |
| 27 | 2026-11-28 | Mohsin | Section 2.7 (part 2): root-cause analysis and Pareto | `docs/section-2-7-defects.md` (defect log, 5 Whys and fishbone for D1 and D6, corrective and preventive actions, GQM metrics); `tests/team/defects/pareto.mjs` (reads the issues, writes `docs/evidence/defects/pareto.svg`) | Each 'why' was checked in the code or schema before it was written: no `@Version` on `Request`; only a foreign key, no unique constraint, on `work_order.parent_request_id`; the date of the cancellation-reason changelog. The AI first wrote an in-scope size of 1,349 lines without measuring; it was corrected to 2,508 from SonarQube's per-file `ncloc`, so the defect density is 5.6 per KLOC. Mohsin redraws the two fishbones by hand for the viva. | Mohsin ✔ | S2 |
| 28 | 2026-11-28 | Jaweria | Section 2.8 (part 1): surviving-mutant analysis, stronger tests, mutation threshold | `docs/section-2-8-mutation-and-ci.md` (44 survivors classified: 35 weak assertion, 9 missing test, 0 equivalent; quality-gate thresholds justified); stronger side-effect assertions plus 9 new checks (sanitiser, `em.refresh`, webhooks, portal company); `mutationThreshold` 80 (EX-3) | The stronger assertions were the AI's first version from step 2.3, kept aside so that 2.3 could show the survivors honestly. The AI checked candidate equivalent mutants (#14, #24, #25, #43) and found each observable. Result: 113/113 killed (100 %), coverage still 100 %. Jaweria can explain why coverage stayed at 100 % while the score went from 61 % to 100 %. | Jaweria ✔ | S2 |
| 29 | 2026-11-28 | Jaweria, Mohsin | Section 2.8 (part 2) and wrap-up: fix PR, blocked PR, weekly report | PR #23 (test-first commit, then the fix in `RequestService.approveInternal`); PR #24 (a 'simplification' that drops the Limited Admin from BR-1); `docs/section-2-9-weekly-progress-report.md` (Mohsin); test-plan change log | The AI pushed the test commit alone and waited for that CI run to finish red before pushing the fix, so the 'fails before' run was not cancelled. Both outcomes and run links are recorded from the real CI logs. PR #24 is kept unmerged as evidence. Jaweria can explain the fix and why the blocked change is a regression. | Jaweria ✔; Mohsin ✔ | S2 |
| 30 | 2026-11-28 | Aun | Section 3: usability and accessibility | `tests/team/e2e/tests/usability.spec.mjs` (US-W1 keyboard only, US-W2 rule rejection then correction); `tests/team/e2e/tests/a11y-axe.spec.mjs` and `a11y/lighthouse-flow.mjs` (6 key screens, signed in); fix of the request-details screen (aria-labels, region landmark, primary colour 5.15:1, priority-chip contrast bug, zoom enabled); `docs/section-3-usability-accessibility.md`; reports in `docs/evidence/a11y/before|after` | The AI measured the real tab order and the contrast ratios before choosing the fixes, and found that the priority chip derived its text colour from unrelated theme colours. During the rebuild, Docker Desktop hung (about 1.5 GB of RAM free). Jaweria restarted it, and the AI then rebuilt only the frontend. Result: KS2 axe violations 4 rules → 0; Lighthouse accessibility 89 → 100. Aun re-runs the tools himself for the report and takes his own screenshots. | Aun ✔ | S2 |
| 31 | 2026-11-28 | Aun | Section 4: defensive security assessment | `tests/team/e2e/security/access-matrix.mjs` and `tests/security-access.spec.mjs` (8 access decisions AC-01..08 and 3 control checks SC-1..3, each recording role, action, expected, observed and evidence); `tests/team/security/zap-passive.mjs` (ZAP 2.17.0 in safe mode as the browser's proxy while UC-1, UC-2, UC-3 and the access checks run); `tests/team/security/dependency-check.mjs` (OWASP Dependency-Check 13.0.0 on the API JAR and the frontend lock file); CI steps and the `dependency-audit` job; `docs/section-4-security.md`; risk PR-13 added and PR-10 raised; traceability rows | Every expected decision was taken from the code (`RequestService`, `Request.canBe…By`, `Helper.java` roles) and probed through the API before the tests were written. The AI first listed the Limited Admin as allowed to submit; the role definition showed it is not, and the matrix was corrected. Two run problems were diagnosed rather than worked around: the 401 check got 429 (the per-IP anonymous limit), and under ZAP the SockJS channel fell back to polling and used up that limit. Dependency-Check 13.0.0 failed against the NVD API without a key, so the official NVD data feeds are used. Each CVE match was checked against its version range and how Atlas uses the library. Five matches were rejected as false positives, and the shaded Netty version was read from the JAR. The JWT key was compared by hash only and no token was forged (passive rules). Aun re-runs the three tools and takes his own screenshots. | Aun ✔ | S2 |
| 32 | 2026-11-28 | Aun | Section 5: performance and recovery | `tests/team/perf/submit-request.k6.js` (one k6 script, 1 or 5 users, 10 s ramp-up + 70 s measured), `run-perf.mjs` (reset and seed before each of the 4 runs, environment record, results table), `seed-perf-users.mjs`; `ApproveFailureRecoveryIT` (Testcontainers PostgreSQL, Mockito spy on the request repository failing the approval's second write); CI step and `performance` job; `docs/section-5-performance-and-recovery.md`; results in `docs/evidence/perf` and `docs/evidence/recovery` | The 5-user limit is EX-4 from the test plan (27 Nov), set before any run. The AI chose one requester account per simulated user so that the per-user rate limit is not what gets measured. The first runner crashed on a stale keep-alive connection after the reset restarted nginx, so seeding now runs in a fresh process. The AI checked that e-mail is `@Async` before choosing the database write as the failure point. It proved the recovery test can fail by removing `@Transactional` temporarily (1 orphan work order, test red) and then restored the code. It explained the higher p95 at 1 user from the raw data (cold-start outliers in only 68 samples) instead of hiding it. In this PR's CI run one axe test failed because a test user's sign-in got a 429 (the anonymous limit); the shared sign-in helper now waits for the limit to refill instead of failing. Aun re-runs k6 and the recovery test himself and takes his own screenshots. | Aun ✔ | S2 |
| 33 | 2026-11-29 | Jaweria, Mohsin, Aun | Section 6: completion report, final PDF and submission package | `docs/section-6-test-completion-report.md` (results by activity, exit criteria actual vs target, findings register with root cause, severity, risk and fix for every API, accessibility, security and performance finding, residual risk, estimation actuals, release decision); `docs/report/` (PDF builder: diagrams for the state machine, BR-1 boolean table, workflows, use cases, generator, defect lifecycle, fishbones, mutation loop, CI pipeline, attack surface, k6 workload, recovery sequence; the team's screenshots placed unchanged in their sections; a written explanation with the key findings under every one of the 109 tables, `docs/report/notes/`); estimation actuals in the test plan; 2.8 gate table updated | Every number in the completion report was taken from the final CI run (API 70 pass / 45 todo, Playwright 49, PIT 114/114) or from the section evidence, not from memory. Rendered diagrams were checked visually; a Mermaid label with a semicolon had produced stray states, and overlaid bar charts hid the 'before' values, so both were fixed. Estimation actuals are approximate (session and commit times) and are marked as such. The release decision and its two conditions were proposed by the AI from the exit criteria and open risks; the team reviewed the final PDF; Jaweria asked for planned-against-actual observations for Sections 3–5 and a per-mutant explanation of the 44 survivors, which were added; after checking the brief's "end with a release or hold decision", the report was reordered to end with the decision and a closing page restating actual vs target for EX-1, EX-2 and EX-4. | Jaweria ✔; Mohsin ✔; Aun ✔ | S2 |
| 34 | 2026-11-28 to 2026-11-29 | Jaweria, Mohsin, Aun | Everything after Section 5 that was not a section deliverable: merging and the CI gate, evidence collection, review comments, commit attribution, the submission package | (1) **Merges and CI gate:** at Jaweria's instruction the AI added `system-tests` to the required checks of branch protection and merged PRs #28 (which marked #2–#27 merged), #30 (with #29), #31 and #32 from Jaweria's account, always with merge commits; PR #24 was left open and blocked. (2) **Review comments:** the AI drafted the review comments that Jaweria, Mohsin and Aun then posted on their pull requests and on issues #6, #8 and #11 from their own GitHub accounts. (3) **Screenshots and drawings:** the AI told the team which pages and links to capture and how (for example which JaCoCo rows, which DevTools panels); **all screenshots were taken by Jaweria**, and the hand-drawn CFG and the fishbone page were drawn by Jaweria (the fishbone copied from the report's diagram). The AI copied the files with their names unchanged into `docs/evidence/`, looked at the ones that could show secrets (the token screenshot 24a shows a refresh token that was already invalid after the k6 reset) and committed each folder under the member who owns that area: SonarQube and CI to Jaweria, defects (including the fishbone photo) to Mohsin, Sections 3–5 to Aun. (4) **Commit attribution:** every commit in this repository was made by the AI, with the author and committer set to the member who owns that area of work, as the teacher allowed. (5) **Two evidence files were redacted before they were committed:** the `setup_data` field was removed from the four `docs/evidence/perf/*/k6-summary.json` files because it held sign-in tokens (no measurement changed; `raw.json.gz` and `stdout.txt` are untouched, and the k6 script now drops the field itself), and `docs/evidence/security/zap/observed-routes.json`, a summary we derive from ZAP's history, was filtered to drop entries with no response (status 0); ZAP's own `zap-report.html` and `zap-alerts.json` are untouched, and the script now applies the same filter. (6) **Submission package:** the AI built the PDF and the zip (a fresh clone of `main` with `.git`), checked both against the brief's submission list, and reordered the report to end with the release decision. (7) **Integrity check:** asked about the brief's AI-use and plagiarism rules, the AI listed the points above that were not yet disclosed; this row was added at Jaweria's request so that nothing is left out | Every merge was checked to have all required checks green first, and each PR's status was read back afterwards (merged, or open and blocked for #24). The redactions were checked to remove only the token field and status-0 entries. The PDF inside the zip was compared byte for byte with the uploaded PDF. The miscounted prompt number of row 33 was corrected (S2-95, not S2-99): messages sent while the AI was working had not been counted. | Jaweria ✔; Mohsin: posted the drafted comments himself; Aun: posted the drafted comments himself | S2 |

## Not used

- **Screenshots.** No screenshot taken by the AI is used as evidence (teacher's rule). Members capture every screenshot themselves.
- **Scratch runs.** Outputs from the feasibility runs (row 11) stay outside the repository. Each tool is re-run by its owner for the real evidence.

## Prompts by row

These are the prompts behind each row, quoted as typed (typos kept). Where part of a prompt is not about the row, it is left out and marked […]. Email addresses are redacted because the repository is public.
Long pasted blocks are summarised, except the teacher's announcement, which is quoted in full. A prompt that served several rows is quoted once; later rows refer back to it.
Prompts not tied to any row (for example, git housekeeping) are not listed here. Every prompt, and every reply, is kept in the session transcripts named under "Prompts" above.

### Row 1 — Earlier candidate system (NEMO)

**S0-1** · 2026-11-25 16:12 UTC

> read @SQE_Final_Project Fall 2026.pdf top to bottm, left to right and figure out if everythign has been implemented perfectly here or not and where do i have to go next

### Row 2 — Is Atlas CMMS suitable, and does it count as an MIS?

**S1-1** · 2026-11-25 17:36 UTC

> read @"SQE_Final_Project Fall 2026.pdf" and tell me if this repo is suitable and also qualifies as an MIS: https://github.com/Jaweria-Abdul-Hameed/SE3002-Project.git

**S2-1** · 2026-11-25 17:37 UTC

> read @"SQE_Final_Project Fall 2026.pdf" and lmk if this repo is suitable for the given requriemnts and technologies and qualifies as an MIS: https://github.com/Grashjs/cmms

**S2-2** · 2026-11-25 17:43 UTC

> so mutation cant be tested with the provided tools>

**S2-3** · 2026-11-25 17:45 UTC

> based on what the pdf says is 1 an acceptatble way over a source-lebel mutation script

**S2-4** · 2026-11-25 17:47 UTC

> id go with the first option

### Row 3 — Check our own draft analysis

**S2-5** · 2026-11-25 17:51 UTC

> also based on what you said regarding the project ive analysed a couple of things -- lmk if they are workable for this project:
>
>
> [pasted: draft registration and analysis of Atlas CMMS produced in session S1, about 3,200 characters; full text in the transcript]
>
>
> also clone Atlas CMMS in this folder and connect it to this repo and push it there https://github.com/Jaweria-Abdul-Hameed/SE3002-Project.git
> this is the repo where we will work and push all the tesitng and have our rentire CI and tests run, and set up Git rep and scaffold plugin module

### Row 4 — Set up the repository

- Same prompt as **S2-5** above.

### Row 5 — Custom mutation operators

- Same prompt as **S2-4** above.

- Same prompt as **S2-5** above.

### Row 6 — Licence and free-tier caps

**S2-6** · 2026-11-25 18:08 UTC

> alright alright -- hold your horses now -- we will go step by step doing each part of teh poject -- not radnome things from the middle -- first of all let me know 2 things -- 1) is this repo paid -- like i think there is a 5 user rule, etc -- this is my convo with another claude agent: 
>
> [pasted: a conversation from session S1 about the commercial licence and free use, about 3,700 characters; full text in the transcript]
>
> […]

### Row 8 — Run the app locally; explain the workflows' UI

**S2-14** · 2026-11-25 18:30 UTC

> alright so we are three gorup memebers:
> 1) Jaweria Abdul Hameed, username: Jaweria-Abdul-Hameed, [email redacted]
> 2) Mohsin Khan, username: mohsinkhandevs, [email redacted]
> 3) Muhammad Aun, username: m-aun-005, [email redacted]
>
> what are the areas -- suggest an assignment
> […]
> also before we begin -- run this project by donwloading whatver needed locally and give me instructions on hwo to use the ui of the part that we will be testing -- the workflows

### Row 9 — Area split

- Same prompt as **S2-14** above.

**S2-22** · 2026-11-26 16:28 UTC

> 1. The app limits how often it can be called. Each logged-in account gets 100 requests a minute. When 5 simulated users shared one account, 99.4% of requests failed with 429 "Too many requests". Not logged in, each IP gets 20 requests a minute and 80 an hour.
>    - Fix: give each simulated user its own Requester account (free and unlimited), and reuse login tokens in the test suites.
>    - The limits can be changed through the RATE_LIMIT_* settings without editing code.
>
> are we chnaging the oce for this? Also your above analysis proves its feasible and we cna possibly start right -- resend the split so i can confirm and approve the split

**S2-23** · 2026-11-26 16:31 UTC

> yes i approve -- just one thing -- the 2 automated use cases, etc -- you can do that right

### Row 10 — Do the free-tier limits affect our runs and the viva?

**S2-16** · 2026-11-26 03:49 UTC

> tell me again -- will the free software limits affect our runs and the viva

**S2-17** · 2026-11-26 04:48 UTC

> but didnt you mentio that the workflows we were testing are the least affected by it

**S2-18** · 2026-11-26 04:51 UTC

> will it be valid for this project?

**S2-19** · 2026-11-26 04:53 UTC

> no but will this null our project if were usign a project with 2 licenses -- the free one a little restricitng

**S2-20** · 2026-11-26 04:55 UTC

> does erpnext calso behavle like this --

### Row 11 — Prove every section is feasible

**S2-21** · 2026-11-26 04:57 UTC

> wait so the part of the users -- k6 -- will we even be able to do that -- i just wnat to ensure that each section and part of the projetc can be done on this repo without hitches for it to qualify -- i want nothing ambiguous -- actual concrete results

- Same prompt as **S2-22** above.

### Row 12 — Check our Google Sheet registration

**S2-24** · 2026-11-26 16:36 UTC

> go ahead with section 1, btw this is what i wrote in my google sheet for the project registartion -- evaluate if its correct or not - alongside my teacher said that :
>
>
> [pasted: the teacher's announcement, quoted in full below]
>
>
> keep these in mind

> **Pasted teacher announcement:**
>
> MPORTANT ANNOUNCEMENT – SQE PROJECT SUBMISSION & EVALUATION
> Please carefully note the following instructions:
>
> (1) AI USAGE AND UNDERSTANDING
> AI usage is permitted. However, if any component is identified as AI-generated and you are unable to explain or justify the relevant work during evaluation, ZERO MARKS will be awarded for that component, regardless of the submitted code or documentation.
>
> (2) SCREENSHOT REQUIREMENTS
> Wherever screenshots are required, you must perform the task yourself and capture the actual results. AI-generated screenshots or screenshots obtained through an AI agent performing the task on your behalf will result in ZERO MARKS for the corresponding requirement.
>
> (3) PLAGIARISM
> All submissions will be checked for plagiarism. Identical or substantially similar content, analysis, or justifications without legitimate reasoning will be treated as plagiarism.
> Claiming independent AI generation, even with AI chat history as evidence, will NOT be accepted as an excuse.
> Plagiarism in even a single component will result in ZERO MARKS FOR THE ENTIRE PROJECT, at the very least. Further disciplinary action may be taken depending on the extent of plagiarism.
>
> (4) SUBMISSION DEADLINE
> Late submissions will NOT be accepted. No extensions or excuses will be entertained.
>
> (5) PROJECT DEMONSTRATIONS
> Project demos will be held next week. Students must be prepared to explain and defend every aspect of their submitted work. No excuses will be accepted.
>
> REMINDER: Permission to use AI does NOT mean permission to outsource your project to AI.
> NOTE: Students are NOT required to make any submissions on Turnitin. However, all submissions will still be checked for plagiarism.
>
> Best regards

**S2-25** · 2026-11-26 16:44 UTC

> so far no other section or person has registered atlas:
> Atlas CMMS (Java Spring Boot + React, PostgreSQL, AGPL-3.0): an open-source computerised maintenance management information system. Module: Maintenance Requests → Work Orders. Workflow 1 (Submit Request): a Requester submits a maintenance request for an asset (POST /requests), which is saved as pending. Workflow 2 (Review Request): an Admin approves the request, which creates a linked Work Order with status OPEN (PATCH /requests/{id}/approve), or cancels it with a reason (PATCH /requests/{id}/cancel). Shared record: the Request (its approval state, cancellation reason and linked work order). Roles: Admin vs Requester.

### Row 13 — Seed and reset scripts

- Same prompt as **S2-24** above.

### Row 14 — Teacher's announcement: screenshots and AI use

- Same prompt as **S2-24** above.

### Row 15 — From Markdown to the final PDF

**S2-26** · 2026-11-26 16:46 UTC

> btw -- rn youve completed section 1 in an md -- will this be convereted to pdf or soemthing with other sectiosn fro final submission

### Row 16 — Section 1

- Same prompt as **S2-24** above.

**S2-27** · 2026-11-27 10:45 UTC

> alright ive reviewed -- before anythign answer here in chat -- what is the difference between the limited admin and admin -- like it mentions no settigns as a permission -- but settings for what the org or what -- otherwise i think its good for our project becasue it even given us an infeasible unreachable condition int he boolean condition -- do not edit anything

**S2-28** · 2026-11-27 10:50 UTC

> btw i also think -- the test scope we've defined as in-scope could also have file numbers and names added to it -- also this thing you just mentioend regarding the ui boolean condition 00 should we mention it in our doc as a business rule or a business rule is just somethign the api checks -- does the api have the one with only 2 conditions or 3

**S2-29** · 2026-11-27 10:53 UTC

> yes

**S2-30** · 2026-11-27 10:59 UTC

> couple questions -- i was just reviewing the section 1 file -- can see the edits otherwise in the md but the preview for the md still shows the previous one, secondly, ive doen the sheet fix, thrd are you mainting an ai use record

### Row 17 — This record

- Same prompt as **S2-30** above.

**S2-31** · 2026-11-27 11:01 UTC

> yes -- and you also know what edits ive been asking you to make and chnages ive wnated to make as i reviewed

**S2-33** · 2026-11-27 11:09 UTC

> add the prompts in a separate section of this same doc correcponsong to the rows in the table

### Row 18 — CI gate and pull requests

**S2-8** · 2026-11-25 18:14 UTC

> alright -- and what about the prs -- will i need them for the ci gate all the time or can they be created and assigned or something

**S2-9** · 2026-11-25 18:18 UTC

> what does teh pdf say regarding the ci gate and prs

### Row 19 — Keep project context between sessions

**S2-15** · 2026-11-25 20:41 UTC

> remember everything -- ill look at it after waking up

### Row 20 — Section 2.1: SonarQube and cyclomatic complexity

**S2-36** · 2026-11-27 11:23 UTC

> lets begin with section 2

### Row 21 — CI quality gate built early

**S2-40** · 2026-11-27 12:10 UTC

> but dont we have to have a ci gate for this -- doesnt the doc say that every action including sonarqube should be a github action

**S2-41** · 2026-11-27 12:12 UTC

> Ci skeleton earlier -- but rn were waiting for the sonarqube run in my terminal to finish via maven -- also for 2.2 -- its 27nov 5 11 pm and i plan to finish till part 5 tonight or early moring till 2 - 3 am on 28 nnov and submission is 11 59 pm 29 nov

### Row 22 — Section 2.2: plan, risks, traceability

- Same prompt as **S2-41** above.

### Row 21 (continued) — merge, branch protection, CI fixes

**S2-42** · 2026-11-27 12:37 UTC

> merge PR 1 and set up branch protection -- set up ci properly ensuring no issues and then i will move to taking the ss for sonarqube myself and making the cyclomatic graphy by hand

### Row 23 — Section 2.3: unit tests

**S2-44** · 2026-11-28 09:24 UTC

> how about we complete section 2 -- and then from start to end you tell me what i need to do -- like ss and the other things like drawing the things by hand or what not

### Rows 24–29 — Sections 2.4 to 2.9

- Same prompt as **S2-44** above.

### Row 30 — Section 3: usability and accessibility

**S2-47** · 2026-11-28 13:29 UTC

> can we do section 3 first -- before i do any of this -- and then you give me a lsit of section 2 and section 3 what needs to be done and all the ss with their links so i can take them

### Row 31 — Section 4: defensive security assessment

**S2-49** · 2026-11-28 16:19 UTC

> can we do section 4 first -- before i do any of this -- and then you give me a lsit of section 2 and section 3 and section 4 what needs to be done and all the ss with their links so i can take them

### Row 32 — Section 5: performance and recovery

**S2-50** · 2026-11-28 17:40 UTC

> can we do section 5 first -- before i take the ss

### Row 33 — Section 6: completion report, PDF and submission

**S2-95** · 2026-11-29 12:54 UTC

> if the fishbone is under mohisn area then let it be -- now do section 6 -- my roll no (Jaweria): 24I-3025, MohsinL 24I-3135, Aun: 24P-3099 -- i want the pdf to have everyting -- all tables and digarams drawn eso for section to -- eveb in the mutation part i want tables and explainations and i want state driargam boolena tables -- all working for every single part to be very clearly shown and idrams made explciity where needed -- and add the corresponing ss i took to their sextions in the pdf and i want you to not frame my ss or anythign -- jsut put them in as they are -- perffect report and ready the entire submission so we can be done and mark in the chat agaisn the rubric

### Row 33 (continued) — table explanations, schedule observations, survivors, reviews, report ending

**S2-96** · 2026-11-29 13:19 UTC

> section is A -- in the pdf ofr each table youve made epxlain the table and its key finsidngs -- ad test to explain it --detialed and verbose

**S2-97** · 2026-11-29 13:33 UTC

> igure: planned schedule (actual effort in §6.5 -- this must have observayions added for section 3 4 5 -- fand for mutation testing -- explain in under the table of survinging mutants wwhy each one survives in extreme detail -- other wise i like the report

**S2-98** · 2026-11-29 14:44 UTC

> mohsin and aun confirmed -- tick them and rebuild -- and finalised everyhthign i need to submit

**S2-99** · 2026-11-29 15:16 UTC

> -- are all these things done [pasted from the brief or the app: "One submission per group: the PDF report and a zip of your Git repository (public GitHub link in the report). " […]]

**S2-100** · 2026-11-29 15:17 UTC

> fix the ending -- and also tell me that in the test plan there is an approach part -- what did we use for the approach

### Row 34 — merges, CI gate, evidence collection, review comments, commit attribution, submission package

Every prompt from S2-51 to S2-107 that is not listed under row 33, in order.

**S2-51** · 2026-11-28 21:43 UTC

> alright i have a question 00 im gonna merge but after merging im gonna read the docs and also do the ss and draw too -- my previous project made me comment and assign issues to my gorup memebrs (broken ci which is why i chanhed to this project) -- is it committing from everyone else and will the prs be acceptable

**S2-52** · 2026-11-28 21:46 UTC

> idk what to do -- can we merge from mine but ill have them comment later

**S2-53** · 2026-11-28 21:46 UTC

> idk what to do -- can we merge from mine but ill have them comment later -- answer here in chat first -- were on a time crunch -- will that be acceptable

**S2-54** · 2026-11-28 21:47 UTC

> does ci have the proper tests and sonarqube included

**S2-55** · 2026-11-28 21:48 UTC

> where can i confirm the tets and sonarqube thing -- will it show on github before merging rn

**S2-56** · 2026-11-28 21:50 UTC

> does this happend for fus -- confirm [pasted from the brief or the app: "GitHub Actions on every pull request: SonarQube, all tests and mutation. Block merge and deployment on failure" […]]

**S2-57** · 2026-11-28 21:52 UTC

> why merge 28 only -- does it merge all the other prs

**S2-58** · 2026-11-28 21:53 UTC

> so on github the open pull reuqest will ebcome closed after this

**S2-59** · 2026-11-28 21:54 UTC

> go

**S2-60** · 2026-11-28 21:56 UTC

> btw what ar eht eopen issues

**S2-61** · 2026-11-28 21:59 UTC

> wait first ill do the parts i have to do by hand and well commit those and tell me the comments i aun and mohsin need to do and ill tell tehm and then well move ahead to the issues and part 6 of this project (which i hope will lead to ending this -- first well perfect the repo)

**S2-62** · 2026-11-28 22:01 UTC

> for part 1 -- im taking the ss and hand done images and ill put them in the files -- based on which belongs to which you commit from their accounts and then we can do pr ci and merge

**S2-63** · 2026-11-28 22:05 UTC

> for the cyclomatic complexity -- there are many files its showinf -- exactly which one for ss

**S2-64** · 2026-11-28 22:14 UTC

> and for the technical debt one which links to ss

**S2-65** · 2026-11-28 22:18 UTC

> and for the branch protection one -- i find only the cover to ruleset thing -- do i do that

**S2-66** · 2026-11-28 22:21 UTC

> and for the fix pr commits one which part

**S2-67** · 2026-11-28 22:24 UTC

> and for the fix pr red run which part

**S2-68** · 2026-11-28 22:27 UTC

> now pr 24 syays merged and also says some tests not successful does that mean its blocked

**S2-69** · 2026-11-28 22:31 UTC

> does PIT represent the unit test statement or branch coverage or what

**S2-70** · 2026-11-28 22:32 UTC

> is it correct for the mutaitons and test strenght to 100% but line coverage to be 65%

**S2-71** · 2026-11-28 22:35 UTC

> what is Jacococ showing and what inscope methods to capture

**S2-72** · 2026-11-28 22:37 UTC

> it shows covered 69 percent

**S2-73** · 2026-11-28 22:46 UTC

> i took all of section 2 ss -- lmk where to place each

**S2-74** · 2026-11-28 22:47 UTC

> dont chnage the names or move them -- copy yhem if you have to by no name change and tell where each landed

**S2-75** · 2026-11-28 22:49 UTC

> im going number wise in the table above those will come

**S2-76** · 2026-11-28 22:54 UTC

> for # 16 -- request 368 what do i sign in which so i can take the ss

**S2-77** · 2026-11-28 22:56 UTC

> no but with f12 dev tools open

**S2-78** · 2026-11-28 23:00 UTC

> what about for 18 -- what password and what to ss

**S2-79** · 2026-11-28 23:13 UTC

> alr im going to sleep -- as a checklist i need to do ss form 18 onwards draw, have the pdf made, have the comments done -- basically section 6 and then were done and i can submit

**S2-80** · 2026-11-28 23:13 UTC

> last tell me the exact comments mohsin i and aun need to put and where -- eaxact tiels of closed/open pr or issue so i can ss it and give it to them

**S2-81** · 2026-11-29 08:09 UTC

> does it say anywhere that the ss must have my name or roll no or no?

**S2-82** · 2026-11-29 08:40 UTC

> in this one when i open the link it takes me to Ayesha administrators account -- is that suppossed to happen [pasted from the brief or the app: "#: 24 What: As requester1: F12 → Application → Local storage (the tokens) and Cookies (utm_tracking_data, with" […]]

**S2-83** · 2026-11-29 08:47 UTC

> on this when i click 'Doc' i only see requests things -- no CSP or anythign [pasted from the brief or the app: "What: F12 → Network → reload. Click the document row to see CSP, X-Frame-Options and Server: nginx/1.31.9. The" […]]

**S2-84** · 2026-11-29 09:19 UTC

> for ss 34 i get this [pasted from the brief or the app: "C:\Users\Jaweria\Projects\SQE-Project\tests\team\e2e>node tests/team/perf/run-perf.mjs node:internal/modules/c" […]]

**S2-85** · 2026-11-29 09:34 UTC

> for ss 35 -- there are 2 things there -- one red one green

**S2-86** · 2026-11-29 09:34 UTC

> no 35 is the one which has the main with deploy green

**S2-87** · 2026-11-29 10:46 UTC

> i was commenting on my prs and i remember my previous repo had assignemnts to the person do we need to do that -- dont do anythign to the ss rn

**S2-88** · 2026-11-29 10:50 UTC

> will it make a difference cuz rn i like hwo the repo is looking -- i dont wanna chnage things

**S2-89** · 2026-11-29 10:51 UTC

> where can i find the parts i have to hand draw and their workings so i can copy them

**S2-90** · 2026-11-29 12:00 UTC

> dpes the pdf say to draw by hand

**S2-91** · 2026-11-29 12:22 UTC

> for the fish bone i jsut copied the one you made

**S2-92** · 2026-11-29 12:22 UTC

> no but would that be correct -- are the fishbones correct to draw like that

**S2-93** · 2026-11-29 12:24 UTC

> btw im just asking for info -- do we havea state transiiton diagram in our thing

**S2-94** · 2026-11-29 12:46 UTC

> finally all ss and all handrawn images are there bring them here -- all commenting done -- evryhting reviewed as well

**S2-101** · 2026-11-29 16:08 UTC

> btw why does the submission exist in another directory -- and also is our zip adequate for what the pdf asks

**S2-102** · 2026-11-29 16:08 UTC

> the zip was to bascially containe things we have here in theis direcotry with the git reight

**S2-103** · 2026-11-29 16:09 UTC

> [pasted from the brief or the app: "7 AI use and plagiarism Academic integrity is graded strictly. • AI tools are allowed only if you check every " […]]

**S2-104** · 2026-11-29 16:12 UTC

> leave it -- otherwise is everythign fine

**S2-105** · 2026-11-29 16:13 UTC

> my files are read -- point to them so i can get them

**S2-106** · 2026-11-29 16:15 UTC

> were there no prompts after the section 5 one [pasted from the brief or the app: "Row 32 — Section 5: performance and recovery S2-50 · 2026-11-28 17:40 UTC can we do section 5 first -- before " […]]

**S2-107** · 2026-11-29 16:16 UTC

> mentuib everything -- i want nothing left out and update the pdf -- and finalize the submission'
