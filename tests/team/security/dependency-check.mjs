// Section 4: open-source dependency audit with OWASP Dependency-Check (Docker image).
// Scans what is actually shipped:
//   - the API's Spring Boot JAR (every library inside BOOT-INF/lib is unpacked and checked);
//   - the frontend's package.json + package-lock.json (Node package and npm audit analyzers).
// The JAR comes from api/target (CI) or, if absent, from the running API container (local).
// Output: $DC_OUT (default docs/evidence/security/dependency-check):
//   dependency-check-report.html / .json  - the tool's own reports
//   packages-checked.csv                  - every dependency in the report (JARs, vulnerable npm packages)
//   npm-packages-checked.csv              - every npm package and version in the lock file (all sent to npm audit)
//   summary.json                          - vulnerable components with CVE ids, severity and CVSS
// Vulnerability data: NVD's official JSON 2.0 data feeds (one file per year, no API key needed; the first
// download takes about 3 minutes), cached in the Docker volume se3002-dc-data. With NVD_API_KEY set, the NVD
// API is used instead. (Dependency-Check 13.0.0 fails against the NVD API without a key: "Invalid API Key,
// length of 0".)
// Usage (repo root): node tests/team/security/dependency-check.mjs
// Owner: Muhammad Aun.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, copyFileSync, readFileSync, writeFileSync, readdirSync, rmSync, chmodSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const IMAGE = process.env.DC_IMAGE ?? 'owasp/dependency-check:13.0.0';
const OUT = resolve(process.env.DC_OUT ?? join(REPO, 'docs/evidence/security/dependency-check'));
const INPUT = join(REPO, 'tests/team/security/.dc-input');
const docker = (args, opts = {}) => execFileSync('docker', args, { stdio: 'inherit', ...opts });

rmSync(INPUT, { recursive: true, force: true });
mkdirSync(join(INPUT, 'frontend'), { recursive: true });
mkdirSync(OUT, { recursive: true });
chmodSync(OUT, 0o777); // the container runs as its own user (uid 1000), not the CI runner's

const built = existsSync(join(REPO, 'api/target'))
  ? readdirSync(join(REPO, 'api/target')).find((f) => /\.jar$/.test(f) && !/original|sources|plain/.test(f))
  : null;
if (built) copyFileSync(join(REPO, 'api/target', built), join(INPUT, 'atlas-api.jar'));
else docker(['cp', `${process.env.API_CONTAINER ?? 'atlas-cmms-backend'}:/app/my-spring-boot-app.jar`, join(INPUT, 'atlas-api.jar')]);
for (const f of ['package.json', 'package-lock.json']) copyFileSync(join(REPO, 'frontend', f), join(INPUT, 'frontend', f));

const args = ['run', '--rm',
  '-v', `${INPUT}:/src:ro`,
  '-v', 'se3002-dc-data:/usr/share/dependency-check/data',
  '-v', `${OUT}:/report`,
  IMAGE,
  '--scan', '/src', '--project', 'SE3002 Atlas CMMS',
  '--format', 'HTML', '--format', 'JSON', '--prettyPrint', '--out', '/report',
  // OSS Index now needs an account and Maven Central rate-limits CI; libraries are identified from the
  // pom.properties inside each JAR instead.
  '--disableOssIndex', '--disableCentral'];
const NVD_FEED = 'https://nvd.nist.gov/feeds/json/cve/2.0/nvdcve-2.0-{0}.json.gz';
if (process.env.NVD_API_KEY) args.push('--nvdApiKey', process.env.NVD_API_KEY);
else args.push('--nvdDatafeed', NVD_FEED);
docker(args);

// ---- summary ------------------------------------------------------------------------------------
const report = JSON.parse(readFileSync(join(OUT, 'dependency-check-report.json'), 'utf8'));
const pkgName = (d) => (d.packages?.[0]?.id ?? d.fileName);
const rows = report.dependencies.map((d) => ({
  package: pkgName(d),
  file: d.fileName,
  ecosystem: d.packages?.[0]?.id?.split(':')[1]?.split('/')[0] ?? (d.fileName.endsWith('.jar') ? 'maven' : 'other'),
  cves: (d.vulnerabilities ?? []).length,
}));
writeFileSync(join(OUT, 'packages-checked.csv'),
  'package,file,ecosystem,vulnerabilities\n' + rows.map((r) => [r.package, r.file, r.ecosystem, r.cves].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n') + '\n');

// The npm audit analyzer sends the whole lock file, but the report lists only vulnerable npm packages, so the
// full list of npm packages and versions checked is written from the lock file itself.
const lock = JSON.parse(readFileSync(join(REPO, 'frontend/package-lock.json'), 'utf8'));
const npmRows = Object.entries(lock.packages ?? {}).filter(([k]) => k.startsWith('node_modules/') || k.includes('/node_modules/'))
  .map(([k, v]) => ({ name: k.slice(k.lastIndexOf('node_modules/') + 13), path: k, version: v.version, dev: Boolean(v.dev) }));
writeFileSync(join(OUT, 'npm-packages-checked.csv'),
  'package,version,dev_only,lock_path\n' + npmRows.map((r) => [r.name, r.version, r.dev, r.path].map((v) => `"${String(v)}"`).join(',')).join('\n') + '\n');

const sevRank ={ CRITICAL: 4, HIGH: 3, MEDIUM: 2, MODERATE: 2, LOW: 1 };
const score = (v) => v.cvssv3?.baseScore ?? v.cvssv4?.baseScore ?? v.cvssv2?.score ?? null;
const vulnerable = report.dependencies.filter((d) => d.vulnerabilities?.length).map((d) => {
  const vulns = d.vulnerabilities.map((v) => ({ id: v.name, severity: (v.severity ?? '').toUpperCase(), cvss: score(v), source: v.source }))
    .sort((a, b) => (sevRank[b.severity] ?? 0) - (sevRank[a.severity] ?? 0) || (b.cvss ?? 0) - (a.cvss ?? 0));
  return { package: pkgName(d), file: d.fileName, highest: vulns[0].severity, count: vulns.length, vulnerabilities: vulns };
}).sort((a, b) => (sevRank[b.highest] ?? 0) - (sevRank[a.highest] ?? 0) || b.count - a.count);
const bySeverity = {};
for (const d of vulnerable) for (const v of d.vulnerabilities) bySeverity[v.severity] = (bySeverity[v.severity] ?? 0) + 1;
const summary = {
  tool: `OWASP Dependency-Check ${report.scanInfo?.engineVersion ?? ''}`.trim(),
  image: IMAGE,
  reportDate: report.projectInfo?.reportDate,
  vulnerabilityData: process.env.NVD_API_KEY ? 'NVD API (key)' : `NVD JSON 2.0 data feeds (${NVD_FEED})`,
  dependenciesScanned: report.dependencies.length,
  npmPackagesInLockFile: npmRows.length,
  vulnerableDependencies: vulnerable.length,
  vulnerabilitiesBySeverity: bySeverity,
  vulnerable,
};
writeFileSync(join(OUT, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
rmSync(INPUT, { recursive: true, force: true });
console.log(`${summary.tool}: ${summary.dependenciesScanned} dependencies scanned, ${summary.vulnerableDependencies} with known vulnerabilities`, bySeverity);
for (const d of vulnerable.slice(0, 15)) console.log(`  ${d.highest.padEnd(8)} ${String(d.count).padStart(3)}  ${d.package}`);
