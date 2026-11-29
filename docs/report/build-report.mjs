// Builds the final SE3002 report PDF from the section documents in docs/.
//   - every section document, in order, converted from Markdown (tables kept as tables);
//   - report-only additions: diagrams (Mermaid: state machine, flows, use cases, CI pipeline, sequence and
//     charts; SVG fishbones) and the team's screenshots, inserted at the matching section, unchanged;
//   - cover page, submission details, area ownership, contents, appendices.
// Output: docs/report/out/<name>.pdf (and report.html). Usage: cd docs/report && npm install && node build-report.mjs
// Needs the Playwright Chromium installed by tests/team/e2e (npx playwright install chromium).
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { marked } from 'marked';

const HERE = dirname(fileURLToPath(import.meta.url));
const DOCS = resolve(HERE, '..');
const REPO = resolve(DOCS, '..');
const OUT = join(HERE, 'out');
const NAME = process.env.REPORT_NAME ?? 'Project_24I-3025_24I-3135_24P-3099';
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire(join(REPO, 'tests/team/e2e/package.json'))('@playwright/test');

// ---- helpers ---------------------------------------------------------------------------------------
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const url = (rel) => rel.split('/').map(encodeURIComponent).join('/');
const num = (f) => { const m = f.match(/^(\d+)([a-zA-Z]?)/); return m ? [Number(m[1]), m[2].toLowerCase()] : [999, '']; };
// Screenshots/drawings from a folder (relative to docs/) whose leading number is in `nums`, in number/letter order.
function shots(folder, nums, { exclude = [] } = {}) {
  const files = readdirSync(join(DOCS, folder)).filter((f) => /\.(png|jpe?g)$/i.test(f))
    .filter((f) => nums.includes(num(f)[0]) && !exclude.includes(f))
    .sort((a, b) => num(a)[0] - num(b)[0] || num(a)[1].localeCompare(num(b)[1]) || a.localeCompare(b));
  return files.map((f) => `<figure class="shot"><img src="${url(`${folder}/${f}`)}"><figcaption>${esc(f.replace(/\.(png|jpe?g)$/i, ''))}</figcaption></figure>`).join('\n');
}
const mermaid = (src, caption) => `<figure class="diagram"><pre class="mermaid">${esc(src.trim())}</pre>${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`;
const heading = (t) => `\n\n<h3 class="added">${esc(t)}</h3>\n\n`;

// Fishbone (Ishikawa) as SVG: effect at the head, 3 categories above and 3 below the spine.
function fishbone(effect, cats, caption) {
  const W = 1000, H = 520, spineY = 260, headX = 800;
  const xs = [120, 360, 600];
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="Arial" font-size="13">`;
  s += `<line x1="40" y1="${spineY}" x2="${headX}" y2="${spineY}" stroke="#222" stroke-width="3"/>`;
  s += `<polygon points="${headX},${spineY - 8} ${headX + 14},${spineY} ${headX},${spineY + 8}" fill="#222"/>`;
  s += `<rect x="${headX + 16}" y="${spineY - 55}" width="${W - headX - 24}" height="110" fill="#fde8e8" stroke="#b42318" stroke-width="2" rx="6"/>`;
  effect.forEach((l, i) => { s += `<text x="${headX + 26}" y="${spineY - 25 + i * 18}" font-weight="bold" fill="#7a1a12">${esc(l)}</text>`; });
  cats.forEach((c, i) => {
    const top = i < 3; const x = xs[i % 3]; const yEnd = top ? 40 : H - 40;
    s += `<line x1="${x}" y1="${yEnd}" x2="${x + 140}" y2="${spineY}" stroke="#444" stroke-width="2"/>`;
    s += `<text x="${x - 10}" y="${top ? yEnd - 10 : yEnd + 22}" font-weight="bold" font-size="15" fill="#1d3b8a">${esc(c.name)}</text>`;
    c.causes.forEach((t, j) => {
      const y = top ? yEnd + 28 + j * 44 : yEnd - 28 - j * 44;
      const xx = x + 140 * ((y - yEnd) / (spineY - yEnd));
      s += `<line x1="${xx}" y1="${y}" x2="${xx + 18}" y2="${y}" stroke="#888"/>`;
      String(t).split('\n').forEach((part, k) => { s += `<text x="${xx + 22}" y="${y + 4 + k * 15}" ${c.root && j === 0 ? 'font-weight="bold" fill="#b42318"' : ''}>${esc(part)}</text>`; });
    });
  });
  return `<figure class="diagram">${s}</svg><figcaption>${esc(caption)}</figcaption></figure>`;
}

// ---- report-only additions per document --------------------------------------------------------------
const ADD = {
  'section-1-scope-and-test-basis.md': [
    { before: '## 1.3', html: heading('Diagram: the two workflows') + mermaid(`
sequenceDiagram
    actor R as Requester
    actor A as Admin / Limited Admin
    participant UI as Atlas web app
    participant API as API (RequestService)
    participant DB as PostgreSQL
    R->>UI: W1 "+ Request", title, description, priority
    UI->>API: POST /api/requests
    API->>DB: insert request (Pending)
    API-->>UI: 200, request saved
    A->>UI: W2 open the pending request
    alt Approve (BR-1, BR-2, BR-3)
        UI->>API: PATCH /api/requests/{id}/approve
        API->>DB: insert work order (OPEN) + link request
        API-->>UI: 200, work order
    else Reject with feedback (BR-1, BR-2, BR-4)
        UI->>API: PATCH /api/requests/{id}/cancel?reason=...
        API->>DB: cancelled = true, reason stored
        API-->>UI: 200
    end`, 'Figure: W1 (submit) and W2 (approve or reject) end to end') },
    { before: '## 1.6', html: heading('Diagram: request state machine (BR-2)') + mermaid(`
stateDiagram-v2
    [*] --> Pending: W1 submit (POST /requests)
    Pending --> Pending: edit
    Pending --> Approved: approve (BR-1, BR-3 limit 30)
    Pending --> Rejected: reject with reason (BR-1, BR-4)
    Approved --> Approved: approve / reject / edit refused 406 (BR-2)
    Rejected --> Rejected: approve refused 406 (A-1, D1 fixed in PR 23)
    Approved --> [*]
    Rejected --> [*]
    note right of Rejected
        Baseline defects on this state:
        D1 approve allowed (fixed, PR #23)
        D4 reject again allowed
        D5 edit allowed
    end note`, 'Figure: states and transitions of a maintenance request')
      + heading('Boolean table: BR-1 decision permission (A || B)') + `
| A: view permissions contain SETTINGS | B: role code = LIMITED_ADMIN | A \\|\\| B | Decision | Reachable | Example role |
|---|---|---|---|---|---|
| T | T | T | allowed | **no** (built-in roles cannot be edited, §1.5) | — |
| T | F | T | allowed | yes | Admin |
| F | T | T | allowed | yes | Limited Admin |
| F | F | F | **403 Forbidden** | yes | Requester |

MC/DC needs three rows: (T,F) and (F,F) show A independently decides the outcome; (F,T) and (F,F) show B
independently decides it. All three are reachable and tested (UT-BR1-*, API-BR1-01..03, AC-02/AC-03).
` },
  ],
  'section-2-1-sonarqube-and-complexity.md': [
    { before: '## 2.1.3', html: heading('Screenshots: SonarQube metrics') + shots('evidence/sonar/screenshots', [1, 2, 3]) },
    { before: '### Basis paths', html: heading('Screenshot: SonarQube per-method complexity of cancel') + shots('evidence/sonar/screenshots', [4])
      + heading('Hand-drawn control-flow graph and calculation') + shots('evidence/sonar', [39]) },
  ],
  'section-2-2-test-plan.md': [
    { before: '## 2.2.8', html: heading('Diagram: schedule, planned against actual') + mermaid(`
gantt
    dateFormat YYYY-MM-DD HH:mm
    axisFormat %d %b %H:%M
    section Planned
    2.1 Sonar, CC, CI skeleton    :p1, 2026-11-27 17:00, 1h
    2.2 plan, risks, traceability :p2, 2026-11-27 18:00, 30m
    2.3 unit tests, PIT in CI     :p3, 2026-11-27 18:30, 90m
    2.4 and 2.5 OpenAPI, API tests :p4, 2026-11-27 20:00, 90m
    2.6 use cases, Playwright     :p5, 2026-11-27 21:30, 1h
    2.7 defects, 2.8 mutation, PRs :p6, 2026-11-27 22:30, 1h
    S3 usability and accessibility :p7, 2026-11-27 23:30, 1h
    S4 security :p8, 2026-11-28 00:30, 1h
    S5 performance and recovery :p9, 2026-11-28 01:30, 90m
    section Actual
    2.1 Sonar, CC, CI skeleton    :done, r1, 2026-11-27 16:42, 60m
    2.2 plan, risks, traceability :done, r2, 2026-11-27 17:15, 15m
    2.3 unit tests, PIT in CI     :done, r3, 2026-11-28 14:25, 40m
    2.4 and 2.5 OpenAPI, API tests :done, r4, 2026-11-28 15:05, 32m
    2.6 use cases, Playwright     :done, r5, 2026-11-28 15:40, 22m
    2.7 defects, 2.8 mutation, PRs :done, r6, 2026-11-28 16:00, 45m
    S3 usability and accessibility :crit, r7, 2026-11-28 18:29, 71m
    S4 security :crit, r8, 2026-11-28 21:19, 72m
    S5 performance and recovery :crit, r9, 2026-11-28 22:40, 60m
    Screenshots, drawings, reviews :done, r10, 2026-11-29 13:15, 270m
    S6 report, PDF and zip :done, r11, 2026-11-29 17:55, 150m`, 'Figure: planned (top) against actual (bottom) times in PKT; Sections 3–5 highlighted. Actual effort in hours is compared with the estimate in §6.5.')
      + `

<div class="note">

**Observations: planned against actual.**

- **Section 2 started on time and then slipped by about 19 hours.** Sections 2.1 and 2.2 started *earlier* than planned on 27 November (16:42 instead of 17:00), and the CI skeleton was pulled forward so that every later step went through a gated pull request. Steps 2.3–2.8 then moved to the afternoon of 28 November, because the full SonarQube scan (33 minutes) and four CI fixes took the evening of the 27th. Each step was still finished faster than planned once it started: for example 2.3 took 40 minutes against a planned 90, because CI was already in place.

- **Section 3 (usability and accessibility).** Planned for 27 Nov 23:30–00:30 (1 hour). It actually ran on **28 Nov 18:29–19:40 (about 1 hour 11 minutes)**, about 19 hours late because it depends on the Playwright set-up and seeded accounts from 2.6. The duration was close to plan: the extra 11 minutes came from Docker Desktop hanging during the frontend rebuild after the accessibility fix (it was restarted, and only the frontend image was rebuilt). CI confirmation of all 38 browser tests took another 50 minutes but needed no team time.

- **Section 4 (security).** Planned for 28 Nov 00:30–01:30 (1 hour). It actually ran on **28 Nov 21:19–22:31 (about 1 hour 12 minutes)**. Two problems were diagnosed and solved inside that time instead of being worked around: the first ZAP run failed because ZAP buffers the app's SockJS notification channel, whose fallback polling used up the anonymous rate limit (fixed by blocking that channel under ZAP); and Dependency-Check 13.0.0 could not use the NVD API without a key (switched to NVD's official data feeds). The CI run that reproduced every result finished at 22:31.

- **Section 5 (performance and recovery).** Planned for 28 Nov 01:30–03:00 (1.5 hours). It actually ran on **28 Nov 22:40–23:39 (about 1 hour)**, half an hour *under* plan, because k6 was already installed and the reset and seed scripts were reused. Inside that hour the recovery test needed three iterations (test data saved across separate transactions, then a Mockito spy that could not call a real interface method), and a stale keep-alive connection crashed the first k6 runner. A rate-limit flake in CI was fixed by 23:39.

- **Overall.** Sections 3–5 together took about 3 hours 23 minutes against a planned 3 hours 30 minutes, so **their durations matched the plan; only their start was late**, inherited from the Section 2 slip. The slip was absorbed by running the three sections back to back on the evening of 28 November, each merged through CI before the next started. The weekly report (§2.9) records the slip and the control actions; §6.5 compares effort in hours.

</div>
` },
  ],
  'section-2-4-openapi-and-generator.md': [
    { before: '## 2.4.2', html: heading('Diagram: from specification to tests') + mermaid(`
flowchart LR
    S[openapi.yaml<br/>types, required, min/max,<br/>enums, patterns] --> G[generator/generate.mjs<br/>EP + 3-point BVA]
    G --> D[generated/test-data.json<br/>90 cases, expected status]
    D --> T[tests/ep-bva.test.mjs<br/>node --test]
    T --> R[results + API coverage<br/>report/api-coverage.mjs]
    S -. change a constraint .-> G
    CI[CI: regenerate and compare] --> D`, 'Figure: the generator turns the specification into test data') },
  ],
  'section-2-5-api-tests.md': [
    { before: '## 2.5.3', html: heading('Diagram: state-transition tests') + mermaid(`
stateDiagram-v2
    [*] --> Pending
    Pending --> Approved: ST-01 approve (200)
    Pending --> Rejected: ST-02 reject (200)
    Pending --> Pending: ST-03 edit (200)
    Approved --> Approved: ST-04 approve / ST-05 reject / ST-06 edit (406)
    Rejected --> Rejected: ST-07 approve 406 (D1 fixed) / ST-08 reject (D4) / ST-09 edit (D5)`, 'Figure: every allowed transition and the disallowed ones from each state, with their test ids') },
  ],
  'section-2-6-use-cases.md': [
    { before: '## UC-1', html: heading('Diagram: use cases and actors') + mermaid(`
flowchart LR
    Req([Requester])
    Adm([Admin])
    Lim([Limited Admin])
    subgraph Atlas CMMS: Requests to Work Orders
      UC1((UC-1 Submit a request))
      UC2((UC-2 Approve a request))
      UC3((UC-3 Reject with feedback))
      UC4((UC-4 Follow my request))
      UC5((UC-5 Edit a pending request))
      UC6((UC-6 Supervise the queue))
    end
    Req --- UC1
    Req --- UC4
    Req --- UC5
    Adm --- UC2
    Adm --- UC3
    Lim --- UC2
    Lim --- UC3
    Lim --- UC6`, 'Figure: six use cases (UC-1, UC-2 Jaweria; UC-3, UC-4 Mohsin; UC-5, UC-6 Aun)') },
  ],
  'section-2-7-defects.md': [
    { before: '## 2.7.2', html: heading('Diagram: defect lifecycle') + mermaid(`
stateDiagram-v2
    [*] --> New: test finds it, issue filed
    New --> Triaged: severity, priority, decision
    Triaged --> Fixed: triage fix-now (D1, PR #23)
    Fixed --> Verified: regression tests pass in CI
    Verified --> Closed
    Triaged --> Deferred: triage defer (D2-D6, W1, W2, W4, W6-W8)
    Triaged --> WontFix: triage wont-fix (W3, W5)`, 'Figure: lifecycle used by the GitHub issue labels')
      + heading('Screenshots: issues') + shots('evidence/defects/screenshots', [11], { exclude: ['11-- Issues with Labels.png'] }) + shots('evidence/defects/screenshots', [35]) },
    { before: '## 2.7.5', html: fishbone(['D1 (#6): a rejected', 'request can still', 'be approved'], [
      { name: 'Method', causes: ['no written request lifecycle', 'status derived only in the UI'], root: true },
      { name: 'Code (machine)', causes: ['state split over two fields\n(cancelled, workOrder)', 'one guard per method, none shared'] },
      { name: 'Measurement', causes: ['no state-transition tests\nfrom "rejected"', 'upstream tests: pending and\nalready-approved only'] },
      { name: 'People', causes: ['rejection added later\nby a separate change'] },
      { name: 'Environment', causes: ['UI hides the buttons, so\nUI testing masks the gap'] },
      { name: 'Material (spec)', causes: ['no API documentation of\nallowed transitions'] },
    ], 'Figure: fishbone for D1 (root cause in red)') },
    { before: '## 2.7.6', html: fishbone(['D6 (#11): two', 'simultaneous approvals', 'create two work orders'], [
      { name: 'Method', causes: ['check-then-act without locking'], root: true },
      { name: 'Code (machine)', causes: ['no @Version on Request', 'findById, not FOR UPDATE'] },
      { name: 'Measurement', causes: ['no concurrency tests', 'race is intermittent: one\nrun can miss it'] },
      { name: 'People', causes: ['Admin and Limited Admin can\nact on the same queue at once'] },
      { name: 'Environment', causes: ['READ COMMITTED isolation\n(PostgreSQL default)'] },
      { name: 'Material (schema)', causes: ['no UNIQUE constraint on\nwork_order.parent_request_id'], root: true },
    ], 'Figure: fishbone for D6 (root causes in red)') + heading('Hand-drawn fishbones (D1 and D6)') + shots('evidence/defects', [40]) },
  ],
  'section-2-8-mutation-and-ci.md': [
    { before: '## 2.8.2', html: heading('Diagram: how mutation testing works here') + mermaid(`
flowchart LR
    C[RequestService<br/>in-scope methods] --> M[PIT creates mutants<br/>defaults + DROP_ROLE_ALTERNATIVE<br/>+ IGNORE_APPROVAL_STATE]
    M --> T[run *TeamTest against each mutant]
    T -->|a test fails| K[killed]
    T -->|all tests pass| S[survived: weak assertion,<br/>missing test or equivalent]
    S --> A[analyse, strengthen tests] --> T
    K --> SC[score = killed / total<br/>gate: at least 80 %]`, 'Figure: mutation testing loop') },
    { before: '## 2.8.4', html: heading('Chart: the 44 surviving mutants by cause') + mermaid(`
pie showData
    title Surviving mutants before the analysis (44)
    "Weak assertion" : 35
    "Missing test" : 9
    "Equivalent" : 0`, '') + mermaid(`
xychart-beta
    title "Mutation score and coverage before and after the analysis"
    x-axis ["Mutation score before", "Mutation score after", "Coverage before", "Coverage after"]
    y-axis "%" 0 --> 100
    bar [61, 100, 100, 100]`, 'Figure: the mutation score went from 61 % to 100 % while in-scope coverage stayed at 100 %')
      + heading('Screenshot: PIT report') + shots('evidence/ci/screenshots', [12]) },
    { before: '## 2.8.5', html: heading('Diagram: CI pipeline and merge gate') + mermaid(`
flowchart LR
    PR[pull request to main] --> T[tests<br/>unit + operators + recovery<br/>EX-2 coverage 100 %<br/>PIT at least 80 %]
    T --> S[sonarqube<br/>quality gate:<br/>Security <= D, Reliability <= C]
    PR --> ST[system-tests<br/>API 115 + Playwright 49<br/>+ ZAP passive]
    PR --> DA[dependency-audit<br/>report]
    PR --> PF[performance k6<br/>report]
    T & S & ST --> G{all required<br/>checks green?}
    G -->|no| B[merge blocked<br/>e.g. PR #24]
    G -->|yes| MG[merge allowed]
    MG --> D[push to main: deploy<br/>API image to GHCR]`, 'Figure: required checks tests, sonarqube and system-tests; no continue-on-error')
      + heading('Screenshots: branch protection, main run and published image') + shots('evidence/ci/screenshots', [5, 36, 37]) },
    { before: '## 2.8.6', html: heading('Screenshots: fix PR, fails before and passes after') + shots('evidence/ci/screenshots', [6, 7, 8]) },
    { end: true, html: heading('Screenshots: the blocked pull request (#24)') + shots('evidence/ci/screenshots', [9, 10]) },
  ],
  'section-2-3-unit-tests.md': [
    { before: '## 2.3.4', html: heading('Screenshots: JaCoCo statement and branch coverage') + shots('evidence/ci/screenshots', [13]) },
  ],
  'section-3-usability-accessibility.md': [
    { before: '## 3.2', html: heading('Screenshots: Playwright usability tests') + shots('evidence/a11y/screenshots', [17]) },
    { before: '## 3.4', html: heading('Screenshots: Lighthouse before the fix') + shots('evidence/a11y/screenshots', [14]) },
    { end: true, html: heading('Chart: Lighthouse accessibility before and after') + mermaid(`
xychart-beta
    title "Lighthouse accessibility score per key screen"
    x-axis ["KS1 before", "KS1 after", "KS2 before", "KS2 after", "KS3 before", "KS3 after", "KS4 before", "KS4 after", "KS5 before", "KS5 after", "KS6 before", "KS6 after"]
    y-axis "score" 0 --> 100
    bar [83, 94, 89, 100, 89, 100, 82, 95, 83, 94, 82, 93]`, 'Figure: Lighthouse accessibility before and after the fix, per key screen (KS2 is the fixed screen)')
      + heading('Screenshots: Lighthouse after the fix, own Lighthouse run, fixed screen, error message') + shots('evidence/a11y/screenshots', [15, 16, 18, 19]) },
  ],
  'section-4-security.md': [
    { before: '## 4.2', html: heading('Diagram: attack surface and trust boundaries') + mermaid(`
flowchart LR
    subgraph Client [Browser: untrusted]
      B[Atlas web app<br/>tokens in localStorage]
    end
    subgraph Host [Docker host]
      N[nginx :3000<br/>CSP, X-Frame-Options]
      F[frontend static files]
      A[Spring Boot API<br/>JWT filter, rate limiter,<br/>role and owner checks]
      P[(PostgreSQL)]
      M[(MinIO storage)]
    end
    B -- HTTP --> N
    N -- / --> F
    N -- /api --> A
    N -- /storage --> M
    A --> P
    Z[OWASP ZAP passive proxy] -. observes .- B`, 'Figure: every request passes nginx; the API enforces authentication, roles and ownership') },
    { before: '## 4.3', html: heading('Screenshots: access checks') + shots('evidence/security/screenshots', [20, 21, 26]) },
    { before: '## 4.4', html: heading('Screenshots: ZAP passive scan and public source maps') + shots('evidence/security/screenshots', [22, 27]) },
    { before: '## 4.5', html: heading('Screenshots: session storage, cookies and headers') + shots('evidence/security/screenshots', [24, 25]) },
    { before: '## 4.6', html: mermaid(`
pie showData
    title Known vulnerabilities in the 69 vulnerable dependencies (by severity)
    "Critical" : 38
    "High" : 127
    "Medium / moderate" : 155
    "Low" : 22`, 'Figure: Dependency-Check results by severity (before triage)') + heading('Screenshots: Dependency-Check') + shots('evidence/security/screenshots', [23]) },
    { before: '## 4.7', html: heading('Screenshots: security jobs in CI') + shots('evidence/security/screenshots', [28]) },
  ],
  'section-5-performance-and-recovery.md': [
    { before: '## 5.4', html: heading('Diagram: workload shape') + mermaid(`
xychart-beta
    title "Simulated users over time (5-user workload)"
    x-axis "seconds" [0, 10, 20, 30, 40, 50, 60, 70, 80]
    y-axis "users" 0 --> 6
    line [0, 5, 5, 5, 5, 5, 5, 5, 5]`, 'Figure: 10 s ramp-up, then 70 s measured at the target (the 1-user workload has the same shape)') },
    { before: '## 5.5', html: mermaid(`
xychart-beta
    title "p95 response time per run (ms) against the limits"
    x-axis ["1 user run 1", "1 user run 2", "5 users run 1", "5 users run 2"]
    y-axis "ms" 0 --> 500
    bar [89.4, 54.0, 47.2, 38.1]
    line [300, 300, 500, 500]`, 'Figure: bars are the measured p95; the line is the limit for that workload')
      + heading('Screenshots: k6 results, raw output and the team\'s own run') + shots('evidence/perf/screenshots', [29, 30, 34]) },
    { before: '## 5.6', html: heading('Diagram: the failure-and-recovery test') + mermaid(`
sequenceDiagram
    participant T as ApproveFailureRecoveryIT
    participant S as RequestService.approve
    participant D as Test double (RequestRepository spy)
    participant DB as PostgreSQL (Testcontainers)
    T->>S: approve(request)  [database "down"]
    S->>DB: insert work order
    S->>D: save(request linked to work order)
    D--xS: DataAccessResourceFailureException
    S-->>DB: rollback (work order insert undone)
    T->>DB: check: 0 work orders, request pending
    T->>D: restore
    T->>S: approve(request) again
    S->>DB: insert work order + link (commit)
    T->>DB: check: exactly 1 work order, linked
    T->>S: approve again
    S-->>T: 406 already approved, still 1 work order`, 'Figure: REC-1, persisted state checked after the failure and after the retry')
      + heading('Screenshots: recovery test and CI') + shots('evidence/perf/screenshots', [31, 32, 33]) },
  ],
};

// ---- documents, in report order ---------------------------------------------------------------------
const DOCS_ORDER = [
  'section-1-scope-and-test-basis.md',
  'section-2-1-sonarqube-and-complexity.md',
  'section-2-2-test-plan.md',
  'section-2-2-risk-register.md',
  'section-2-2-traceability.md',
  'section-2-3-unit-tests.md',
  'section-2-4-openapi-and-generator.md',
  'section-2-5-api-tests.md',
  'section-2-6-use-cases.md',
  'section-2-7-defects.md',
  'section-2-8-mutation-and-ci.md',
  'section-2-9-weekly-progress-report.md',
  'section-3-usability-accessibility.md',
  'section-4-security.md',
  'section-5-performance-and-recovery.md',
  'section-6-test-completion-report.md',
  'ai-use-record.md',
];

// An explanation (what the table shows and its key findings) under every table of every document.
const NOTES = Object.assign({},
  ...(await Promise.all(readdirSync(join(HERE, 'notes')).filter((f) => f.endsWith('.mjs'))
    .map((f) => import(pathToFileURL(join(HERE, 'notes', f)).href)))).map((m) => m.default));
const isSeparator = (l) => /^\|[\s:|-]*-[\s:|-]*\|$/.test(l.trim());
function withNotes(file, md) {
  const notes = NOTES[file];
  if (!notes) return md;
  const lines = md.split(/\r?\n/);
  const out = [];
  let t = 0;
  for (let i = 0; i < lines.length; i++) {
    out.push(lines[i]);
    if (isSeparator(lines[i])) {
      while (i + 1 < lines.length && lines[i + 1].trim().startsWith('|')) out.push(lines[++i]);
      if (notes[t] === undefined) throw new Error(`${file}: no explanation for table ${t + 1}`);
      out.push('', `<div class="note">\n\n${notes[t]}\n\n</div>`, '');
      t++;
    }
  }
  if (t !== notes.length) throw new Error(`${file}: ${t} tables but ${notes.length} explanations`);
  return out.join('\n');
}

function withAdditions(file, md) {
  if (file === 'ai-use-record.md') md = md.replace(/^# AI-use record/m, '# Appendix A — AI-use record');
  md = withNotes(file, md);
  const lines = md.split(/\r?\n/);
  for (const a of ADD[file] ?? []) {
    if (a.end) { lines.push('', a.html, ''); continue; }
    const i = lines.findIndex((l) => l.startsWith(a.before));
    if (i < 0) throw new Error(`${file}: heading "${a.before}" not found`);
    lines.splice(i, 0, '', a.html, '');
  }
  return lines.join('\n');
}

marked.use({
  gfm: true,
  renderer: {
    code({ text, lang }) {
      if (lang === 'mermaid') return `<figure class="diagram"><pre class="mermaid">${esc(text)}</pre></figure>`;
      return `<pre class="code"><code>${esc(text)}</code></pre>`;
    },
  },
});

const front = withNotes('front-matter.md', readFileSync(join(HERE, 'front-matter.md'), 'utf8').replaceAll('{{SECTION}}', process.env.REPORT_SECTION ?? '—'));
const appendix = withNotes('appendix.md', readFileSync(join(HERE, 'appendix.md'), 'utf8'));
const body = [
  `<section class="front">${marked.parse(front)}</section>`,
  '<nav id="toc"><h1>Contents</h1><ol id="toc-list"></ol></nav>',
  ...DOCS_ORDER.map((f) => `<section class="doc" data-file="${f}">${marked.parse(withAdditions(f, readFileSync(join(DOCS, f), 'utf8')))}</section>`),
  `<section class="doc">${marked.parse(appendix)}${heading('Screenshots: review comments on the pull requests')}${shots('evidence/ci/screenshots', [38])}${shots('evidence/defects/screenshots', [38])}${shots('evidence/security/screenshots', [38])}</section>`,
  `<section class="doc">${marked.parse(readFileSync(join(HERE, 'closing.md'), 'utf8'))}</section>`,
].join('\n');

const html = `<!doctype html><html><head><meta charset="utf-8"><base href="${pathToFileURL(DOCS).href}/">
<title>SE3002 Final Project Report</title>
<style>
  @page { size: A4; margin: 16mm 14mm 18mm 14mm; }
  body { font-family: "Segoe UI", Arial, sans-serif; font-size: 10.5pt; line-height: 1.45; color: #1a1a1a; }
  h1 { font-size: 20pt; color: #12306b; border-bottom: 2px solid #12306b; padding-bottom: 4px; page-break-before: always; margin-top: 0; }
  section.front h1 { page-break-before: avoid; border: none; font-size: 26pt; text-align: center; margin-top: 30mm; }
  h2 { font-size: 14pt; color: #12306b; margin-top: 18px; page-break-after: avoid; }
  h3 { font-size: 12pt; color: #23407a; page-break-after: avoid; }
  h3.added { border-left: 4px solid #4a5cf0; padding-left: 8px; }
  div.note { background: #f4f7fd; border-left: 4px solid #8aa1d6; padding: 6px 10px; margin: 4px 0 14px; font-size: 9.6pt; page-break-inside: auto; }
  div.note p { margin: 4px 0; }
  table { border-collapse: collapse; width: 100%; margin: 8px 0; font-size: 8.6pt; page-break-inside: auto; }
  tr { page-break-inside: avoid; }
  th, td { border: 1px solid #9aa4b5; padding: 3px 5px; vertical-align: top; text-align: left; }
  th { background: #e8edf7; }
  code { font-family: Consolas, monospace; font-size: 8.8pt; background: #f2f4f8; padding: 0 2px; }
  pre.code { background: #f6f8fa; border: 1px solid #d0d7de; padding: 8px; font-size: 7.8pt; white-space: pre-wrap; page-break-inside: avoid; }
  pre.code code { background: none; }
  figure { margin: 10px 0; text-align: center; page-break-inside: avoid; }
  figure.shot img { max-width: 100%; max-height: 235mm; border: none; box-shadow: none; }
  figure.diagram svg { max-width: 100%; height: auto; }
  pre.mermaid { background: none; border: none; text-align: center; }
  figcaption { font-size: 8.5pt; color: #555; margin-top: 3px; }
  blockquote { border-left: 3px solid #c8cfdb; margin: 6px 0; padding: 2px 10px; color: #333; }
  a { color: #1d4ed8; text-decoration: none; word-break: break-all; }
  #toc h1 { page-break-before: always; }
  #toc ol { list-style: none; padding-left: 0; }
  #toc li.l1 { font-weight: bold; margin-top: 6px; }
  #toc li.l2 { padding-left: 18px; font-size: 9.5pt; }
</style></head><body>${body}
<script src="${pathToFileURL(join(HERE, 'node_modules/mermaid/dist/mermaid.min.js')).href}"></script>
<script>
  // contents: every section (h1) and subsection (h2)
  const list = document.getElementById('toc-list'); let n = 0;
  document.querySelectorAll('section.doc h1, section.doc h2').forEach((h) => {
    h.id = 'h' + (++n);
    const li = document.createElement('li'); li.className = h.tagName === 'H1' ? 'l1' : 'l2';
    const a = document.createElement('a'); a.href = '#' + h.id; a.textContent = h.textContent; li.appendChild(a); list.appendChild(li);
  });
  window.__errors = [];
  mermaid.initialize({ startOnLoad: false, theme: 'neutral', securityLevel: 'loose', flowchart: { htmlLabels: true }, themeVariables: { fontSize: '14px' } });
  mermaid.run({ querySelector: 'pre.mermaid', suppressErrors: true, postRenderCallback: () => {} })
    .catch((e) => window.__errors.push(String(e))).finally(() => { window.__done = true; });
</script></body></html>`;
writeFileSync(join(OUT, 'report.html'), html);

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(pathToFileURL(join(OUT, 'report.html')).href, { waitUntil: 'load', timeout: 180_000 });
await page.waitForFunction(() => window.__done === true, null, { timeout: 180_000 });
const problems = await page.evaluate(() => [...document.querySelectorAll('pre.mermaid')].filter((p) => !p.querySelector('svg') || p.textContent.includes('Syntax error')).length);
const broken = await page.evaluate(() => [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => decodeURIComponent(i.src)));
const counts = await page.evaluate(() => ({ images: document.images.length, diagrams: document.querySelectorAll('pre.mermaid svg, figure.diagram > svg').length }));
await page.pdf({
  path: join(OUT, `${NAME}.pdf`), format: 'A4', printBackground: true, preferCSSPageSize: true,
  displayHeaderFooter: true, headerTemplate: '<span></span>',
  footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#777">SE3002 Software Quality Engineering, Final Project: Atlas CMMS, Requests to Work Orders. Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
});
await browser.close();
console.log(`PDF: ${join(OUT, `${NAME}.pdf`)}`);
console.log(`images ${counts.images}, rendered diagrams ${counts.diagrams}, diagram errors ${problems}, broken images ${broken.length}`);
for (const b of broken) console.log('  broken:', b);
const errs = problems || broken.length;
if (errs) process.exit(1);
