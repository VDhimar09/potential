# Potential

> Evidence Intelligence for Fairer Hiring

![CI](https://github.com/VDhimar09/potential/actions/workflows/ci.yml/badge.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6)
![React](https://img.shields.io/badge/React-19-61DAFB)
![OpenAI](https://img.shields.io/badge/OpenAI-Responses_API-412991)
![License](https://img.shields.io/badge/License-MIT-green)

Potential helps interviewers collect trustworthy, explainable evidence about candidate capability. It is designed to support more evidence-based and explainable hiring practices while keeping judgement with people.

![Potential home workspace](assets/screenshots/home.jpg)

## Why this project?

Interviews generate a large amount of unstructured information. Important evidence can be lost, interpreted inconsistently, or become difficult to trace back to what a candidate actually said. Potential is built around evidence quality and traceability rather than candidate scoring.

## What Potential does not do

Potential does not:

- score candidates
- rank candidates
- compare candidates against one another
- recommend hire or reject decisions
- infer personality, emotion, sentiment, or protected characteristics
- replace interviewer judgement

It is not an AI interviewer, recruiter, ATS, or automated decision-maker.

## Product workflow

```mermaid
flowchart TD
    A[Role Planner] --> B[Interview Blueprint]
    B --> C[Live Interview Workspace]
    C --> D[Evidence Extraction]
    D --> E[Evidence Reasoning]
    E --> F[Evidence Gap Analysis]
    F --> G[Adaptive Follow-up]
    G --> H[Evidence Report]
    H --> I[Human Evidence Review]
```

### Role Planner

The Role Planner converts a role or job description into a draft interview blueprint containing:

- competencies
- key responsibilities
- interview objectives
- evidence guidance describing what to listen for

The blueprint is guidance for evidence collection, not a ranked candidate profile or a question script.

### Live Interview Workspace

The application includes workspace-backed foundations for roles, candidates, and interviews. The current workspace supports draft, scheduled, in-progress, completed, reviewed, and archived states. The signed-off v0.9 design introduces an explicit evidence-review lifecycle before final completion:

`Draft → In Progress → Evidence Ready → Under Review → Completed`

Those v0.9 `Evidence Ready` and `Under Review` database states are not yet implemented. The live console supports an interview transcript/conversation journey and runs the evidence pipeline as responses are submitted.

The current live evidence session is held in the client-side interview store. Persisting the complete interview record is part of the v0.9 work described below.

### Evidence Intelligence

For each submitted response, the pipeline can:

- extract evidence as an exact quote with reasoning
- describe evidence strength as strong, moderate, or weak
- identify evidence gaps as missing or partial
- suggest an adaptive follow-up grounded in the current gap
- trace evidence back to the interview question, response, and turn

Evidence strength and coverage are descriptive evidence states, not candidate scores.

### Explainable Evidence Report

The report organizes existing structured inputs into a human-readable view with:

- competency-level evidence
- coverage marked strong, partial, or missing
- evidence sources and traceability
- remaining gaps
- suggested follow-ups
- a human-readable overall summary

`composeEvidenceReport` is deterministic. It does not make new LLM calls; it composes the blueprint, interview turns, extracted evidence, gap analysis, and follow-up history it receives.

### Human Evidence Review

The report UI supports an interviewer explicitly accepting evidence, editing an evidence quote, removing evidence, restoring evidence, and adding interviewer notes. Review state is currently client-side draft state. Persistent human review storage is part of the v0.9 real interview work and should not be confused with a fully persisted implementation today.

## Design principles

- Evidence over scores
- Explainability over black-box decisions
- Human judgement stays with humans
- Trace every claim back to interview evidence
- Deterministic reporting where possible
- AI assists analysis, not decision-making
- Preserve historical interview context

The longer product and responsible-AI rationale is documented in [`docs/manifesto.md`](docs/manifesto.md), [`docs/interview-philosophy.md`](docs/interview-philosophy.md), [`docs/ai-charter.md`](docs/ai-charter.md), and [`docs/responsible-ai.md`](docs/responsible-ai.md).

## Current routes

The implemented application surfaces include:

- `/app` — workspace dashboard
- `/app/roles` and `/app/roles/new` — role list and Role Planner flow
- `/app/roles/:id` — role detail
- `/app/candidates` and `/app/candidates/:id` — candidate list and detail
- `/app/interviews` and `/app/interviews/:id` — interview list and detail
- `/app/interviews/console` — live interview workspace
- `/app/reports` — report list
- `/app/reports/:id/evidence` — canonical explainable Evidence Report and review route
- `/app/reports/:id` — legacy report route
- `/app/journey/:id` — candidate interview journey view; not yet a fully persisted historical record
- `/playground/evidence` — internal evidence-engine playground; no auth or persistence

## Architecture

Potential separates UI concerns, persistence, AI orchestration, and domain logic:

```mermaid
flowchart LR
    UI[Routes and UI] --> Services[Server services]
    Services --> Repositories[Repositories]
    Repositories --> Prisma[Prisma client]
    Prisma --> PostgreSQL[(PostgreSQL)]
    Services --> AI[AI services]
    AI --> OpenAI[OpenAI Responses API]
    Services --> Domain[Shared typed contracts]
    Domain --> Composer[Deterministic report composition]
```

- **Routes/UI:** TanStack Router routes and React components provide the workspace, interview, report, journey, and planner experiences.
- **Services:** Server functions validate inputs and own the application boundary for workspace, role, candidate, interview, and AI operations.
- **Repositories:** Database access is isolated under `src/db/repositories`; routes do not call Prisma directly.
- **Persistence:** Prisma 7 with the PostgreSQL driver adapter currently persists `Workspace`, `WorkspaceMember`, `Role`, `Candidate`, and `Interview` records.
- **Domain models:** TypeScript models describe blueprints, turns, evidence, gaps, follow-ups, reports, journeys, and review state as shared typed contracts consumed by services and report composition.
- **Report composition:** The deterministic report composer consumes domain data and makes no new model call; domain models do not depend on the report composer.
- **Pipeline isolation:** Downstream AI stages consume validated structured outputs from preceding stages rather than unrestricted raw access to the conversation.

### AI architecture

AI calls are isolated behind server services and capability-specific modules:

```mermaid
flowchart TD
    Service[Server service] --> Engine[AI capability]
    Engine --> Schema[Zod schema]
    Engine --> Client[Injected client]
    Client --> API[OpenAI Responses API]
```

The current AI capabilities are Evidence Extraction, Evidence Gap Analysis, Adaptive Follow-up, and Role Planner. They run behind a server-side boundary and use structured outputs and Zod validation where supported by the implementation. Injected OpenAI-compatible clients and fake clients enable deterministic unit testing without network calls or API keys. Separate real-API evaluation tests cover selected engines. The interview service coordinates the extraction, gap, and follow-up stages; the UI does not call the OpenAI SDK directly. `/playground/evidence` is internal development tooling, not part of the production product.

## Technology stack

| Area              | Technology                                                                                                           |
| ----------------- | -------------------------------------------------------------------------------------------------------------------- |
| Frontend          | React 19, TypeScript, TanStack Start, TanStack Router, TanStack Query, Tailwind CSS v4, shadcn/ui, Radix UI, Zustand |
| AI                | OpenAI Responses API, Structured Outputs, Zod                                                                        |
| Persistence       | PostgreSQL, Prisma 7, `@prisma/adapter-pg`, `pg`                                                                     |
| Testing           | Vitest, fake-client unit tests, gated real-API evaluation tests                                                      |
| Build and runtime | Vite, Nitro, Cloudflare-oriented deployment configuration                                                            |
| Tooling           | npm, ESLint, Prettier                                                                                                |

## Current status

### Implemented

- Core hiring domain
- Role Planner
- Live Interview Workspace foundation
- Evidence extraction pipeline
- Evidence gap analysis
- Adaptive follow-ups
- Explainable Evidence Report
- Evidence traceability
- Human review UI
- Workspace persistence foundation

### In progress — v0.9

The design and implementation work for real interview sessions is tracked in [`docs/v0.9-real-interview-sessions.md`](docs/v0.9-real-interview-sessions.md). The remaining persistence work includes:

- real interview session persistence
- persisting interview turns
- persisting extracted evidence
- persisting evidence-gap snapshots
- persisting follow-up suggestions
- persisting human evidence review
- role blueprint persistence
- interview blueprint snapshots
- connecting the Evidence Report to persisted interview data

The v0.9 design keeps the Evidence Report generated on demand rather than stored as a separate report record. The intended stored inputs are:

- interview turns
- extracted evidence
- evidence gap-analysis snapshots
- follow-up suggestions
- human review state
- the role blueprint
- an immutable interview blueprint snapshot

The role blueprint remains editable at the role level, while each interview stores an immutable blueprint snapshot so historical interviews retain the interpretation used when they were created. The report is regenerated deterministically from these structured inputs.

### Planned

- Authentication
- Organisation/workspace membership
- Production deployment
- Multi-interview workflows
- Future organisation-specific hiring frameworks and RAG capability

Future functionality is not described as implemented here.

## Repository state

No application version is declared in `package.json`; the changelog currently uses an `Unreleased` section. The v0.9 real interview session design is documented in [`docs/v0.9-real-interview-sessions.md`](docs/v0.9-real-interview-sessions.md).

## Development

```bash
npm install
npm run dev
```

Useful checks:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

The application expects the repository's PostgreSQL and OpenAI environment configuration when using persistence or live AI calls. See [`CONTRIBUTING.md`](CONTRIBUTING.md) for contribution guidance.

## License

MIT — see [`LICENSE`](LICENSE).
