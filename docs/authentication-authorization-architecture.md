# Authentication and Authorization Architecture

**Status:** Proposed
**Scope:** Security milestone 1 for Potential
**Decision owner:** Project maintainer
**Last updated:** 2026-11-28

## Current security baseline

Potential currently has workspace data relationships and workspace-integrity checks, but it does **not** have verified user identity or authorization. Server functions accept workspace identifiers from client input. These identifiers must not be treated as proof of access.

Do not use real candidate or interview data until authentication, authorization, and operational controls are in place.

## Goals

- Verify identity on the server for every protected request.
- Derive the actor/user ID from a trusted authentication session, never from client-submitted input.
- Require workspace membership before any workspace-scoped operation.
- Enforce role-based permissions for privileged actions.
- Scope resource lookups and mutations by both resource ID and authorized workspace.
- Fail closed when identity, membership, or workspace context cannot be verified.
- Add automated tests for unauthenticated, cross-workspace, and privilege-escalation cases.

## Selected provider

**Clerk** is selected for milestone 1. The server integration is isolated behind the application auth adapter. A future provider change should only require replacing that adapter and its session middleware.

## Target architecture

1. **Authentication adapter** — verifies the session and returns a minimal application identity: provider subject, user ID, and verified email where available.
2. **Authorization service** — resolves membership for the requested workspace and checks permissions.
3. **Server-function guard** — protected server functions call the auth guard before executing domain logic.
4. **Workspace context** — the server derives authorized workspace IDs from the authenticated identity and membership records; client input is only a requested resource/context, never authority.
5. **Scoped repositories** — reads and writes require workspace-scoped predicates. Avoid global `findById(id)` for sensitive resources when a workspace context is available.
6. **Audit events** — security-sensitive actions should be logged with actor, workspace, action, resource, and timestamp without recording candidate/interview content.

## Data model changes expected

- Add an application user identity record linked to the provider's stable subject.
- Add a unique user ID to workspace membership; do not rely on mutable email as the authorization key.
- Preserve workspace membership roles: OWNER, ADMIN, INTERVIEWER.
- Define permissions explicitly and test them. Suggested initial policy:
  - OWNER: all workspace administration and data operations.
  - ADMIN: member management and workspace data operations, except ownership transfer/deletion.
  - INTERVIEWER: read workspace roles/candidates/interviews and create/update interview evidence according to product policy; no membership or workspace administration.
- Define membership invitation and removal flows separately from authentication.

## Security requirements

- Protected routes and server functions return an unauthenticated/unauthorized response without exposing data.
- Membership checks happen server-side on every operation; UI hiding is not a security control.
- Never accept actor ID, role, or membership status from client payloads.
- Avoid leaking whether a resource exists in another workspace; use a consistent not-found/forbidden strategy.
- All mutations validate input and check permissions before database writes.
- No secrets or provider credentials are committed to the repository.
- Session/cookie settings must be secure for the deployment environment.
- Add rate limiting and abuse controls to sign-in, invitations, and AI endpoints before production.
- Candidate and interview data needs a documented retention/deletion policy.

## Implementation sequence

### Milestone 1 — Authentication foundation (PR #4)
- Add Clerk server middleware and CSRF protection for server functions.
- Add provider-isolated identity adapter and typed authenticated identity.
- Add the local User model keyed by provider + provider subject; email remains optional profile metadata.
- Add sign-in/sign-up routes and a protected application entry point.
- Test missing/invalid sessions and authenticated identity mapping.

### Milestone 2 — Workspace membership (next PR)
- Link WorkspaceMember to User by stable internal user ID.
- Create first-user/workspace bootstrap flow.
- Replace default shared workspace resolution.
- Add invitation flow with safe token handling and expiry.
- Test membership and role assignment.

### Milestone 3 — Authorization
- Centralize permission policy and server-function guard.
- Replace client-supplied workspace authority with server-derived context.
- Scope candidate, role, interview, report, evidence, review, and transcript operations.
- Test cross-workspace IDOR attempts and role escalation.

### Milestone 4 — Security hardening
- Audit logging for sensitive actions.
- Rate limiting, abuse controls, secret management, and deployment headers.
- Data retention/deletion controls and privacy review.
- Dependency and security scanning in CI.
- Threat model review before real-data pilot.

## Acceptance criteria

- The server verifies identity through Clerk before allowing entry to the protected app route.
- The application identity is based on the provider's stable subject, never email or client-supplied identity.
- Missing/invalid sessions fail closed.
- Provider credentials remain server-side and are not committed.
- Remaining limitations are documented clearly without implying workspace authorization is complete.

## Known limitations after PR #4

This milestone does **not** implement workspace membership, ownership, ADMIN/INTERVIEWER permissions, user/workspace provisioning, workspace-scoped repository access, audit logging, rate limiting, or a full IDOR defence. Existing workspace server functions still accept workspace identifiers and are not yet protected by membership checks. Do not use real candidate or interview data until the authorization milestone has replaced those paths with server-derived membership context and tests every sensitive operation.
