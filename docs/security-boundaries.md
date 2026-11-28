# Security boundaries

## Current protection

Interview creation now verifies that the selected role and candidate belong to the workspace supplied for the interview. This prevents creating a cross-workspace relationship by mixing IDs from different workspaces.

## Important limitation

This check is **not authentication or authorization**. The application currently has no authenticated user identity or session provider, and some server functions accept resource IDs directly. A caller who can reach the application may still be able to request resources by ID.

Do not treat the current demo workspace model as suitable for production candidate data.

## Next security milestones

1. Choose and configure an authentication provider; do not trust client-supplied user IDs or email addresses.
2. Derive the actor identity server-side from the verified session.
3. Require workspace membership and role-based permission checks in server functions.
4. Scope reads, updates, and deletes by both resource ID and authorized workspace.
5. Add tests for unauthorized access, cross-workspace ID substitution, privilege escalation, and unauthenticated requests.
6. Review candidate-data retention, audit logging, and deployment secrets before production.

## Decision

This first security slice adds relational workspace-integrity validation for interview creation. Full authentication and authorization are intentionally not claimed or implemented until a real identity provider is selected and configured.
