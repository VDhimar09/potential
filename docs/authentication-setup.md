# Authentication setup (Clerk)

Potential uses Clerk for managed authentication. The integration is isolated behind `src/lib/auth`; application code should depend on `AuthenticatedUser`, not Clerk SDK types.

## Required environment variables

Configure these in your local environment and deployment secret manager. Do not commit values:

- `VITE_CLERK_PUBLISHABLE_KEY` — Clerk publishable key (public client configuration).
- `CLERK_SECRET_KEY` — Clerk secret key (server only).
- `DATABASE_URL` — existing Prisma/PostgreSQL connection.

Create a Clerk application and copy its development keys from the Clerk dashboard into your untracked local environment file. Use production keys only in the production secret manager.

## Routes

- `/sign-in` and nested paths — Clerk sign-in UI.
- `/sign-up` and nested paths — Clerk account creation UI.
- `/app` — verifies the session server-side and redirects visitors without a verified session to sign-in.
- The top-right account control provides Clerk's sign-out flow.

Clerk middleware verifies the session for server requests. The application adapter maps the verified Clerk subject to `AuthenticatedUser.providerUserId`; the server then upserts a local `User` record using the unique `(authProvider, providerUserId)` key. Email and display name are nullable metadata and are not identity keys.

Do not accept user IDs, roles, workspace IDs, or email addresses in request payloads as identity or authorization claims.

## Failure behaviour

Clerk middleware and server helpers require both Clerk environment variables. Missing or invalid provider configuration must fail closed; do not add a development bypass or mock identity. Do not log tokens, cookies, or raw provider errors. The application does not create a parallel session cookie; Clerk manages its session-cookie lifecycle.

## Security status and next milestone

This PR establishes provider session verification, local identity persistence, and the signed-in application entry point. It does **not** implement workspace membership, role-based permissions, user/workspace provisioning, or workspace-scoped repository access. Existing workspace server functions still accept workspace identifiers and must not be treated as protected by this route-level gate. Do not use real candidate or interview data until the authorization milestone replaces those paths with server-derived membership context and tests every sensitive operation.
