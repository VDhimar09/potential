import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class AuthenticationError extends Error {}
  class WorkspaceAuthorizationError extends Error {}

  return {
    requireWorkspaceContext: vi.fn(),
    AuthenticationError,
    WorkspaceAuthorizationError,
    createOpenAIRolePlannerClient: vi.fn(),
    analyzeRoleWithAI: vi.fn(),
    createOpenAIEvidenceClient: vi.fn(),
    extractEvidence: vi.fn(),
    createOpenAIGapAnalysisClient: vi.fn(),
    analyzeEvidenceGaps: vi.fn(),
    createOpenAIFollowUpClient: vi.fn(),
    analyzeFollowUp: vi.fn(),
  };
});

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    validator: () => ({
      handler: (handler: (input: { data: unknown }) => Promise<unknown>) => handler,
    }),
  }),
}));

vi.mock("@/lib/auth/types", () => ({
  AuthenticationError: mocks.AuthenticationError,
}));

vi.mock("@/lib/auth/workspace-context.server", () => ({
  requireWorkspaceContext: mocks.requireWorkspaceContext,
  WorkspaceAuthorizationError: mocks.WorkspaceAuthorizationError,
}));

vi.mock("@/ai/role-planner", () => ({
  createOpenAIRolePlannerClient: mocks.createOpenAIRolePlannerClient,
  analyzeRole: mocks.analyzeRoleWithAI,
}));

vi.mock("@/ai/evidence", () => ({
  createOpenAIEvidenceClient: mocks.createOpenAIEvidenceClient,
  extractEvidence: mocks.extractEvidence,
}));

vi.mock("@/ai/gaps", () => ({
  createOpenAIGapAnalysisClient: mocks.createOpenAIGapAnalysisClient,
  analyzeEvidenceGaps: mocks.analyzeEvidenceGaps,
}));

vi.mock("@/ai/followups", () => ({
  createOpenAIFollowUpClient: mocks.createOpenAIFollowUpClient,
  analyzeFollowUp: mocks.analyzeFollowUp,
}));

import { interviewAiService } from "../interviewAiService";
import { rolePlannerService } from "../rolePlannerService";

const operations = [
  {
    name: "Role Planner",
    run: () =>
      rolePlannerService.analyzeRole({
        jobDescription: "A role description",
      }),
  },
  {
    name: "Evidence extraction",
    run: () =>
      interviewAiService.analyseResponse({
        question: "What did you do?",
        response: "I led the work.",
        competencies: ["Leadership"],
      }),
  },
  {
    name: "Gap analysis",
    run: () =>
      interviewAiService.analyzeGaps({
        competencies: ["Leadership"],
        objectives: ["Describe a decision"],
        evidence: [],
      }),
  },
  {
    name: "Follow-up generation",
    run: () =>
      interviewAiService.generateFollowUp({
        latestResponse: "I led the work.",
        evidence: [],
        gapAnalysis: {
          summary: "More evidence is needed.",
          coveredCompetencies: [],
          missingCompetencies: [],
          completedObjectives: [],
          incompleteObjectives: [],
        },
      }),
  },
];

describe("AI server-function workspace guards", () => {
  let accessError: InstanceType<typeof mocks.WorkspaceAuthorizationError>;

  beforeEach(() => {
    vi.clearAllMocks();

    accessError = new mocks.WorkspaceAuthorizationError("Workspace access denied.");

    mocks.requireWorkspaceContext.mockRejectedValue(accessError);
  });

  it("rejects Role Planner requests before creating the OpenAI client", async () => {
    await expect(operations[0].run()).rejects.toBe(accessError);

    expect(mocks.requireWorkspaceContext).toHaveBeenCalledOnce();
    expect(mocks.createOpenAIRolePlannerClient).not.toHaveBeenCalled();
    expect(mocks.analyzeRoleWithAI).not.toHaveBeenCalled();
  });

  it("rejects evidence extraction before creating the OpenAI client", async () => {
    await expect(operations[1].run()).rejects.toBe(accessError);

    expect(mocks.requireWorkspaceContext).toHaveBeenCalledOnce();
    expect(mocks.createOpenAIEvidenceClient).not.toHaveBeenCalled();
    expect(mocks.extractEvidence).not.toHaveBeenCalled();
  });

  it("rejects gap analysis before creating the OpenAI client", async () => {
    await expect(operations[2].run()).rejects.toBe(accessError);

    expect(mocks.requireWorkspaceContext).toHaveBeenCalledOnce();
    expect(mocks.createOpenAIGapAnalysisClient).not.toHaveBeenCalled();
    expect(mocks.analyzeEvidenceGaps).not.toHaveBeenCalled();
  });

  it("rejects follow-up generation before creating the OpenAI client", async () => {
    await expect(operations[3].run()).rejects.toBe(accessError);

    expect(mocks.requireWorkspaceContext).toHaveBeenCalledOnce();
    expect(mocks.createOpenAIFollowUpClient).not.toHaveBeenCalled();
    expect(mocks.analyzeFollowUp).not.toHaveBeenCalled();
  });

  it("allows an authorized workspace member to use Role Planner", async () => {
    const workspace = { workspaceId: "workspace-1", role: "INTERVIEWER" as const };
    const client = { parse: vi.fn() };
    const blueprint = {
      roleTitle: "Engineer",
      roleSummary: "Builds software.",
      keyResponsibilities: ["Build software"],
      competencies: ["Problem solving"],
      interviewObjectives: ["Explore decisions"],
      evidencePlan: [],
    };
    mocks.requireWorkspaceContext.mockResolvedValue(workspace);
    mocks.createOpenAIRolePlannerClient.mockReturnValue(client);
    mocks.analyzeRoleWithAI.mockResolvedValue(blueprint);

    await expect(operations[0].run()).resolves.toEqual(blueprint);

    expect(mocks.requireWorkspaceContext).toHaveBeenCalledOnce();
    expect(mocks.createOpenAIRolePlannerClient).toHaveBeenCalledOnce();
    expect(mocks.analyzeRoleWithAI).toHaveBeenCalledOnce();
    expect(mocks.requireWorkspaceContext.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.createOpenAIRolePlannerClient.mock.invocationCallOrder[0],
    );
    expect(mocks.createOpenAIRolePlannerClient.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.analyzeRoleWithAI.mock.invocationCallOrder[0],
    );
  });

  it("allows an authorized workspace member to extract evidence", async () => {
    const workspace = { workspaceId: "workspace-1", role: "INTERVIEWER" as const };
    const client = { parse: vi.fn() };
    const evidence = [
      {
        competency: "Leadership",
        quote: "I led the work.",
        reasoning: "Describes leading the work.",
        strength: "strong" as const,
      },
    ];
    mocks.requireWorkspaceContext.mockResolvedValue(workspace);
    mocks.createOpenAIEvidenceClient.mockReturnValue(client);
    mocks.extractEvidence.mockResolvedValue({ evidence, competenciesWithoutEvidence: [] });

    await expect(operations[1].run()).resolves.toEqual(evidence);

    expect(mocks.requireWorkspaceContext).toHaveBeenCalledOnce();
    expect(mocks.createOpenAIEvidenceClient).toHaveBeenCalledOnce();
    expect(mocks.extractEvidence).toHaveBeenCalledOnce();
    expect(mocks.requireWorkspaceContext.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.createOpenAIEvidenceClient.mock.invocationCallOrder[0],
    );
    expect(mocks.createOpenAIEvidenceClient.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.extractEvidence.mock.invocationCallOrder[0],
    );
  });

  it("allows an authorized workspace member to analyze evidence gaps", async () => {
    const workspace = { workspaceId: "workspace-1", role: "INTERVIEWER" as const };
    const client = { parse: vi.fn() };
    const analysis = {
      summary: "Evidence covers the current competency.",
      coveredCompetencies: ["Leadership"],
      missingCompetencies: [],
      completedObjectives: ["Describe a decision"],
      incompleteObjectives: [],
      gaps: [],
    };
    mocks.requireWorkspaceContext.mockResolvedValue(workspace);
    mocks.createOpenAIGapAnalysisClient.mockReturnValue(client);
    mocks.analyzeEvidenceGaps.mockResolvedValue(analysis);

    await expect(operations[2].run()).resolves.toEqual(analysis);

    expect(mocks.requireWorkspaceContext).toHaveBeenCalledOnce();
    expect(mocks.createOpenAIGapAnalysisClient).toHaveBeenCalledOnce();
    expect(mocks.analyzeEvidenceGaps).toHaveBeenCalledOnce();
    expect(mocks.requireWorkspaceContext.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.createOpenAIGapAnalysisClient.mock.invocationCallOrder[0],
    );
    expect(mocks.createOpenAIGapAnalysisClient.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.analyzeEvidenceGaps.mock.invocationCallOrder[0],
    );
  });

  it("allows an authorized workspace member to generate a follow-up", async () => {
    const workspace = { workspaceId: "workspace-1", role: "INTERVIEWER" as const };
    const client = { parse: vi.fn() };
    const suggestion = {
      question: "What trade-off did you consider?",
      reason: "Explore the decision further.",
      addressesCompetency: "Leadership",
    };
    mocks.requireWorkspaceContext.mockResolvedValue(workspace);
    mocks.createOpenAIFollowUpClient.mockReturnValue(client);
    mocks.analyzeFollowUp.mockResolvedValue(suggestion);

    await expect(operations[3].run()).resolves.toEqual(suggestion);

    expect(mocks.requireWorkspaceContext).toHaveBeenCalledOnce();
    expect(mocks.createOpenAIFollowUpClient).toHaveBeenCalledOnce();
    expect(mocks.analyzeFollowUp).toHaveBeenCalledOnce();
    expect(mocks.requireWorkspaceContext.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.createOpenAIFollowUpClient.mock.invocationCallOrder[0],
    );
    expect(mocks.createOpenAIFollowUpClient.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.analyzeFollowUp.mock.invocationCallOrder[0],
    );
  });

  it.each(operations)("preserves authentication errors for $name", async ({ run }) => {
    const authenticationError = new mocks.AuthenticationError("Authentication required.");

    mocks.requireWorkspaceContext.mockRejectedValue(authenticationError);

    await expect(run()).rejects.toBe(authenticationError);

    expect(mocks.requireWorkspaceContext).toHaveBeenCalledOnce();

    expect(mocks.createOpenAIRolePlannerClient).not.toHaveBeenCalled();
    expect(mocks.createOpenAIEvidenceClient).not.toHaveBeenCalled();
    expect(mocks.createOpenAIGapAnalysisClient).not.toHaveBeenCalled();
    expect(mocks.createOpenAIFollowUpClient).not.toHaveBeenCalled();
  });
});
