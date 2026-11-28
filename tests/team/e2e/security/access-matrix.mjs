// Section 4: access matrix for the two workflows (W1 submit, W2 approve/reject).
// "expected" comes from the business rules and role permissions (BR-1; Helper.java role definitions;
// Request.canBeViewedBy/canBeEditedBy). The Playwright checks in tests/security-access.spec.mjs observe
// each decision through the application and record the result.
// Owner: Muhammad Aun.
export const ROLES = {
  requester: 'Requester (requester1, requester2)',
  admin: 'Admin (admin)',
  limitedAdmin: 'Limited Admin (limited.admin)',
};

// One row per action. allow = the role may do it; own = only on requests the user created; deny = never.
export const MATRIX = [
  { action: 'Submit a request (W1)', route: 'POST /api/requests', requester: 'allow', admin: 'allow', limitedAdmin: 'deny', checks: ['AC-01'] },
  { action: 'List requests', route: 'POST /api/requests/search', requester: 'own', admin: 'allow', limitedAdmin: 'allow', checks: ['AC-04'] },
  { action: 'View a request', route: 'GET /api/requests/{id}', requester: 'own', admin: 'allow', limitedAdmin: 'allow', checks: ['AC-04'] },
  { action: 'Edit a pending request', route: 'PATCH /api/requests/{id}', requester: 'own', admin: 'allow', limitedAdmin: 'allow', checks: ['AC-05'] },
  { action: 'Approve a request (W2)', route: 'PATCH /api/requests/{id}/approve', requester: 'deny', admin: 'allow', limitedAdmin: 'allow', checks: ['AC-02', 'AC-06'] },
  { action: 'Reject a request with feedback (W2)', route: 'PATCH /api/requests/{id}/cancel?reason=', requester: 'deny', admin: 'allow', limitedAdmin: 'allow', checks: ['AC-03', 'AC-07'] },
  { action: 'Any of the above without signing in', route: 'all /api/requests routes', requester: 'deny', admin: 'deny', limitedAdmin: 'deny', checks: ['AC-08'] },
];
