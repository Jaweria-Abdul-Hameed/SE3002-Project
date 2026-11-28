// Section 4: OWASP ZAP in passive mode while Playwright runs both workflows.
//  0. The live-notification channel /api/ws is blocked in the browser under ZAP (see tests/lib.mjs).
//  1. Starts ZAP (Docker, daemon, "safe" mode = no attacks) as a proxy on :8090.
//  2. Runs the W1/W2 use-case specs and the access checks with the browser going through ZAP.
//     The browser opens the app as http://host.docker.internal:3000 so that ZAP, inside Docker, can reach it.
//  3. Waits for the passive scanner to finish, then saves the evidence to $ZAP_OUT
//     (default docs/evidence/security/zap):
//       zap-report.html      ZAP's own report
//       zap-alerts.json      every alert instance
//       zap-summary.json     alerts grouped by rule, with risk, confidence, CWE, count, example URLs
//       observed-routes.json the attack surface seen: API method + route (ids replaced by {id}) + statuses
//       headers-and-cookies.json response headers of the page and the API, and every Set-Cookie seen
//  4. Confirms no spider or active scan ran, and stops ZAP (unless ZAP_KEEP=1).
// Usage (repo root, app running and seeded): node tests/team/security/zap-passive.mjs
// Owner: Muhammad Aun.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const IMAGE = process.env.ZAP_IMAGE ?? 'ghcr.io/zaproxy/zaproxy:stable';
const ZAP = process.env.ZAP_URL ?? 'http://localhost:8090';
const TARGET = process.env.ZAP_TARGET ?? 'http://host.docker.internal:3000';
const OUT = resolve(process.env.ZAP_OUT ?? join(REPO, 'docs/evidence/security/zap'));
const SPECS = (process.env.ZAP_SPECS ?? 'tests/uc1-submit-request.spec.mjs tests/uc2-approve-request.spec.mjs tests/uc3-reject-request.spec.mjs tests/security-access.spec.mjs').split(' ');
mkdirSync(OUT, { recursive: true });

const zap = async (path, params = {}, tries = 5) => {
  const url = `${ZAP}${path}?${new URLSearchParams(params)}`;
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`ZAP ${path}: HTTP ${r.status} ${await r.text()}`);
      return await (path.startsWith('/OTHER/') ? r.text() : r.json());
    } catch (e) {
      if (i >= tries) throw e;
      await sleep(3000); // ZAP can drop API connections while the passive scanner is busy
    }
  }
};

// ---- 1. start ZAP ------------------------------------------------------------------------------------
execFileSync('docker', ['rm', '-f', 'se3002-zap'], { stdio: 'ignore' });
execFileSync('docker', ['run', '-d', '--name', 'se3002-zap', '-p', '8090:8090', '--add-host', 'host.docker.internal:host-gateway',
  IMAGE, 'zap.sh', '-daemon', '-silent', '-host', '0.0.0.0', '-port', '8090',
  '-config', 'api.disablekey=true', '-config', 'api.addrs.addr.name=.*', '-config', 'api.addrs.addr.regex=true'], { stdio: 'inherit' });
let version;
for (let i = 0; i < 60 && !version; i++) {
  try { version = (await zap('/JSON/core/view/version/')).version; } catch { await sleep(3000); }
}
if (!version) throw new Error('ZAP did not start');
await zap('/JSON/core/action/setMode/', { mode: 'safe' });
await zap('/JSON/pscan/action/enableAllScanners/');
console.log(`ZAP ${version} running in safe mode (passive scan only) on ${ZAP}`);

// ---- 2. Playwright through ZAP ---------------------------------------------------------------------
const pw = spawnSync(`npx playwright test ${SPECS.join(' ')}`, {
  cwd: join(REPO, 'tests/team/e2e'), stdio: 'inherit', shell: true,
  env: { ...process.env, ZAP_PROXY: ZAP, BASE_URL_UI: TARGET, PW_REPORT_DIR: 'playwright-report-security' },
});

// ---- 3. collect ---------------------------------------------------------------------------------------
for (let i = 0; i < 300; i++) {
  if (Number((await zap('/JSON/pscan/view/recordsToScan/')).recordsToScan) === 0) break;
  await sleep(2000);
}
writeFileSync(join(OUT, 'zap-report.html'), await zap('/OTHER/core/other/htmlreport/'));

const alerts = [];
for (let start = 0; ; start += 500) {
  const page = (await zap('/JSON/core/view/alerts/', { baseurl: TARGET, start, count: 500 })).alerts;
  alerts.push(...page);
  if (page.length < 500) break;
}
writeFileSync(join(OUT, 'zap-alerts.json'), JSON.stringify(alerts, null, 2) + '\n');
const riskRank = { High: 3, Medium: 2, Low: 1, Informational: 0 };
const grouped = {};
for (const a of alerts) {
  const g = (grouped[a.pluginId + a.alert] ??= { pluginId: a.pluginId, alert: a.alert, risk: a.risk, confidence: a.confidence, cweid: a.cweid, count: 0, urls: new Set(), solution: a.solution });
  g.count++;
  g.urls.add(`${a.method} ${a.url.replace(TARGET, '')}`);
}
const rules = Object.values(grouped).map((g) => ({ ...g, examples: [...g.urls].slice(0, 5), urls: undefined }))
  .sort((a, b) => riskRank[b.risk] - riskRank[a.risk] || b.count - a.count);

// Messages: routes, statuses, headers and cookies.
const total = Number((await zap('/JSON/core/view/numberOfMessages/', { baseurl: TARGET })).numberOfMessages);
const routes = {};
const cookies = {};
let pageHeaders = null;
let apiHeaders = null;
const headerMap = (raw) => Object.fromEntries(raw.split('\r\n').slice(1).filter(Boolean).map((l) => [l.slice(0, l.indexOf(':')).toLowerCase(), l.slice(l.indexOf(':') + 1).trim()]));
for (let start = 0; start < total; start += 200) {
  for (const m of (await zap('/JSON/core/view/messages/', { baseurl: TARGET, start, count: 200 })).messages) {
    const [method, url] = m.requestHeader.split(' ');
    const status = m.responseHeader.split(/\r?\n/)[0].split(' ')[1];
    const u = new URL(url);
    for (const line of m.responseHeader.split('\r\n').filter((l) => /^set-cookie:/i.test(l))) {
      const [nv, ...attrs] = line.slice(11).trim().split(';').map((x) => x.trim());
      cookies[nv.split('=')[0]] = { path: u.pathname, attributes: attrs };
    }
    if (!pageHeaders && method === 'GET' && u.pathname.startsWith('/app/')) pageHeaders = headerMap(m.responseHeader);
    if (!u.pathname.startsWith('/api/')) continue;
    if (!status || status === '0') continue; // a node ZAP created without a response (cancelled or never sent)
    if (!apiHeaders && status === '200') apiHeaders = headerMap(m.responseHeader);
    const route = u.pathname.replace(/\/\d+(?=\/|$)/g, '/{id}') + (u.search ? '?' + [...u.searchParams.keys()].join('&') : '');
    const key = `${method} ${route}`;
    const r = (routes[key] ??= { method, route, count: 0, statuses: {} });
    r.count++;
    r.statuses[status] = (r.statuses[status] ?? 0) + 1;
  }
}
const observedRoutes = Object.values(routes).sort((a, b) => a.route.localeCompare(b.route) || a.method.localeCompare(b.method));
writeFileSync(join(OUT, 'observed-routes.json'), JSON.stringify(observedRoutes, null, 2) + '\n');
writeFileSync(join(OUT, 'headers-and-cookies.json'), JSON.stringify({ page: pageHeaders, api: apiHeaders, setCookies: cookies }, null, 2) + '\n');

// ---- 4. passive only, then stop --------------------------------------------------------------------------
const activeScans = (await zap('/JSON/ascan/view/scans/')).scans.length;
const spiderScans = (await zap('/JSON/spider/view/scans/')).scans.length;
const summary = {
  tool: `OWASP ZAP ${version}`, image: IMAGE, mode: 'safe (passive scan only)', activeScans, spiderScans,
  target: TARGET, specs: SPECS, playwrightExitCode: pw.status, messagesRecorded: total,
  alertsByRisk: Object.fromEntries(Object.keys(riskRank).map((k) => [k, rules.filter((r) => r.risk === k).length])),
  rules,
};
writeFileSync(join(OUT, 'zap-summary.json'), JSON.stringify(summary, null, 2) + '\n');
if (process.env.ZAP_KEEP !== '1') execFileSync('docker', ['rm', '-f', 'se3002-zap'], { stdio: 'ignore' });

console.log(`\n${summary.tool}: ${total} messages, ${observedRoutes.length} API routes, ${alerts.length} alert instances in ${rules.length} rules; active scans ${activeScans}, spider ${spiderScans}`);
for (const r of rules) console.log(`  ${r.risk.padEnd(13)} ${String(r.count).padStart(4)}  ${r.alert}`);
if (pw.status !== 0) { console.error(`Playwright exited with ${pw.status}`); process.exit(1); }
if (activeScans || spiderScans) { console.error('an active scan or spider ran: not passive'); process.exit(1); }
