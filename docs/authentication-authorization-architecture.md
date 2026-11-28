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

## Recommended provider

**Recommendation: Clerk** for the first implementation, subject to the maintainer confirming the provider.

Rationale:
- Managed sign-in/session infrastructure avoids building password and session security ourselves.
- Supports email-based sign-in and account lifecycle features.
- Provides server-side session verification and a user identity API.
- Allows the application to keep its own workspace membership and authorization model.

Provider integration must be isolated behind an application auth module so that domain services do not depend directly on provider-specific SDK details.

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

### Milestone 1 — Authentication foundation
- Confirm provider.
- Add provider SDK and server-side session verification.
- Add auth adapter and typed identity.
- Add sign-in/sign-out routes and protected app shell.
- Add tests for missing/invalid session and identity mapping.

### Milestone 2 — Workspace membership
- Add User model and membership foreign key.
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
- Rate limiting, CSRF/session review, secret management, and deployment headers.
- Data retention/deletion controls and privacy review.
- Dependency and security scanning in CI.
- Threat model review before real-data pilot.

## Acceptance criteria

- Anonymous requests cannot access protected workspace data or perform mutations.
- A user cannot access another workspace by changing IDs in a request.
- A user cannot elevate their role by changing payloads.
- All workspace-scoped service/server-function paths have a consistent authorization guard.
- Tests cover unauthenticated, non-member, member, and role-based scenarios.
- Documentation clearly states remaining limitations and does not imply production readiness.

## Known limitations

This document is a design/roadmap only. It does not implement authentication, authorization, invitations, audit logging, rate limiting, or production security controls.
