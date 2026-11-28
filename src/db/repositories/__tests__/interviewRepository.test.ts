import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  interviewCreate: vi.fn(),
  roleFindUnique: vi.fn(),
  candidateFindUnique: vi.fn(),
}));

vi.mock("@/db/client", () => ({
  prisma: {
    interview: { create: mocks.interviewCreate },
    role: { findUnique: mocks.roleFindUnique },
    candidate: { findUnique: mocks.candidateFindUnique },
  },
}));

import { interviewRepository } from "../interviewRepository";

const blueprint = {
  roleTitle: "Staff Engineer",
  roleSummary: "Build reliable platforms.",
  keyResponsibilities: ["Lead architecture"],
  competencies: ["Systems thinking"],
  interviewObjectives: ["Explore tradeoffs"],
  evidencePlan: [{ competency: "Systems thinking", guidance: "Look for concrete examples." }],
};

describe("interview repository", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates an interview using the supplied blueprint snapshot", async () => {
    mocks.roleFindUnique.mockResolvedValue({ workspaceId: "workspace-1" });
    mocks.candidateFindUnique.mockResolvedValue({ workspaceId: "workspace-1" });
    mocks.interviewCreate.mockResolvedValue({ id: "interview-1" });

    await interviewRepository.create({
      workspaceId: "workspace-1",
      roleId: "role-1",
      candidateId: "candidate-1",
      blueprintSnapshot: blueprint,
    });

    expect(mocks.interviewCreate).toHaveBeenCalledWith({
      data: {
        workspaceId: "workspace-1",
        roleId: "role-1",
        candidateId: "candidate-1",
        blueprintSnapshot: blueprint,
      },
    });
    expect(mocks.roleFindUnique).toHaveBeenCalledWith({ where: { id: "role-1" } });
    expect(mocks.candidateFindUnique).toHaveBeenCalledWith({ where: { id: "candidate-1" } });
  });

  it("snapshots the persisted role blueprint when no snapshot is supplied", async () => {
    mocks.roleFindUnique.mockResolvedValue({
      id: "role-1",
      workspaceId: "workspace-1",
      title: blueprint.roleTitle,
      roleSummary: blueprint.roleSummary,
      keyResponsibilities: blueprint.keyResponsibilities,
      competencies: blueprint.competencies,
      interviewObjectives: blueprint.interviewObjectives,
      evidencePlan: blueprint.evidencePlan,
    });
    mocks.candidateFindUnique.mockResolvedValue({ workspaceId: "workspace-1" });
    mocks.interviewCreate.mockResolvedValue({ id: "interview-2" });

    await interviewRepository.create({
      workspaceId: "workspace-1",
      roleId: "role-1",
      candidateId: "candidate-1",
    });

    expect(mocks.roleFindUnique).toHaveBeenCalledWith({ where: { id: "role-1" } });
    expect(mocks.interviewCreate).toHaveBeenCalledWith({
      data: {
        workspaceId: "workspace-1",
        roleId: "role-1",
        candidateId: "candidate-1",
        blueprintSnapshot: blueprint,
      },
    });
  });

  it("rejects a missing role", async () => {
    mocks.roleFindUnique.mockResolvedValue(null);
    mocks.candidateFindUnique.mockResolvedValue({ workspaceId: "workspace-1" });

    await expect(
      interviewRepository.create({
        workspaceId: "workspace-1",
        roleId: "missing-role",
        candidateId: "candidate-1",
        blueprintSnapshot: blueprint,
      }),
    ).rejects.toThrow("Cannot create an interview with a role outside the workspace.");

    expect(mocks.interviewCreate).not.toHaveBeenCalled();
  });

  it("rejects a role from another workspace", async () => {
    mocks.roleFindUnique.mockResolvedValue({ workspaceId: "workspace-other" });
    mocks.candidateFindUnique.mockResolvedValue({ workspaceId: "workspace-1" });

    await expect(
      interviewRepository.create({
        workspaceId: "workspace-1",
        roleId: "role-other",
        candidateId: "candidate-1",
        blueprintSnapshot: blueprint,
      }),
    ).rejects.toThrow("Cannot create an interview with a role outside the workspace.");
    expect(mocks.interviewCreate).not.toHaveBeenCalled();
  });

  it("rejects a missing candidate", async () => {
    mocks.roleFindUnique.mockResolvedValue({ workspaceId: "workspace-1" });
    mocks.candidateFindUnique.mockResolvedValue(null);

    await expect(
      interviewRepository.create({
        workspaceId: "workspace-1",
        roleId: "role-1",
        candidateId: "missing-candidate",
        blueprintSnapshot: blueprint,
      }),
    ).rejects.toThrow("Cannot create an interview with a candidate outside the workspace.");

    expect(mocks.interviewCreate).not.toHaveBeenCalled();
  });

  it("rejects a candidate from another workspace", async () => {
    mocks.roleFindUnique.mockResolvedValue({ workspaceId: "workspace-1" });
    mocks.candidateFindUnique.mockResolvedValue({ workspaceId: "workspace-other" });

    await expect(
      interviewRepository.create({
        workspaceId: "workspace-1",
        roleId: "role-1",
        candidateId: "candidate-other",
        blueprintSnapshot: blueprint,
      }),
    ).rejects.toThrow("Cannot create an interview with a candidate outside the workspace.");
    expect(mocks.interviewCreate).not.toHaveBeenCalled();
  });
});
