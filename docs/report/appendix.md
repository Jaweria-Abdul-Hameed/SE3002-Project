# Appendix B — Repository, reproducibility and evidence

## B.1 What the repository contains

| Item the brief asks for | Where in the repository |
|---|---|
| Upstream reference and baseline commit | `tests/team/README.md`; Section 1 §1.1; tag `baseline-a3c7ce3` |
| Reproducible setup and reset | Section 1 §1.8; `docker-compose.source.yml`; `tests/team/env/reset.mjs` (empty database) and `seed.mjs` (fixed test data) |
| Runnable scripts and test data | `tests/team/` (`unit`, `api` with `generated/test-data.json`, `e2e`, `security`, `perf`, `sonar`, `defects`, `ci`, `pit-mutators`) |
| CI configuration | `.github/workflows/quality-gate.yml`; branch protection on `main` (required: `tests`, `sonarqube`, `system-tests`) |
| The documented change (fix PR) | PR #23 "Fix D1 (#6)": red run 46138875938, then green run 46139692562 |
| The blocked pull request | PR #24 "Simplify the approval permission check", kept open: "Merging is blocked" |
| Evidence | `docs/evidence/` (screenshots taken by the team, hand drawings, tool reports) |
| Report sources | `docs/*.md`; this PDF is built by `docs/report/build-report.mjs` |

## B.2 How to run everything

```bash
# start the system built from this repository's source, then reset and seed it
docker compose -f docker-compose.yml -f docker-compose.source.yml up -d --build
node tests/team/env/reset.mjs

mvn -f tests/team/pit-mutators/pom.xml install                      # custom PIT operators
mvn -f api/pom.xml -Pteam test jacoco:report                         # unit tests + coverage (EX-2)
node tests/team/ci/check-coverage.mjs api/target/site/jacoco/jacoco.xml
mvn -f api/pom.xml -Pteam org.pitest:pitest-maven:mutationCoverage   # mutation (EX-3)
mvn -f api/pom.xml -Pteam -Dtest=ApproveFailureRecoveryIT -Dsurefire.failIfNoSpecifiedTests=false test   # recovery
node tests/team/sonar/run-sonar.mjs                                   # SonarQube (local, port 9100)
cd tests/team/api && npm ci && npm run generate && npm test && node report/api-coverage.mjs
cd tests/team/e2e && npm ci && npx playwright install chromium && npx playwright test
node tests/team/security/zap-passive.mjs                              # ZAP passive + Playwright
node tests/team/security/dependency-check.mjs                         # OWASP Dependency-Check
node tests/team/perf/run-perf.mjs                                     # k6, 1 and 5 users, twice
```

## B.3 Tool versions

| Tool | Version |
|---|---|
| Java / Maven | Temurin 17; Maven 3.9 |
| Spring Boot (system under test) | 3.5.16 |
| JUnit 5, Mockito, Testcontainers | from Spring Boot 3.5.16; Testcontainers 1.19.3; PostgreSQL 16-alpine |
| JaCoCo | 0.8.12 |
| PIT (pitest-maven) | 1.30.2, with pitest-junit5-plugin 1.2.3 and our `se3002-pit-mutators` plugin |
| SonarQube | Community Build (Docker `sonarqube:community`), local and in CI |
| Node.js | 22 in CI; 26.13.1 locally |
| Playwright | 1.65.1 (Chromium) |
| axe-core | `@axe-core/playwright` 4.10.2 |
| Lighthouse | 12.8.2 (user flows via puppeteer-core) |
| OWASP ZAP | 2.17.0 (Docker `ghcr.io/zaproxy/zaproxy:stable`) |
| OWASP Dependency-Check | 13.0.0 (Docker), NVD JSON 2.0 data feeds |
| Grafana k6 OSS | v2.4.0 |
| Docker | Engine 29.9.3 (Docker Desktop, Windows 11) |
| GitHub Actions | `ubuntu-latest` runners |

## B.4 Evidence links

| Evidence | Link |
|---|---|
| Pull requests (13 merged, #24 blocked) | https://github.com/Jaweria-Abdul-Hameed/SE3002-Project/pulls?q=is%3Apr |
| Issues (defects D1–D6, weaknesses W1–W8) | https://github.com/Jaweria-Abdul-Hameed/SE3002-Project/issues?q=is%3Aissue |
| Fix PR, failing run (before) | https://github.com/Jaweria-Abdul-Hameed/SE3002-Project/actions/runs/46138875938 |
| Fix PR, passing run (after) | https://github.com/Jaweria-Abdul-Hameed/SE3002-Project/actions/runs/46139692562 |
| Blocked PR #24 and its failing run | https://github.com/Jaweria-Abdul-Hameed/SE3002-Project/pull/24 · run 46138902709 |
| Security CI run (ZAP, Dependency-Check, access checks) | https://github.com/Jaweria-Abdul-Hameed/SE3002-Project/actions/runs/46168048744 |
| Performance and recovery CI run | https://github.com/Jaweria-Abdul-Hameed/SE3002-Project/actions/runs/46177038639 |
| Final `main` run with deploy | https://github.com/Jaweria-Abdul-Hameed/SE3002-Project/actions/runs/46193986388 |
| Published API image (GHCR) | https://github.com/Jaweria-Abdul-Hameed?tab=packages |
| Branch protection | repository Settings → Branches → `main` (screenshots in §2.8) |

## B.5 Review by the team

Each member reviewed their own sections and commented on their pull requests from their own GitHub account,
and ticked their rows in the AI-use record (Appendix A).
