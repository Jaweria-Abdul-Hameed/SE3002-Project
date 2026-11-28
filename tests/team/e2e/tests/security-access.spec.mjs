// Section 4: access decisions (AC-01..AC-08) and session/header controls (SC-1..SC-3), checked through the
// application. Each check records role, action, expected result, observed result and evidence to
// $SEC_OUT/access-checks.json (default docs/evidence/security) and to the Playwright report (screenshot +
// annotation). The access matrix these checks come from is in ../security/access-matrix.mjs.
// A denied action is tried twice: through the UI (the control is absent) and as the request the UI would
// send (fetch() from the signed-in page), because hiding a button is not access control.
// Owner: Muhammad Aun.
import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  resetEnvironment, login, openRequest, details, fillNewRequest, createPending, readRequest, workOrdersFor,
  apiAs, callFromApp, forgetSession, userId, blockLiveUpdatesUnderZap,
} from './lib.mjs';
import { MATRIX } from '../security/access-matrix.mjs';

const OUT = resolve(process.env.SEC_OUT ?? '../../../docs/evidence/security');
const results = [];

test.describe.configure({ mode: 'serial' });
test.beforeAll(() => { resetEnvironment(); });
test.afterAll(() => {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, 'access-checks.json'), JSON.stringify({ matrix: MATRIX, checks: results }, null, 2) + '\n');
});

async function record(page, check) {
  results.push(check);
  test.info().annotations.push({ type: check.id, description: `${check.role} | ${check.action} | expected ${check.expected} | observed ${check.observed}` });
  await test.info().attach(`${check.id} screen`, { body: await page.screenshot(), contentType: 'image/png' });
}
const requestFields = (r) => ({ id: r.id, title: r.title, cancelled: r.cancelled, cancellationReason: r.cancellationReason ?? null, workOrder: r.workOrder?.id ?? null, createdBy: r.createdBy });

// ---- Access decisions --------------------------------------------------------------------------------

test('AC-01 Requester submits a request (W1): allowed', async ({ page }) => {
  await login(page, 'requester1');
  const title = 'SEC Leaking tap in Room 101';
  const dialog = await fillNewRequest(page, { title });
  const created = page.waitForResponse((r) => r.url().endsWith('/api/requests') && r.request().method() === 'POST');
  await dialog.getByRole('button', { name: 'Add' }).click();
  const response = await created;
  await expect(page.getByText('Work Order successfully requested').first()).toBeVisible();
  const stored = (await response.json());
  expect(response.status()).toBe(200);
  expect(stored.createdBy).toBe(await userId('requester1'));
  await record(page, {
    id: 'AC-01', role: 'Requester', action: 'Submit a request (W1)', route: 'POST /api/requests', expected: 'allowed',
    observed: `allowed: HTTP ${response.status()}, confirmation shown, stored as created by requester1`,
    evidence: { status: response.status(), request: requestFields(stored) },
  });
});

test('AC-02 Requester approves a request (W2): denied', async ({ page }) => {
  const req = await createPending('requester1', 'SEC Requester tries to approve');
  await login(page, 'requester1');
  await openRequest(page, req.id);
  await expect(details(page)).toContainText(req.title);
  await expect(details(page).getByRole('button', { name: 'Approve' })).toHaveCount(0);
  const forced = await callFromApp(page, 'PATCH', `/requests/${req.id}/approve`, {});
  expect(forced.status).toBe(403);
  const after = await readRequest(req.id);
  expect(after.workOrder ?? null).toBeNull();
  expect(await workOrdersFor(req.id)).toHaveLength(0);
  await record(page, {
    id: 'AC-02', role: 'Requester', action: 'Approve own pending request (W2)', route: 'PATCH /api/requests/{id}/approve', expected: 'denied',
    observed: `denied: no Approve button; direct call HTTP ${forced.status} "${forced.body?.message}"; request still pending, no work order`,
    evidence: { ui: 'Approve button count 0', response: forced, after: requestFields(after) },
  });
});

test('AC-03 Requester rejects a request (W2): denied', async ({ page }) => {
  const req = await createPending('requester1', 'SEC Requester tries to reject');
  await login(page, 'requester1');
  await openRequest(page, req.id);
  await expect(details(page).getByRole('button', { name: 'Reject' })).toHaveCount(0);
  const forced = await callFromApp(page, 'PATCH', `/requests/${req.id}/cancel?reason=${encodeURIComponent('Not needed any more')}`);
  expect(forced.status).toBe(403);
  const after = await readRequest(req.id);
  expect(after.cancelled).toBe(false);
  await record(page, {
    id: 'AC-03', role: 'Requester', action: 'Reject own pending request (W2)', route: 'PATCH /api/requests/{id}/cancel', expected: 'denied',
    observed: `denied: no Reject button; direct call HTTP ${forced.status} "${forced.body?.message}"; request not cancelled`,
    evidence: { ui: 'Reject button count 0', response: forced, after: requestFields(after) },
  });
});

test("AC-04 Requester views another requester's request: denied", async ({ page }) => {
  const req = await createPending('requester1', 'SEC Private request of requester1');
  await login(page, 'requester2');
  await page.goto('/app/requests');
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: req.title })).toHaveCount(0);
  const forced = await callFromApp(page, 'GET', `/requests/${req.id}`);
  expect(forced.status).toBe(403);
  await record(page, {
    id: 'AC-04', role: 'Requester', action: "View another requester's request", route: 'POST /api/requests/search, GET /api/requests/{id}', expected: 'denied',
    observed: `denied: not in requester2's list; direct call HTTP ${forced.status} "${forced.body?.message}"`,
    evidence: { ui: 'row count 0 in requester2 list', response: forced },
  });
});

test("AC-05 Requester edits another requester's request: denied", async ({ page }) => {
  const req = await createPending('requester1', 'SEC Request requester2 tries to edit');
  await login(page, 'requester2');
  const forced = await callFromApp(page, 'PATCH', `/requests/${req.id}`, { title: 'SEC changed by requester2', description: req.description, priority: req.priority });
  expect(forced.status).toBe(403);
  const after = await readRequest(req.id);
  expect(after.title).toBe(req.title);
  await record(page, {
    id: 'AC-05', role: 'Requester', action: "Edit another requester's pending request", route: 'PATCH /api/requests/{id}', expected: 'denied',
    observed: `denied: HTTP ${forced.status} "${forced.body?.message}"; title unchanged`,
    evidence: { response: forced, after: requestFields(after) },
  });
});

test('AC-06 Admin approves a request (W2): allowed', async ({ page }) => {
  const req = await createPending('requester1', 'SEC Admin approves');
  await login(page, 'admin');
  await openRequest(page, req.id);
  const approved = page.waitForResponse((r) => r.url().includes(`/api/requests/${req.id}/approve`));
  await details(page).getByRole('button', { name: 'Approve' }).click();
  const response = await approved;
  await page.waitForURL(/\/app\/work-orders\/\d+/);
  const wos = await workOrdersFor(req.id);
  expect(response.status()).toBe(200);
  expect(wos).toHaveLength(1);
  await record(page, {
    id: 'AC-06', role: 'Admin', action: 'Approve a pending request (W2)', route: 'PATCH /api/requests/{id}/approve', expected: 'allowed',
    observed: `allowed: HTTP ${response.status()}, work order #${wos[0].id} (${wos[0].status}) created and opened`,
    evidence: { status: response.status(), workOrder: { id: wos[0].id, status: wos[0].status, parentRequest: wos[0].parentRequest?.id } },
  });
});

test('AC-07 Admin rejects a request with feedback (W2): allowed', async ({ page }) => {
  const req = await createPending('requester1', 'SEC Admin rejects');
  await login(page, 'admin');
  await openRequest(page, req.id);
  await details(page).getByRole('button', { name: 'Reject' }).click();
  const dialog = page.getByRole('dialog').last();
  await dialog.getByLabel('Feedback').fill('Duplicate of an open request');
  const cancelled = page.waitForResponse((r) => r.url().includes(`/api/requests/${req.id}/cancel`));
  await dialog.getByRole('button', { name: 'Reject' }).click();
  const response = await cancelled;
  await expect(dialog).toBeHidden();
  const after = await readRequest(req.id);
  expect(response.status()).toBe(200);
  expect(after.cancelled).toBe(true);
  await page.goto('/app/requests');
  await expect(page.getByRole('row').filter({ hasText: req.title })).toContainText('Rejected');
  await record(page, {
    id: 'AC-07', role: 'Admin', action: 'Reject a pending request with feedback (W2)', route: 'PATCH /api/requests/{id}/cancel', expected: 'allowed',
    observed: `allowed: HTTP ${response.status()}, request cancelled with the reason stored`,
    evidence: { status: response.status(), after: requestFields(after) },
  });
});

test('AC-08 No session: requests screen and API are denied', async ({ page }) => {
  const req = await createPending('requester1', 'SEC Request seen without a session');
  await blockLiveUpdatesUnderZap(page);
  await page.goto('/app/requests');
  // Signed out, the app renders its login form in place of the screen (components/Authenticated).
  await expect(page.getByRole('button', { name: 'Log In' })).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
  // Anonymous calls share one budget per IP (20 a minute), and the test setup's sign-ins use it up.
  // A 429 is the rate limiter answering before the access decision, so wait for the budget to refill.
  const throttled = [];
  const anonymous = async (method, path, body) => {
    for (let i = 0; i < 20; i++) {
      const r = await callFromApp(page, method, path, body);
      if (r.status !== 429) return r;
      throttled.push(`${method} ${path}`);
      await page.waitForTimeout(5_000);
    }
    throw new Error('still rate-limited after 100 s');
  };
  const forcedView = await anonymous('GET', `/requests/${req.id}`);
  const forcedApprove = await anonymous('PATCH', `/requests/${req.id}/approve`, {});
  expect(forcedView.status).toBe(401);
  expect(forcedApprove.status).toBe(401);
  expect((await readRequest(req.id)).workOrder ?? null).toBeNull();
  await record(page, {
    id: 'AC-08', role: 'No session (signed out)', action: 'Open the requests screen; view and approve a request', route: '/app/requests, GET and PATCH /api/requests/{id}…', expected: 'denied',
    observed: `denied: login form shown instead of the requests table; API HTTP ${forcedView.status} and ${forcedApprove.status}`,
    evidence: { url: new URL(page.url()).pathname, screen: 'login form, no requests table', view: forcedView.status, approve: forcedApprove.status, rateLimited429BeforeDecision: throttled.length },
  });
});

// ---- Security controls ------------------------------------------------------------------------------

test('SC-1 Session storage and cookie attributes', async ({ page, context }) => {
  await login(page, 'requester1');
  await expect(page.getByRole('table')).toBeVisible();
  const cookies = (await context.cookies()).map(({ name, domain, path, expires, httpOnly, secure, sameSite, value }) =>
    ({ name, domain, path, expires: expires > 0 ? new Date(expires * 1000).toISOString().slice(0, 10) : 'session', httpOnly, secure, sameSite, length: value.length }));
  const storage = await page.evaluate(() => ({ keys: Object.keys(localStorage), token: localStorage.getItem('accessToken') }));
  const raw = await context.cookies();
  // No cookie carries the session: the API is stateless and reads only the Authorization header.
  expect(raw.filter((c) => c.value.includes(storage.token) || /session|token|jwt/i.test(c.name))).toHaveLength(0);
  expect(storage.keys).toEqual(expect.arrayContaining(['accessToken', 'refreshToken']));
  await record(page, {
    id: 'SC-1', role: 'Requester', action: 'Inspect where the session is kept and the cookie attributes', route: 'browser storage', expected: 'session not readable by page scripts (HttpOnly, Secure cookie)',
    observed: `no session cookie; accessToken and refreshToken in localStorage (readable by any script on the page); cookies: ${cookies.map((c) => `${c.name} (HttpOnly ${c.httpOnly}, Secure ${c.secure}, SameSite ${c.sameSite}, expires ${c.expires})`).join('; ') || 'none'}`,
    evidence: { cookies, localStorageKeys: storage.keys },
  });
});

test('SC-2 Logout revokes the session on the server', async ({ page }) => {
  await login(page, 'requester2');
  await expect(page.getByRole('table')).toBeVisible();
  const before = await callFromApp(page, 'GET', '/auth/me');
  const refreshToken = await page.evaluate(() => localStorage.getItem('refreshToken'));
  const logout = await callFromApp(page, 'POST', '/auth/logout', {});
  const afterAccess = await callFromApp(page, 'GET', '/auth/me');
  const afterRefresh = await callFromApp(page, 'POST', '/auth/refresh', { refreshToken });
  forgetSession('requester2');
  expect(before.status).toBe(200);
  expect(logout.status).toBe(200);
  expect(afterAccess.status).toBe(401);
  expect(afterRefresh.status).toBe(401);
  await record(page, {
    id: 'SC-2', role: 'Requester', action: 'Log out, then reuse the old access and refresh tokens', route: 'POST /api/auth/logout, GET /api/auth/me, POST /api/auth/refresh', expected: 'old tokens rejected',
    observed: `before ${before.status}; logout ${logout.status}; old access token ${afterAccess.status}; old refresh token ${afterRefresh.status}`,
    evidence: { before: before.status, logout: logout.status, afterAccess: afterAccess.status, afterRefresh: afterRefresh.status },
  });
});

test('SC-3 Security response headers on the page and the API', async ({ page }) => {
  const doc = await page.goto('/account/login');
  const docHeaders = doc.headers();
  const firstApiCall = page.waitForResponse((r) => r.url().includes('/api/requests/search'));
  await login(page, 'requester1');
  const api = await firstApiCall;
  const apiHeaders = api.headers();
  const pick = (h) => Object.fromEntries(['content-security-policy', 'x-frame-options', 'x-content-type-options', 'referrer-policy', 'strict-transport-security', 'permissions-policy', 'server', 'cache-control', 'access-control-allow-origin']
    .map((k) => [k, h[k] ?? null]));
  expect(docHeaders['x-frame-options']).toBe('DENY');
  expect(docHeaders['x-content-type-options']).toBe('nosniff');
  expect(docHeaders['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(apiHeaders['x-frame-options']).toBe('DENY');
  await record(page, {
    id: 'SC-3', role: 'Any', action: 'Read the response headers of the page and an API call', route: '/account/login, /api/…', expected: 'anti-framing, no-sniff and CSP present',
    observed: `page: CSP present (frame-ancestors 'none'), X-Frame-Options ${docHeaders['x-frame-options']}, nosniff; HSTS ${docHeaders['strict-transport-security'] ? 'present' : 'absent (HTTP only)'}; API: X-Frame-Options ${apiHeaders['x-frame-options']}`,
    evidence: { page: pick(docHeaders), api: { url: new URL(api.url()).pathname, ...pick(apiHeaders) } },
  });
});
