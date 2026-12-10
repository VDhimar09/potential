import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class AuthenticationError extends Error {}
  class WorkspaceAuthorizationError extends Error {}
  class WorkspaceResourceNotFoundError extends Error {}

  return {
    requireWorkspaceContext: vi.fn(),
    AuthenticationError,
    WorkspaceAuthorizationError,
    WorkspaceResourceNotFoundError,
    interviewFindByIdInWorkspace: vi.fn(),
    turnCreate: vi.fn(),
    turnFindByInterview: vi.fn(),
    turnFindByIdInInterview: vi.fn(),
    evidenceCreate: vi.fn(),
    evidenceFindByInterview: vi.fn(),
    evidenceFindByIdInInterview: vi.fn(),
    gapAnalysisCreate: vi.fn(),
    gapAnalysisFindLatest: vi.fn(),
    gapAnalysisFindHistory: vi.fn(),
    followUpCreate: vi.fn(),
    followUpFindByInterview: vi.fn(),
    followUpFindLatest: vi.fn(),
    reviewUpsert: vi.fn(),
    reviewFindByEvidenceId: vi.fn(),
    reviewRestore: vi.fn(),
  };
});

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    validator: (schema: { parse(value: unknown): unknown }) => ({
      handler:
        (handler: (input: { data: unknown }) => Promise<unknown>) =>
        async ({ data }: { data: unknown }) =>
          handler({ data: schema.parse(data) }),
    }),
  }),
}));

vi.mock("@/lib/auth/types", () => ({
  AuthenticationError: mocks.AuthenticationError,
}));

vi.mock("@/lib/auth/workspace-context.server", () => ({
  requireWorkspaceContext: mocks.requireWorkspaceContext,
  WorkspaceAuthorizationError: mocks.WorkspaceAuthorizationError,
  WorkspaceResourceNotFoundError: mocks.WorkspaceResourceNotFoundError,
}));

vi.mock("@/db/repositories/interviewRepository", () => ({
  interviewRepository: { findByIdInWorkspace: mocks.interviewFindByIdInWorkspace },
}));

vi.mock("@/db/repositories/interviewTurnRepository", () => ({
  interviewTurnRepository: {
    create: mocks.turnCreate,
    findByInterview: mocks.turnFindByInterview,
    findByIdInInterview: mocks.turnFindByIdInInterview,
  },
}));

vi.mock("@/db/repositories/evidenceRepository", () => ({
  evidenceRepository: {
    create: mocks.evidenceCreate,
    findByInterview: mocks.evidenceFindByInterview,
    findByIdInInterview: mocks.evidenceFindByIdInInterview,
  },
}));

vi.mock("@/db/repositories/evidenceGapAnalysisRepository", () => ({
  evidenceGapAnalysisRepository: {
    create: mocks.gapAnalysisCreate,
    findLatest: mocks.gapAnalysisFindLatest,
    findHistory: mocks.gapAnalysisFindHistory,
  },
}));

vi.mock("@/db/repositories/followUpSuggestionRepository", () => ({
  followUpSuggestionRepository: {
    create: mocks.followUpCreate,
    findByInterview: mocks.followUpFindByInterview,
    findLatest: mocks.followUpFindLatest,
  },
}));

vi.mock("@/db/repositories/evidenceReviewRepository", () => ({
  evidenceReviewRepository: {
    upsert: mocks.reviewUpsert,
    findByEvidenceId: mocks.reviewFindByEvidenceId,
    restore: mocks.reviewRestore,
  },
}));

import { interviewSessionService } from "../interviewSessionService";

const workspaceId = "workspace-1";
const interviewId = "interview-1";
const turnId = "turn-1";
const evidenceId = "evidence-1";
const workspaceContext = {
  workspaceId,
  workspaceName: "Team",
  membershipId: "member-1",
  role: "OWNER" as const,
};
const interview = { id: interviewId, workspaceId };
const turn = { id: turnId, interviewId };
const evidence = {
  id: evidenceId,
  competency: "Leadership",
  quote: "I led the work.",
  reasoning: "Describes leading the work.",
  strength: "strong" as const,
};
const review = { status: "accepted" as const, note: "Reviewed by interviewer." };
const analysis = {
  summary: "Evidence covers leadership.",
  coveredCompetencies: ["Leadership"],
  missingCompetencies: [],
  completedObjectives: ["Describe a decision"],
  incompleteObjectives: [],
  gaps: [],
};
const suggestion = {
  question: "What trade-off did you consider?",
  reason: "Explore the decision further.",
  addressesCompetency: "Leadership",
};

const successfulOperations = [
  {
    name: "create interview turn",
    interviewId,
    run: () =>
      interviewSessionService.createInterviewTurn({
        interviewId,
        turnIndex: 0,
        question: "What did you do?",
        response: "I led the work.",
      }),
    childCheck: null,
    repository: mocks.turnCreate,
  },
  {
    name: "list interview turns",
    interviewId,
    run: () => interviewSessionService.listInterviewTurns({ interviewId }),
    childCheck: null,
    repository: mocks.turnFindByInterview,
  },
  {
    name: "create evidence",
    interviewId,
    run: () =>
      interviewSessionService.createEvidence({
        interviewId,
        interviewTurnId: turnId,
        competency: evidence.competency,
        quote: evidence.quote,
        reasoning: evidence.reasoning,
        strength: evidence.strength,
      }),
    childCheck: mocks.turnFindByIdInInterview,
    repository: mocks.evidenceCreate,
  },
  {
    name: "list evidence",
    interviewId,
    run: () => interviewSessionService.listEvidence({ interviewId }),
    childCheck: null,
    repository: mocks.evidenceFindByInterview,
  },
  {
    name: "create gap analysis",
    interviewId,
    run: () =>
      interviewSessionService.createEvidenceGapAnalysis({
        interviewId,
        interviewTurnId: turnId,
        analysis,
      }),
    childCheck: mocks.turnFindByIdInInterview,
    repository: mocks.gapAnalysisCreate,
  },
  {
    name: "get latest gap analysis",
    interviewId,
    run: () => interviewSessionService.getLatestEvidenceGapAnalysis({ interviewId }),
    childCheck: null,
    repository: mocks.gapAnalysisFindLatest,
  },
  {
    name: "get gap-analysis history",
    interviewId,
    run: () => interviewSessionService.getEvidenceGapAnalysisHistory({ interviewId }),
    childCheck: null,
    repository: mocks.gapAnalysisFindHistory,
  },
  {
    name: "create follow-up suggestion",
    interviewId,
    run: () =>
      interviewSessionService.createFollowUpSuggestion({
        interviewId,
        interviewTurnId: turnId,
        suggestion,
      }),
    childCheck: mocks.turnFindByIdInInterview,
    repository: mocks.followUpCreate,
  },
  {
    name: "list follow-up suggestions",
    interviewId,
    run: () => interviewSessionService.listFollowUpSuggestions({ interviewId }),
    childCheck: null,
    repository: mocks.followUpFindByInterview,
  },
  {
    name: "get latest follow-up suggestion",
    interviewId,
    run: () => interviewSessionService.getLatestFollowUpSuggestion({ interviewId }),
    childCheck: null,
    repository: mocks.followUpFindLatest,
  },
  {
    name: "get evidence review",
    interviewId,
    run: () => interviewSessionService.getEvidenceReview({ interviewId, evidenceId }),
    childCheck: mocks.evidenceFindByIdInInterview,
    repository: mocks.reviewFindByEvidenceId,
  },
  {
    name: "update evidence review",
    interviewId,
    run: () => interviewSessionService.updateEvidenceReview({ interviewId, evidenceId, ...review }),
    childCheck: mocks.evidenceFindByIdInInterview,
    repository: mocks.reviewUpsert,
  },
  {
    name: "restore evidence review",
    interviewId,
    run: () => interviewSessionService.restoreEvidenceReview({ interviewId, evidenceId }),
    childCheck: mocks.evidenceFindByIdInInterview,
    repository: mocks.reviewRestore,
  },
];

describe("interview session service authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireWorkspaceContext.mockResolvedValue(workspaceContext);
    mocks.interviewFindByIdInWorkspace.mockResolvedValue(interview);
    mocks.turnFindByIdInInterview.mockResolvedValue(turn);
    mocks.evidenceFindByIdInInterview.mockResolvedValue(evidence);
    mocks.turnCreate.mockResolvedValue({
      id: turnId,
      turnIndex: 0,
      question: "Q",
      response: "A",
      t: "10:00",
      evidence: [],
    });
    mocks.turnFindByInterview.mockResolvedValue([
      { id: turnId, turnIndex: 0, question: "Q", response: "A", t: "10:00", evidence: [] },
    ]);
    mocks.evidenceCreate.mockResolvedValue(evidence);
    mocks.evidenceFindByInterview.mockResolvedValue([evidence]);
    mocks.gapAnalysisCreate.mockResolvedValue(analysis);
    mocks.gapAnalysisFindLatest.mockResolvedValue(analysis);
    mocks.gapAnalysisFindHistory.mockResolvedValue([analysis]);
    mocks.followUpCreate.mockResolvedValue(suggestion);
    mocks.followUpFindByInterview.mockResolvedValue([suggestion]);
    mocks.followUpFindLatest.mockResolvedValue(suggestion);
    mocks.reviewFindByEvidenceId.mockResolvedValue(review);
    mocks.reviewUpsert.mockResolvedValue(review);
    mocks.reviewRestore.mockResolvedValue(undefined);
  });

  it("returns persisted turn IDs from create and list operations", async () => {
    const created = await interviewSessionService.createInterviewTurn({
      interviewId,
      turnIndex: 0,
      question: "Q",
      response: "A",
    });
    const listed = await interviewSessionService.listInterviewTurns({ interviewId });

    expect(created.id).toBe(turnId);
    expect(listed[0].id).toBe(turnId);
  });
  it.each(successfulOperations)("authorizes and completes $name", async (operation) => {
    await operation.run();

    expect(mocks.requireWorkspaceContext).toHaveBeenCalledOnce();
    expect(mocks.interviewFindByIdInWorkspace).toHaveBeenCalledWith(
      operation.interviewId,
      workspaceId,
    );
    expect(mocks.requireWorkspaceContext.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.interviewFindByIdInWorkspace.mock.invocationCallOrder[0],
    );
    if (operation.childCheck) {
      expect(operation.childCheck).toHaveBeenCalledOnce();
      expect(mocks.interviewFindByIdInWorkspace.mock.invocationCallOrder[0]).toBeLessThan(
        operation.childCheck.mock.invocationCallOrder[0],
      );
      expect(operation.childCheck.mock.invocationCallOrder[0]).toBeLessThan(
        operation.repository.mock.invocationCallOrder[0],
      );
    } else {
      expect(mocks.interviewFindByIdInWorkspace.mock.invocationCallOrder[0]).toBeLessThan(
        operation.repository.mock.invocationCallOrder[0],
      );
    }
  });

  it("rejects unauthenticated requests before querying repositories", async () => {
    const error = new mocks.AuthenticationError("Authentication is required.");
    mocks.requireWorkspaceContext.mockRejectedValue(error);

    await expect(interviewSessionService.listInterviewTurns({ interviewId })).rejects.toBe(error);

    expect(mocks.interviewFindByIdInWorkspace).not.toHaveBeenCalled();
    expect(mocks.turnFindByInterview).not.toHaveBeenCalled();
  });

  it("preserves workspace authorization failures", async () => {
    const error = new mocks.WorkspaceAuthorizationError("Workspace access denied.");
    mocks.requireWorkspaceContext.mockRejectedValue(error);

    await expect(interviewSessionService.listEvidence({ interviewId })).rejects.toBe(error);

    expect(mocks.interviewFindByIdInWorkspace).not.toHaveBeenCalled();
    expect(mocks.evidenceFindByInterview).not.toHaveBeenCalled();
  });

  it("rejects an inaccessible or missing interview before child repository access", async () => {
    mocks.interviewFindByIdInWorkspace.mockResolvedValue(null);

    await expect(
      interviewSessionService.listInterviewTurns({ interviewId }),
    ).rejects.toBeInstanceOf(mocks.WorkspaceResourceNotFoundError);

    expect(mocks.turnFindByInterview).not.toHaveBeenCalled();
  });

  it.each([
    [
      "evidence",
      () =>
        interviewSessionService.createEvidence({
          interviewId,
          interviewTurnId: turnId,
          competency: evidence.competency,
          quote: evidence.quote,
          reasoning: evidence.reasoning,
          strength: evidence.strength,
        }),
      mocks.evidenceCreate,
    ],
    [
      "gap analysis",
      () =>
        interviewSessionService.createEvidenceGapAnalysis({
          interviewId,
          interviewTurnId: turnId,
          analysis,
        }),
      mocks.gapAnalysisCreate,
    ],
    [
      "follow-up",
      () =>
        interviewSessionService.createFollowUpSuggestion({
          interviewId,
          interviewTurnId: turnId,
          suggestion,
        }),
      mocks.followUpCreate,
    ],
  ])("rejects a turn from another interview when creating %s", async (_name, run, childCreate) => {
    mocks.turnFindByIdInInterview.mockResolvedValue(null);

    await expect(run()).rejects.toBeInstanceOf(mocks.WorkspaceResourceNotFoundError);

    expect(mocks.interviewFindByIdInWorkspace).toHaveBeenCalledOnce();
    expect(mocks.turnFindByIdInInterview).toHaveBeenCalledWith(turnId, interviewId);
    expect(childCreate).not.toHaveBeenCalled();
  });

  it.each([
    [
      "read",
      () => interviewSessionService.getEvidenceReview({ interviewId, evidenceId }),
      mocks.reviewFindByEvidenceId,
    ],
    [
      "update",
      () => interviewSessionService.updateEvidenceReview({ interviewId, evidenceId, ...review }),
      mocks.reviewUpsert,
    ],
    [
      "restore",
      () => interviewSessionService.restoreEvidenceReview({ interviewId, evidenceId }),
      mocks.reviewRestore,
    ],
  ])(
    "rejects evidence outside the interview before review %s",
    async (_name, run, reviewOperation) => {
      mocks.evidenceFindByIdInInterview.mockResolvedValue(null);

      await expect(run()).rejects.toBeInstanceOf(mocks.WorkspaceResourceNotFoundError);

      expect(mocks.interviewFindByIdInWorkspace).toHaveBeenCalledOnce();
      expect(mocks.evidenceFindByIdInInterview).toHaveBeenCalledWith(evidenceId, interviewId);
      expect(reviewOperation).not.toHaveBeenCalled();
    },
  );

  it("rejects client-supplied workspace and identity fields through strict Zod input", async () => {
    await expect(
      interviewSessionService.listInterviewTurns({ interviewId, workspaceId } as never),
    ).rejects.toThrow();
    await expect(
      interviewSessionService.getEvidenceReview({
        interviewId,
        evidenceId,
        userId: "user-1",
      } as never),
    ).rejects.toThrow();
    await expect(
      interviewSessionService.updateEvidenceReview({
        interviewId,
        evidenceId,
        status: "accepted",
        membershipId: "member-1",
      } as never),
    ).rejects.toThrow();
    await expect(
      interviewSessionService.createEvidenceGapAnalysis({
        interviewId,
        interviewTurnId: turnId,
        analysis: { ...analysis, userId: "user-1" },
      } as never),
    ).rejects.toThrow();

    expect(mocks.requireWorkspaceContext).not.toHaveBeenCalled();
    expect(mocks.interviewFindByIdInWorkspace).not.toHaveBeenCalled();
  });
});
