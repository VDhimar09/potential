import { describe, expect, it } from "vitest";
import {
  mapEvidence,
  mapEvidenceGapAnalysis,
  mapEvidenceReview,
  mapInterview,
  mapInterviewTurn,
  mapFollowUpSuggestion,
} from "../sessionMappers";

const blueprint = {
  roleTitle: "Staff Engineer",
  roleSummary: "Builds durable systems.",
  keyResponsibilities: ["Lead delivery"],
  competencies: ["Systems thinking"],
  interviewObjectives: ["Explore tradeoffs"],
  evidencePlan: [{ competency: "Systems thinking", guidance: "Ask for examples." }],
};

describe("session domain mappers", () => {
  it("round-trips and validates an interview blueprint snapshot", () => {
    const mapped = mapInterview({
      id: "interview-1",
      workspaceId: "workspace-1",
      roleId: "role-1",
      candidateId: "candidate-1",
      status: "DRAFT",
      scheduledAt: null,
      startedAt: null,
      completedAt: null,
      blueprintSnapshot: blueprint,
      createdAt: new Date("2026-09-17T09:04:00Z"),
      updatedAt: new Date("2026-09-17T09:04:00Z"),
    });

    expect(mapped.blueprintSnapshot).toEqual(blueprint);
    expect(mapped).not.toHaveProperty("role");
  });

  it("rejects an invalid blueprint snapshot", () => {
    expect(() =>
      mapInterview({
        id: "interview-1",
        workspaceId: "workspace-1",
        roleId: "role-1",
        candidateId: "candidate-1",
        status: "DRAFT",
        scheduledAt: null,
        startedAt: null,
        completedAt: null,
        blueprintSnapshot: { ...blueprint, evidencePlan: [{ competency: "Other", guidance: "" }] },
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    ).toThrow();
  });

  it("preserves evidence IDs and maps the persisted turn timestamp", () => {
    const evidence = mapEvidence({
      id: "evidence-1",
      competency: "Systems thinking",
      quote: "We split the service.",
      reasoning: "The candidate described a tradeoff.",
      strength: "strong",
    });
    const turn = mapInterviewTurn({
      turnIndex: 2,
      question: "Tell me about a tradeoff.",
      response: "We split the service.",
      createdAt: new Date(2026, 8, 17, 9, 4),
      evidence: [evidence],
    });

    expect(evidence.id).toBe("evidence-1");
    expect(turn.t).toBe("09:04");
    expect(turn).not.toHaveProperty("createdAt");
  });

  it("maps gap analysis, follow-up, and review state without Prisma fields", () => {
    const analysis = mapEvidenceGapAnalysis({
      summary: "One area remains.",
      coveredCompetencies: [],
      completedObjectives: [],
      missingCompetencies: [{ competency: "Systems thinking", explanation: "Need more detail." }],
      incompleteObjectives: [],
      gaps: [
        {
          capability: "Systems thinking",
          status: "partial",
          reason: "Need more detail.",
          suggestedFocus: "Probe the tradeoff.",
          priority: "medium",
        },
      ],
    });
    const followUp = mapFollowUpSuggestion({
      question: "What changed after the split?",
      reason: "Clarifies the tradeoff.",
      addressesCompetency: "Systems thinking",
    });
    const review = mapEvidenceReview({ status: "edited", editedQuote: "Edited quote", note: null });

    expect(analysis.gaps).toHaveLength(1);
    expect(followUp.question).toContain("changed");
    expect(review).toEqual({ status: "edited", editedQuote: "Edited quote" });
    expect(analysis).not.toHaveProperty("id");
  });
});
