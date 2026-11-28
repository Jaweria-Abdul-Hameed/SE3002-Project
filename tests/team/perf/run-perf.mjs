// Section 5: runs the k6 workload on POST /api/requests twice at 1 simulated user and twice at 5, each
// run on the same build, machine and starting data:
//   reset (tests/team/env/reset.mjs: empty database, seeded company and users) -> add the k6 requesters
//   -> k6 run (10 s ramp-up, 70 s measured at the target number of users).
// Output, per run, in $PERF_OUT/vus<N>-run<R>/ (default docs/evidence/perf):
//   stdout.txt          k6's console output (end-of-test summary, thresholds)
//   raw.json.gz         every data point k6 recorded (k6 --out json)
//   k6-summary.json     k6's summary data;  summary-steady.json  the measured (steady) phase only
// plus environment.json (build, machine, tools) and results.json / results.md (the comparison table).
// Usage (repo root, app running): node tests/team/perf/run-perf.mjs      (about 12 minutes)
// Owner: Muhammad Aun.
import { execSync, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = resolve(process.env.PERF_OUT ?? join(REPO, 'docs/evidence/perf'));
const K6 = process.env.K6 ?? 'k6';
const WORKLOADS = [1, 5];
const RUNS = [1, 2];
const sh = (cmd) => { try { return execSync(cmd, { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
mkdirSync(OUT, { recursive: true });

const environment = {
  date: new Date().toISOString(),
  build: {
    gitCommit: sh('git rev-parse HEAD'),
    apiImage: sh('docker inspect --format "{{.Image}}" atlas-cmms-backend'),
    frontendImage: sh('docker inspect --format "{{.Image}}" atlas-cmms-frontend'),
    database: sh('docker inspect --format "{{.Config.Image}}" atlas_db'),
  },
  machine: {
    os: `${os.type()} ${os.release()} (${os.platform()} ${os.arch()})`,
    cpu: os.cpus()[0]?.model, logicalCores: os.cpus().length,
    ramGiB: +(os.totalmem() / 2 ** 30).toFixed(1),
    dockerServer: sh('docker version --format "{{.Server.Version}}"'),
    dockerMemoryGiB: +(Number(sh('docker info --format "{{.MemTotal}}"') ?? 0) / 2 ** 30).toFixed(1),
    dockerCpus: Number(sh('docker info --format "{{.NCPU}}"')),
  },
  tools: { k6: sh(`${K6} version`), node: process.version },
  workload: { operation: 'POST /api/requests (W1 submit)', rampSeconds: 10, holdSeconds: 70, thinkSeconds: 1, startingData: 'reset + seed (tests/team/env/reset.mjs) + 5 k6 requesters, before every run' },
};
writeFileSync(join(OUT, 'environment.json'), JSON.stringify(environment, null, 2) + '\n');

const results = [];
for (const vus of WORKLOADS) {
  for (const run of RUNS) {
    const dir = join(OUT, `vus${vus}-run${run}`);
    mkdirSync(dir, { recursive: true });
    console.log(`\n=== ${vus} VU, run ${run}: reset, seed, k6 ===`);
    execSync('node tests/team/env/reset.mjs', { cwd: REPO, stdio: 'inherit' });
    // A fresh process each time: the reset restarts nginx, so pooled keep-alive connections would be stale.
    execSync('node tests/team/perf/seed-perf-users.mjs', { cwd: REPO, stdio: 'inherit' });
    let stdout;
    let exitCode = 0;
    try {
      stdout = execFileSync(K6, ['run', '-e', `VUS=${vus}`, '-e', `OUT=${dir}`, '--out', `json=${join(dir, 'raw.json.gz')}`,
        join(REPO, 'tests/team/perf/submit-request.k6.js')], { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
    } catch (e) {
      stdout = e.stdout; exitCode = e.status; // k6 exits 99 when a threshold fails; the run is still recorded
    }
    writeFileSync(join(dir, 'stdout.txt'), stdout);
    const s = JSON.parse(readFileSync(join(dir, 'summary-steady.json'), 'utf8'));
    results.push({ workload: `${vus} VU`, run, ...s, k6ExitCode: exitCode, meetsLimits: Object.values(s.thresholds).every((t) => Object.values(t).every(Boolean)) });
    console.log(stdout.split('\n').filter((l) => l.startsWith('steady phase')).join('\n'));
  }
}

writeFileSync(join(OUT, 'results.json'), JSON.stringify(results, null, 2) + '\n');
const row = (r) => `| ${r.workload} | ${r.run} | ${r.requests} | ${r.requestsPerSecond.toFixed(2)} | ${r.p95Ms.toFixed(1)} | ≤ ${r.p95LimitMs} | ${r.failedPercent.toFixed(2)} % | < 1 % | ${r.meetsLimits ? 'yes' : '**no**'} |`;
writeFileSync(join(OUT, 'results.md'), [
  `Measured phase: ${environment.workload.holdSeconds} s at the target number of users (after a ${environment.workload.rampSeconds} s ramp-up).`, '',
  '| Workload | Run | Requests | Requests/s | p95 (ms) | p95 limit | Unexpected failures | Failure limit | Within limits |',
  '|---|---|---|---|---|---|---|---|---|', ...results.map(row), ''].join('\n'));
console.log('\n' + readFileSync(join(OUT, 'results.md'), 'utf8'));
if (results.some((r) => !r.meetsLimits)) process.exit(1);
