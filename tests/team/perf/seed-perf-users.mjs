// Section 5: adds one Requester account per simulated k6 user to the seeded company.
// Each simulated user signs in as its own requester, as real requesters would. One shared account would
// hit the API's per-user rate limit (100 requests a minute) and measure the limiter, not the operation.
// Requesters are free seats, so this does not touch the 5-paid-user cap.
// Usage (after tests/team/env/reset.mjs): node tests/team/perf/seed-perf-users.mjs
// Owner: Muhammad Aun.
import { fileURLToPath } from 'node:url';
import { call, signIn, USERS, PASSWORD } from '../env/seed.mjs';

export const PERF_USERS = Array.from({ length: 5 }, (_, i) => `perf.requester${i + 1}@se3002.test`);

export async function seedPerfUsers() {
  const adminToken = await signIn(USERS.admin.email);
  const roles = await call('GET', '/roles', adminToken);
  const requesterRole = roles.body.find((r) => r.code === 'REQUESTER').id;
  for (const [i, email] of PERF_USERS.entries()) {
    const inv = await call('POST', '/users/invite', adminToken, { role: { id: requesterRole }, emails: [email], disableSendingEmail: true });
    if (inv.status !== 200) throw new Error(`invite ${email}: ${inv.status} ${JSON.stringify(inv.body)}`);
    const s = await call('POST', '/auth/signup', null, {
      email, password: PASSWORD, firstName: 'Perf', lastName: `Requester${i + 1}`, phone: '0000000000', role: { id: requesterRole },
    });
    if (s.status !== 200) throw new Error(`sign-up ${email}: ${s.status} ${JSON.stringify(s.body)}`);
  }
  console.log(`Added ${PERF_USERS.length} requesters for k6: ${PERF_USERS.join(', ')}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await seedPerfUsers();
