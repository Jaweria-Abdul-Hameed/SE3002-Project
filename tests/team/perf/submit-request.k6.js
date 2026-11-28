// Section 5: workload on one operation of W1, "submit a maintenance request" (POST /api/requests).
// One script for both workloads; VUS chooses the number of simulated users (1 or 5).
//
// Shape: ramp up for RAMP seconds, then hold VUS users for HOLD seconds (>= 60 s measured).
// Only requests in the hold phase are tagged phase=steady and measured against the limits.
// Each simulated user signs in once (setup) as its own requester and then, in a loop, submits a request
// and waits THINK seconds, like a person filling in the form again.
//
// Limits (set before the runs; reasons in docs/section-5-performance-and-recovery.md):
//   VUS=1: p95 <= 300 ms,  unexpected failures < 1 %
//   VUS=5: p95 <= 500 ms,  unexpected failures < 1 %
// "Unexpected failure" = any response other than 200 (including 429 and 5xx) or a failed check.
//
// Usage: k6 run -e VUS=5 tests/team/perf/submit-request.k6.js   (env BASE_URL, RAMP, HOLD, THINK, OUT optional)
// Owner: Muhammad Aun.
import http from 'k6/http';
import { check, sleep } from 'k6';
import exec from 'k6/execution';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.1.0/index.js';

const BASE = __ENV.BASE_URL || 'http://localhost:3000/api';
const VUS = Number(__ENV.VUS || 1);
const RAMP = Number(__ENV.RAMP || 10);
const HOLD = Number(__ENV.HOLD || 70);
const THINK = Number(__ENV.THINK || 1);
const P95_LIMIT = Number(__ENV.P95_LIMIT || (VUS === 1 ? 300 : 500));
const PASSWORD = 'Se3002-Test-Pass!';
const USERS = [1, 2, 3, 4, 5].map((i) => `perf.requester${i}@se3002.test`);

http.setResponseCallback(http.expectedStatuses(200));

export const options = {
  scenarios: {
    submit: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [{ duration: `${RAMP}s`, target: VUS }, { duration: `${HOLD}s`, target: VUS }],
      gracefulRampDown: '5s',
    },
  },
  thresholds: {
    'http_req_duration{phase:steady}': [`p(95)<=${P95_LIMIT}`],
    'http_req_failed{phase:steady}': ['rate<0.01'],
    'checks{phase:steady}': ['rate>=0.99'],
    'http_reqs{phase:steady}': ['count>0'],
  },
  summaryTrendStats: ['min', 'med', 'avg', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

export function setup() {
  const tokens = USERS.slice(0, Math.max(VUS, 1)).map((email) => {
    const r = http.post(`${BASE}/auth/signin`, JSON.stringify({ email, password: PASSWORD, type: 'client' }),
      { headers: { 'Content-Type': 'application/json' }, tags: { phase: 'setup' } });
    if (r.status !== 200) exec.test.abort(`sign-in failed for ${email}: ${r.status} ${r.body}`);
    return r.json('accessToken');
  });
  return { tokens, startedAt: Date.now() };
}

export default function (data) {
  const token = data.tokens[(exec.vu.idInTest - 1) % data.tokens.length];
  const phase = (Date.now() - data.startedAt) / 1000 >= RAMP ? 'steady' : 'rampup';
  const body = JSON.stringify({
    title: `k6 VU${exec.vu.idInTest} #${exec.vu.iterationInScenario} leaking tap`,
    description: 'Load test request',
    priority: 'LOW',
  });
  const r = http.post(`${BASE}/requests`, body, {
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    tags: { phase, name: 'POST /api/requests' },
  });
  check(r, {
    'status 200': (res) => res.status === 200,
    'stored as pending': (res) => res.status === 200 && res.json('cancelled') === false && !res.json('workOrder'),
  }, { phase });
  sleep(THINK);
}

export function handleSummary(data) {
  delete data.setup_data; // holds the sign-in tokens: never written to the evidence files
  const m = (name) => data.metrics[name]?.values ?? {};
  const steady = {
    vus: VUS,
    rampSeconds: RAMP,
    holdSeconds: HOLD,
    thinkSeconds: THINK,
    p95LimitMs: P95_LIMIT,
    failureLimitPercent: 1,
    requests: m('http_reqs{phase:steady}').count ?? 0,
    requestsPerSecond: (m('http_reqs{phase:steady}').count ?? 0) / HOLD,
    p95Ms: m('http_req_duration{phase:steady}')['p(95)'],
    medianMs: m('http_req_duration{phase:steady}').med,
    maxMs: m('http_req_duration{phase:steady}').max,
    failedPercent: 100 * (m('http_req_failed{phase:steady}').rate ?? 0),
    checksPassedPercent: 100 * (m('checks{phase:steady}').rate ?? 0),
    thresholds: Object.fromEntries(Object.entries(data.metrics).filter(([, v]) => v.thresholds)
      .map(([k, v]) => [k, Object.fromEntries(Object.entries(v.thresholds).map(([t, r]) => [t, r.ok]))])),
  };
  const out = {};
  if (__ENV.OUT) {
    out[`${__ENV.OUT}/summary-steady.json`] = JSON.stringify(steady, null, 2) + '\n';
    out[`${__ENV.OUT}/k6-summary.json`] = JSON.stringify(data, null, 2) + '\n';
  }
  out.stdout = textSummary(data, { indent: ' ', enableColors: false }) + `\nsteady phase (${HOLD}s at ${VUS} VU): ${steady.requests} requests, ${steady.requestsPerSecond.toFixed(2)} req/s, `
    + `p95 ${steady.p95Ms?.toFixed(1)} ms (limit ${P95_LIMIT}), failed ${steady.failedPercent.toFixed(2)} % (limit < 1 %)\n`;
  return out;
}
