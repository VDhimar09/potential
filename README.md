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

The application includes workspace-backed foundations for roles, candidates, and interviews. Interviews have a lifecycle including draft, scheduled, in-progress, completed, reviewed, and archived states. The live console supports an interview transcript/conversation journey and runs the evidence pipeline as responses are submitted.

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
- `/app/reports` and `/app/reports/:id` — report list and report view
- `/app/reports/:id/evidence` — evidence review UI
- `/app/journey/:id` — candidate interview journey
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
    Services --> Domain[Domain models]
    Domain --> Report[Deterministic report composer]
```

- **Routes/UI:** TanStack Router routes and React components provide the workspace, interview, report, journey, and planner experiences.
- **Services:** Server functions validate inputs and own the application boundary for workspace, role, candidate, interview, and AI operations.
- **Repositories:** Database access is isolated under `src/db/repositories`; routes do not call Prisma directly.
- **Persistence:** Prisma 7 with the PostgreSQL driver adapter currently persists `Workspace`, `WorkspaceMember`, `Role`, `Candidate`, and `Interview` records.
- **Domain models:** TypeScript models describe blueprints, turns, evidence, gaps, follow-ups, reports, journeys, and review state independently of UI components.
- **Report composition:** The evidence report is a deterministic composition of structured inputs and makes no new model call.

### AI architecture

AI calls are isolated behind server services and capability-specific modules:

```mermaid
flowchart TD
    Service[Server service] --> Engine[AI capability]
    Engine --> Schema[Zod schema]
    Engine --> Client[Injected client]
    Client --> API[OpenAI Responses API]
```

The current AI capabilities are Evidence Extraction, Evidence Gap Analysis, Adaptive Follow-up, and Role Planner. They use structured outputs and Zod validation where implemented, and accept injected OpenAI-compatible clients so orchestration can be tested without network calls or API keys. The interview service coordinates the extraction, gap, and follow-up stages; the UI does not call the OpenAI SDK directly.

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

The v0.9 design keeps the report generated on demand. Raw transcript data, time-sensitive AI outputs, and human review decisions are stored; the composed report is regenerated deterministically.

### Planned

- Authentication
- Organisation/workspace membership
- Production deployment
- Multi-interview workflows
- Future organisation-specific hiring frameworks and RAG capability

Future functionality is not described as implemented here.

## Repository state

No application version is declared in `package.json`; the changelog currently uses an `Unreleased` section. This README reflects the `main` branch at commit `2b73d7c` (`fix(ui): polish workspace navigation and report routing`) on 2026-09-16. The working tree also contains the uncommitted v0.9 design documents referenced above.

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
| Collaboration & enterprise readiness | Auth, workspaces, sharing, and the access model a team actually needs |

For how these planned items are sequenced, see [Roadmap](#roadmap) below.

---

## Roadmap

**Sprint 4**

- Persistence layer
- Database schema for Candidate, Interview, and Evidence
- Candidate model
- Interview model
- Evidence persisted per interview, not held only in memory

**Sprint 5**

- Candidate Journey backed by real, persisted interview data
- Evidence Reports backed by the same persistence layer
- Real interviews — replacing the current single representative session

**Sprint 6**

- Multi-interview support per candidate
- Human evidence review — editing or dismissing an AI-extracted item
- Evidence editing, with the correction itself kept as part of the record

**Phase 2**

- Authentication
- Workspaces
- Collaboration between interviewers and hiring managers
- Enterprise readiness: sharing, export, and access control

**Phase 3** _(exploratory)_

- ATS integrations, led by real design partners rather than built speculatively
- SSO, audit logging, and formal compliance groundwork

Roadmap items are sequenced deliberately: nothing in Sprint 5 or later is meaningful until persistence exists, so that comes first.

---

## Responsible AI

Potential's AI has exactly three jobs — extract evidence, analyze gaps, suggest one follow-up — and none of them is "decide." This isn't a policy layered on top; it's enforced at the architecture level:

- There is no field for a score anywhere in the domain model.
- No engine produces a rank or a comparison between candidates.
- No prompt asks a model to weigh in on fit, likelihood of success, or hiring recommendation.
- Gap analysis and follow-up generation never see a raw transcript — only structured, already-validated evidence from the stage before, so tone or phrasing can't sway a later judgment.

The full commitments — and where Potential's responsibility deliberately stops — are written out in [`docs/responsible-ai.md`](docs/responsible-ai.md). The short version: Potential doesn't claim to remove bias from hiring. It claims something narrower and more honest — that the evidence behind a hiring conversation is visible and checkable, instead of collapsed into an impression or a number.

---

## Learn more

Every principle above is a decision this repository has made deliberately, and each one is written down in full — not just asserted here:

| Document                                                           | What it covers                                                 |
| ------------------------------------------------------------------ | -------------------------------------------------------------- |
| [`docs/north-star.md`](docs/north-star.md)                         | Why Potential exists, and what it will never become            |
| [`docs/manifesto.md`](docs/manifesto.md)                           | The case for evidence over scores                              |
| [`docs/interview-philosophy.md`](docs/interview-philosophy.md)     | What a good interview is actually for                          |
| [`docs/product-principles.md`](docs/product-principles.md)         | The principles every feature decision is checked against       |
| [`docs/ai-charter.md`](docs/ai-charter.md)                         | What the AI is for, and what it's never allowed to do          |
| [`docs/responsible-ai.md`](docs/responsible-ai.md)                 | The risk being designed against, and where responsibility sits |
| [`docs/engineering-principles.md`](docs/engineering-principles.md) | How those principles translate into how we build               |
| [`CONTRIBUTING.md`](CONTRIBUTING.md)                               | Setup, the PR checklist, and commit conventions                |
| [`CHANGELOG.md`](CHANGELOG.md)                                     | Notable changes, release to release                            |

---

## Getting started

Requires Node.js 22+ and npm.

```bash
npm install
npm run dev
```

The AI engines require an OpenAI API key, and persistence requires a Neon
PostgreSQL connection string. Create a `.env` file in the project root:

```bash
OPENAI_API_KEY=sk-...

# Optional — per-engine model overrides, all default to gpt-4o-mini
OPENAI_EVIDENCE_MODEL=gpt-4o-mini
OPENAI_GAP_ANALYSIS_MODEL=gpt-4o-mini
OPENAI_FOLLOWUP_MODEL=gpt-4o-mini
OPENAI_ROLE_PLANNER_MODEL=gpt-4o-mini

# Neon PostgreSQL — use the direct (non-pooled) connection string locally
DATABASE_URL=postgresql://user:password@host.neon.tech/dbname?sslmode=require
```

---

## Development

Run the unit test suite (fast, no API key required):

```bash
npm test
```

Run the evaluation suite for a specific engine against the real API (slower, requires `OPENAI_API_KEY`, non-deterministic by nature since it calls a live model):

```bash
OPENAI_API_KEY=sk-... npx vitest run noInference.eval
OPENAI_API_KEY=sk-... npx vitest run gapDetection.eval
```

Lint, typecheck, and format:

```bash
npm run lint
npm run typecheck
npm run format
```

Contributions are welcome — a bug fix, a UI refinement, or a discussion about where the persistence layer or multi-interview support should go next. See [`CONTRIBUTING.md`](CONTRIBUTING.md) for setup, the PR checklist, and commit conventions.

See [Learn more](#learn-more) for the full set of product philosophy documents.

---

## Project structure

```
src/
  ai/          AI engines, isolated from the UI — evidence extraction, gap analysis,
               adaptive follow-up, and role planning. Each organized by capability,
               with shared plumbing in ai/shared/. See "AI architecture" above.
  components/  Reusable UI: shadcn primitives and Potential's own components.
  db/          The one place Prisma is imported. client.ts holds the singleton
               PrismaClient; repositories/ (in progress) wraps all queries so
               routes and services never import Prisma directly.
  domain/      The shared type model — candidates, evidence, interviews, reports.
               Framework-agnostic; every other layer imports from here.
  lib/         Utilities and mock fixtures used ahead of a real backend.
  routes/      Application pages and layouts (file-based routing).
  services/    The boundary between the UI and the AI/db layers. Wraps AI engines
               and repositories in server-only functions; nothing above this
               layer touches OpenAI or Prisma directly.
  stores/      Client-side state (Zustand) — interview transcript, evidence, and
               in-progress analysis.

prisma/        Schema, migrations, and Prisma config — see "Database" above.

docs/          The product's philosophy, written down rather than left implicit —
               see "Learn more" above for what each document covers.
```

---

## License

MIT — see [`LICENSE`](LICENSE).
