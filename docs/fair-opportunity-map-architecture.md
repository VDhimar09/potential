\# Fair Opportunity Map — Architecture and Design

\*\*Status:\*\* Proposed — architecture agreed, implementation pending

\*\*Product:\*\* Potential

\*\*Scope:\*\* Fair Opportunity Map for structured interviews

\---

\## 1. Purpose

The Fair Opportunity Map makes interview opportunities visible and traceable.

It records:

\- Which competencies an interview was designed to assess.

\- Which opportunities were documented as offered to the candidate.

\- Which interview turns were associated with those opportunities.

\- Which evidence was accepted following human review.

\- When opportunities or evidence reviews were corrected or withdrawn.

The purpose is to improve transparency and accountability in structured interviews.

\### Product principle

The Fair Opportunity Map is an evidence and opportunity record, not an automated fairness judgement.

It must not:

\- Generate a fairness score for candidates or interviewers.

\- Infer that an opportunity was offered merely because a competency appears in a role blueprint.

\- Treat missing records as proof that an opportunity was not offered.

\- Automatically judge candidate suitability.

\- Use AI-generated conclusions as substitutes for human review.

The system records what happened and what was documented. It does not claim to know more than the evidence supports.

\## 2. Source of truth

The existing persisted interview model remains the foundation.

The relationship is:

`Interview → InterviewTurn → Evidence → EvidenceReview`

The immutable `Interview.blueprintSnapshot` provides the competency definitions that applied when the interview was created.

The Fair Opportunity Map extends this model with explicit opportunity records and an auditable event history.

It must not introduce a second, competing source of truth for interview evidence.

\### Relevant data

| Data | Purpose |

|---|---|

| Interview | Owns the interview lifecycle and workspace |

| Blueprint snapshot | Preserves the competencies and questions relevant at interview creation |

| InterviewTurn | Stores the interview conversation |

| Evidence | Stores extracted evidence associated with a turn |

| EvidenceReview | Stores the current human review decision |

| EvidenceReviewEvent | Preserves the history of review decisions |

| InterviewCompetencyOpportunity | Records a documented opportunity |

| InterviewCompetencyOpportunityEvent | Preserves opportunity lifecycle history |

`EvidenceGapAnalysis` and `FollowUpSuggestion` provide supporting context. They do not independently determine opportunity status.

\## 3. Opportunity model

Introduce `InterviewCompetencyOpportunity`.

An opportunity represents a documented chance for a candidate to demonstrate a particular competency.

It should include:

\- A stable identifier.

\- `interviewId`.

\- `workspaceId`.

\- Competency identifier or exact competency value.

\- The relevant question or prompt.

\- Optional `interviewTurnId`.

\- Creation timestamp.

\- Server-derived actor membership and user identity.

\- Optional replacement relationship for corrections.

The competency and question must be captured from the interview's immutable blueprint context.

The competency must exist in the interview's blueprint snapshot.

An opportunity must never be silently reassigned to a different interview or competency.

\### Turn association

An opportunity may initially exist without a linked interview turn.

When a relevant turn is identified, an explicit event records the association.

The linked turn must belong to the same interview and workspace.

This must be enforced by both service validation and database constraints.

\## 4. Opportunity lifecycle and audit events

Opportunity history is append-only.

Introduce `InterviewCompetencyOpportunityEvent`.

Supported event types:

\- `RECORDED`

\- `TURN\_LINKED`

\- `TURN\_UNLINKED`

\- `EXPLANATION\_SET`

\- `RETRACTED`

Events record:

\- Opportunity identifier.

\- Interview and workspace identifiers.

\- Event type.

\- Server-derived actor identity and membership.

\- Timestamp.

\- Relevant event payload.

\- Optional superseded event reference.

\- Optional replacement opportunity reference for retraction.

\### Retraction and replacement

Retraction applies to an opportunity, not to an Evidence record.

A retraction event contains:

`replacementOpportunityId?: string`

\- `null` means the opportunity was withdrawn without replacement.

\- A non-null value identifies a replacement opportunity.

\- The replacement must belong to the same interview and workspace.

\- An opportunity cannot replace itself.

The original opportunity and its events are never updated or deleted.

When replacing an opportunity, the retraction and replacement creation must happen in the same database transaction.

Replacement chains must remain linear. Branching replacement histories are not permitted.

Evidence remains independent source material. Evidence removal or correction is handled through the human review process, not opportunity retraction.

\### Event transition rules

\- `TURN\_UNLINKED` may supersede a previous `TURN\_LINKED`.

\- `EXPLANATION\_SET` may supersede an earlier explanation event.

\- A retracted opportunity cannot be reactivated.

\- No further lifecycle events may be appended after retraction.

\- A replacement is a new opportunity with its own event history.

Database constraints and triggers must enforce the relevant lifecycle rules, not just application-level validation.

\## 5. Deterministic opportunity status

The map must use deterministic rules rather than AI-generated scoring.

For each competency:

| Status | Meaning |

|---|---|

| `EVIDENCE\_CAPTURED` | At least one associated evidence item has an accepted or edited human review |

| `OPPORTUNITY\_OFFERED` | No accepted evidence exists, but an active documented opportunity exists |

| `NO\_DOCUMENTED\_OPPORTUNITY` | No accepted evidence and no active documented opportunity were found in the record. This describes missing documentation, not proof that an opportunity was never offered. |

These statuses are calculated from persisted records.

\### Evidence acceptance

Evidence counts as accepted when its current human review decision is:

\- Accepted.

\- Edited and accepted.

The following do not count as accepted evidence:

\- Pending evidence.

\- Evidence without a review.

\- Removed evidence.

Evidence competency association follows this chain:

`Evidence.competency → InterviewTurn.interviewId → Interview.blueprintSnapshot.competencies`

The competency must exactly match a competency in the immutable blueprint snapshot.

Evidence writes must validate AI-returned competency values against that snapshot.

\### Important distinction

An accepted evidence item does not automatically prove that an explicit opportunity was documented.

Therefore, the report must expose separate fields:

\- `effectiveStatus`

\- `hasDocumentedOpportunity`

\- `hasAcceptedEvidence`

When accepted evidence exists without an explicit opportunity mapping, the report must show that no explicit opportunity mapping was recorded.

The system must not invent an opportunity record retrospectively.

\### Historical interviews

The model must persist an explicit, immutable interview-level availability marker such as `opportunityTrackingAvailableAtCreation`.

The server sets this marker from the Fair Opportunity Map's deployment availability at interview creation, independently of whether any opportunity records happen to exist for that interview.

- If the marker is `true`, missing opportunity records are documentation gaps and the interview may report `NO\_DOCUMENTED\_OPPORTUNITY`.
- If the marker is `false`, the interview was created before reliable opportunity tracking was available, and the report must show `OPPORTUNITY\_RECORD\_UNAVAILABLE`.

The absence of opportunity records alone must never determine whether an interview is historical or classify it as `NO\_DOCUMENTED\_OPPORTUNITY`.

An approved migration may initialize the marker for existing interviews as `false` only when they are known to predate Fair Opportunity Map availability; it must not infer availability from record presence or absence.

No automatic historical backfill is permitted.

\## 6. Human evidence review and audit history

`EvidenceReview` remains the current review projection.

Introduce `EvidenceReviewEvent` as the immutable history of review decisions.

Review actions include:

\- Accept.

\- Edit.

\- Remove.

\- Add or update a review note.

Every review event must include:

\- Evidence identifier.

\- Interview and workspace identifiers.

\- Actor user and membership identifiers.

\- Action.

\- Relevant review payload.

\- Timestamp.

The current `EvidenceReview` projection and its corresponding audit event must be updated atomically.

A review change must never succeed without its audit event.

\### Controlled review mutation

Application code must not directly update or delete `EvidenceReview`.

Review mutations must go through one controlled PostgreSQL procedure.

The server derives the actor user and membership identifiers exclusively from the authenticated `requireWorkspaceContext()` result; they must not be accepted as client-provided authority values.

The procedure accepts those server-derived identifiers only as values to validate and it rechecks that the membership belongs to both the authenticated user and the specified workspace.

A mismatch, foreign-workspace resource, inactive membership, or unauthorized actor must fail the operation.

The procedure must:

1\. Validate the workspace context.

2\. Validate the evidence belongs to the specified interview and workspace.

3\. Validate the actor's membership and authorization against the server-derived user and membership identities.

4\. Claim or validate the idempotency key.

5\. Lock the relevant evidence or existing review row.

6\. Apply the review mutation.

7\. Append the corresponding audit event.

8\. Commit both changes in one transaction.

The procedure must be owned by `potential\_migrate` or a dedicated migration-owned database role, not by `potential\_app` or a runtime application role.

It must execute with `SECURITY DEFINER`, run with a fixed, non-writable `search\_path` (for example a migration-controlled private schema plus `pg\_catalog`), and qualify every referenced object explicitly.

The procedure owner may hold only the specific privileges required to update `EvidenceReview`, insert `EvidenceReviewEvent`, and persist review idempotency state; it must not grant runtime roles broad table access.

Only `potential\_review\_mutator` should receive `EXECUTE` on the controlled review procedure.

`potential\_app` must not receive `EXECUTE`, direct update/delete privileges on `EvidenceReview`, or privileges to update/delete `EvidenceReviewEvent`.

Application runtime database use must go through server authorization and call this procedure only through a dedicated mutation credential or explicitly controlled role transition; it must not be able to change the procedure actor identity or invoke arbitrary SQL under the procedure owner's privileges.

The procedure must validate the supplied actor and workspace identities itself, so the runtime role cannot impersonate another user by changing procedure arguments.

\## 7. Workspace authorization and actor identity

All Fair Opportunity Map operations require authenticated, membership-backed workspace context.

Use the existing `requireWorkspaceContext()` approach.

The server must derive:

\- User identity.

\- Workspace identity.

\- Membership identity.

\- Actor permissions.

Never trust client-supplied values for these fields.

Every read and mutation must be scoped to the authorized workspace.

Foreign-workspace resources must not be exposed through IDs or error messages.

\### Database relationships

Use composite relationships to enforce workspace boundaries.

Required relationships include:

\- Workspace-bound interview identity.

\- Workspace-bound membership and actor identity.

\- Opportunity-to-interview ownership.

\- Opportunity-event-to-opportunity ownership.

\- Opportunity-event-to-turn ownership.

\- Evidence-review-event-to-interview and evidence ownership.

The workspace membership relationship should use the composite identity:

`\[id, workspaceId, userId]`

The relevant unique constraints must exist before they are referenced by foreign keys.

Database integrity and application authorization are both required. Neither replaces the other.

\## 8. Append-only audit protection

Audit history must be append-only at both application and database levels.

For opportunity and review audit tables:

\- Runtime credentials may read and insert events.

\- Runtime credentials must not update or delete events.

\- Foreign keys must not cascade-delete audit history.

\- Database triggers must reject updates and deletes.

\- Runtime credentials must not have TRUNCATE or DDL privileges.

\- Retention or deletion must use a separate privileged, explicitly logged process.

Use `RESTRICT` for audit-related deletion and update relationships where required.

A normal application operation must never erase historical audit records.

\## 9. Database roles and permissions

Use separate database responsibilities.

| Role | Responsibility |

|---|---|

| `potential\_app` | Ordinary application reads and writes |

| `potential\_review\_mutator` | Non-login role permitted to execute the controlled review procedure |

| `potential\_audit\_writer` | Restricted audit event insertion |

| `potential\_migrate` | Schema migrations and database DDL |

\### Permission boundaries

`potential\_app` must not have direct update or delete privileges on `EvidenceReview`, `EXECUTE` on the controlled review procedure, or direct insert/update/delete privileges on review audit events.

`potential\_review\_mutator` must not expose arbitrary table updates. It should be restricted to `EXECUTE` on the approved review procedure and have no direct DML privileges on application or audit tables.

`potential\_audit\_writer` may insert and read permitted audit events but must not update or delete them.

Audit-event insertion is also permitted only through that restricted writer role or the migration-owned `SECURITY DEFINER` procedure.

Both paths remain protected by append-only triggers; neither runtime role may bypass those triggers or alter audit history.

`potential\_migrate` is reserved for deployment and migration operations.

The application runtime must use a restricted runtime credential, separate from migration credentials.

Local development and CI must respect the distinction between migration and runtime roles.

Row-Level Security may be added as defence in depth, but it does not replace workspace-scoped repository queries or server-side authorization.

\## 10. Concurrency and idempotency

Review mutations must be transactionally safe.

The database operation must:

1\. Begin a transaction.

2\. Validate workspace, evidence and actor authorization.

3\. Claim or validate the idempotency key.

4\. Lock the evidence or existing review row using `SELECT ... FOR UPDATE`.

5\. Upsert `EvidenceReview` using its unique `evidenceId`.

6\. Append the corresponding audit event.

7\. Persist the idempotency response.

8\. Commit once.

\### Idempotency storage

Introduce `EvidenceReviewIdempotency`.

Required fields:

\- `workspaceId`

\- `actorUserId`

\- `idempotencyKey`

\- `evidenceId`

\- `operation`

\- `requestHash`

\- Response snapshot or status.

\- Creation timestamp.

Enforce uniqueness on:

`(workspaceId, actorUserId, idempotencyKey)`

Behaviour:

\- Same key and same workspace, actor, evidence, operation and request hash: return the stored result.

\- Same key with different content or operation: return a conflict.

\- Concurrent requests using the same key must be serialized by the database uniqueness constraint and transaction.

Retain idempotency records for at least 30 days.

Expiry and purge must be handled outside ordinary runtime credentials.

\## 11. Migration and legacy data

Migrations must be additive and safe.

Do not:

\- Infer user identity from email.

\- Backfill historical opportunity records.

\- Rewrite historical interview evidence.

\- Delete existing interview or workspace data.

\- Change historical blueprint snapshots.

Existing interviews without opportunity records must remain valid.

The absence of an opportunity record means the opportunity history is unavailable, not that the candidate was denied an opportunity.

Before applying migrations, validate:

\- Prisma schema and SQL migration consistency.

\- Composite foreign keys and unique constraints.

\- Database trigger behaviour.

\- Runtime and migration permissions.

\- Transaction and rollback behaviour.

No production migration should be applied as part of this documentation PR.

\## 12. Testing strategy

\### Deterministic status tests

Verify:

\- Accepted evidence produces `EVIDENCE\_CAPTURED`.

\- Edited and accepted evidence produces `EVIDENCE\_CAPTURED`.

\- Active opportunity without accepted evidence produces `OPPORTUNITY\_OFFERED`.

\- No accepted evidence or active opportunity produces `NO\_DOCUMENTED\_OPPORTUNITY` for an interview whose opportunity tracking was available. Historical or unavailable-tracking interviews produce `OPPORTUNITY\_RECORD\_UNAVAILABLE` instead.

\- Retracted opportunities do not count as active.

\- Accepted evidence without an explicit opportunity mapping remains distinguishable.

\- Historical interviews show `OPPORTUNITY\_RECORD\_UNAVAILABLE`.

\### Opportunity lifecycle tests

Verify:

\- Opportunity creation.

\- Valid turn linking and unlinking.

\- Explanation changes.

\- Retraction without replacement.

\- Retraction with replacement.

\- Replacement must belong to the same interview and workspace.

\- No replacement branching.

\- No events after retraction.

\- Append-only enforcement.

\### Evidence review tests

Verify:

\- Accepted, edited, removed and pending decisions.

\- Review projection and event insertion are atomic.

\- Concurrent review mutations.

\- Idempotent retries.

\- Conflicting idempotency keys.

\- Unauthorized review mutations.

\### Security tests

Verify:

\- Cross-workspace interview access is rejected.

\- Cross-workspace turn association is rejected.

\- Cross-workspace evidence review is rejected.

\- Actor membership must belong to the same workspace.

\- Client-supplied workspace and actor identifiers cannot override server context.

\- Database permissions prevent direct audit and review mutation.

\### Integration tests

Use PostgreSQL rather than relying exclusively on mocks for:

\- Composite foreign keys.

\- Trigger enforcement.

\- Transaction rollback.

\- Concurrent bootstrap and review operations.

\- Database role permissions.

\- Stored procedure execution.

\## 13. Implementation sequence

The Fair Opportunity Map should not be implemented before the underlying security and persistence boundaries are ready.

\### Phase 3A — AI endpoint authorization

\- Protect Role Planner and Interview AI endpoints.

\- Require authenticated, membership-backed workspace context before provider invocation.

\- Ensure unauthorized requests cannot invoke OpenAI.

\- Protect the evidence playground and related public endpoints.

\### Phase 3B — Persisted-resource workspace authorization

\- Add workspace-aware access to interview turns.

\- Scope evidence repositories.

\- Scope gap analysis and follow-up repositories.

\- Scope evidence review repositories.

\- Validate interview ancestry for every persisted resource.

\- Add cross-workspace isolation tests.

\### Phase 3C — PostgreSQL integration and security

\- Test workspace bootstrap concurrency.

\- Test transaction rollback.

\- Validate database permissions.

\- Validate audit triggers and composite constraints.

\- Test review procedure and idempotency behaviour.

\### Phase 4 — Fair Opportunity Map foundation

\- Add opportunity models and event history.

\- Add deterministic status calculation.

\- Add human opportunity recording.

\- Add workspace-scoped server operations.

\- Add audit and lifecycle tests.

\### Phase 5 — Product experience

\- Integrate opportunity capture into live interview workflows.

\- Display opportunity and evidence status in interview reports.

\- Show historical record availability clearly.

\- Support human corrections with traceable explanations.

\---

\## 14. Acceptance principles

The Fair Opportunity Map is ready for release only when:

1\. Opportunity records are explicit and traceable.

2\. Statuses are deterministic and explainable.

3\. Human evidence decisions are preserved.

4\. Audit history cannot be silently changed or deleted.

5\. All operations are workspace-authorized.

6\. Database constraints enforce ownership and relationship integrity.

7\. Concurrent operations are safe and idempotent.

8\. Historical data is not misrepresented.

9\. AI does not independently determine fairness or candidate suitability.

\*\*Final principle:\*\* Potential should make interview evidence and opportunities more transparent without pretending that incomplete records tell the whole story.
