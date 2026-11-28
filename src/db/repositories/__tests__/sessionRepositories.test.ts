import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  turnCreate: vi.fn(),
  turnFindMany: vi.fn(),
  evidenceCreate: vi.fn(),
  evidenceFindMany: vi.fn(),
  analysisCreate: vi.fn(),
  analysisFindFirst: vi.fn(),
  analysisFindMany: vi.fn(),
  followUpCreate: vi.fn(),
  followUpFindMany: vi.fn(),
  followUpFindFirst: vi.fn(),
  reviewUpsert: vi.fn(),
  reviewFindUnique: vi.fn(),
  reviewDeleteMany: vi.fn(),
}));

vi.mock("@/db/client", () => ({
  prisma: {
    interviewTurn: { create: mocks.turnCreate, findMany: mocks.turnFindMany },
    evidence: { create: mocks.evidenceCreate, findMany: mocks.evidenceFindMany },
    evidenceGapAnalysis: {
      create: mocks.analysisCreate,
      findFirst: mocks.analysisFindFirst,
      findMany: mocks.analysisFindMany,
    },
    followUpSuggestion: {
      create: mocks.followUpCreate,
      findMany: mocks.followUpFindMany,
      findFirst: mocks.followUpFindFirst,
    },
    evidenceReview: {
      upsert: mocks.reviewUpsert,
      findUnique: mocks.reviewFindUnique,
      deleteMany: mocks.reviewDeleteMany,
    },
  },
}));

import { interviewTurnRepository } from "../interviewTurnRepository";
import { evidenceRepository } from "../evidenceRepository";
import { evidenceGapAnalysisRepository } from "../evidenceGapAnalysisRepository";
import { followUpSuggestionRepository } from "../followUpSuggestionRepository";
import { evidenceReviewRepository } from "../evidenceReviewRepository";

const gapAnalysis = {
  summary: "Summary",
  coveredCompetencies: [],
  completedObjectives: [],
  missingCompetencies: [{ competency: "Systems thinking", explanation: "More detail needed." }],
  incompleteObjectives: [],
  gaps: [
    {
      capability: "Systems thinking",
      status: "partial" as const,
      reason: "More detail needed.",
      suggestedFocus: "Probe the tradeoff.",
      priority: "medium" as const,
    },
  ],
};

describe("session repositories", () => {
  it("creates and orders turns with nested evidence", async () => {
    mocks.turnCreate.mockResolvedValue({
      turnIndex: 1,
      question: "Q",
      response: "A",
      createdAt: new Date("2026-09-17T09:04:00Z"),
      evidence: [],
    });
    mocks.turnFindMany.mockResolvedValue([
      {
        turnIndex: 0,
        question: "First",
        response: "A",
        createdAt: new Date("2026-09-17T09:03:00Z"),
        evidence: [],
      },
      {
        turnIndex: 1,
        question: "Second",
        response: "B",
        createdAt: new Date("2026-09-17T09:04:00Z"),
        evidence: [],
      },
    ]);

    await interviewTurnRepository.create({
      interviewId: "i1",
      turnIndex: 1,
      question: "Q",
      response: "A",
    });
    const turns = await interviewTurnRepository.findByInterview("i1");

    expect(turns.map((turn) => turn.turnIndex)).toEqual([0, 1]);
    expect(mocks.turnFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { interviewId: "i1" }, orderBy: { turnIndex: "asc" } }),
    );
  });

  it("preserves stable evidence IDs and scopes evidence through the interview turn", async () => {
    mocks.evidenceCreate.mockResolvedValue({
      id: "e1",
      competency: "Systems thinking",
      quote: "Quote",
      reasoning: "Reason",
      strength: "strong",
    });
    mocks.evidenceFindMany.mockResolvedValue([]);

    const evidence = await evidenceRepository.create({
      interviewTurnId: "t1",
      competency: "Systems thinking",
      quote: "Quote",
      reasoning: "Reason",
      strength: "strong",
    });
    await evidenceRepository.findByInterview("i1");

    expect(evidence.id).toBe("e1");
    expect(mocks.evidenceCreate).toHaveBeenCalledWith({
      data: {
        interviewTurn: { connect: { id: "t1" } },
        competency: "Systems thinking",
        quote: "Quote",
        reasoning: "Reason",
        strength: "strong",
      },
    });
    expect(mocks.evidenceFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { interviewTurn: { interviewId: "i1" } } }),
    );
  });

  it("persists gap rows with both interview keys for the composite constraint", async () => {
    mocks.analysisCreate.mockResolvedValue({
      ...gapAnalysis,
      gaps: gapAnalysis.gaps,
    });

    await evidenceGapAnalysisRepository.create({
      interviewId: "i1",
      interviewTurnId: "t1",
      analysis: gapAnalysis,
    });

    expect(mocks.analysisCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ interviewId: "i1", interviewTurnId: "t1" }),
      }),
    );
  });

  it("persists follow-up history and deletes review state on restore", async () => {
    mocks.followUpCreate.mockResolvedValue({
      question: "Question",
      reason: "Reason",
      addressesCompetency: "Systems thinking",
    });
    mocks.followUpFindMany.mockResolvedValue([]);
    mocks.reviewUpsert.mockResolvedValue({ status: "pending", editedQuote: null, note: "Note" });

    await followUpSuggestionRepository.create({
      interviewId: "i1",
      interviewTurnId: "t1",
      suggestion: {
        question: "Question",
        reason: "Reason",
        addressesCompetency: "Systems thinking",
      },
    });
    await followUpSuggestionRepository.findByInterview("i1");
    await evidenceReviewRepository.upsert("e1", { status: "pending", note: "Note" });
    await evidenceReviewRepository.restore("e1");

    expect(mocks.followUpFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { interviewId: "i1" }, orderBy: { createdAt: "asc" } }),
    );
    expect(mocks.reviewDeleteMany).toHaveBeenCalledWith({ where: { evidenceId: "e1" } });
  });
});
