import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  interviewCreate: vi.fn(),
  roleFindUnique: vi.fn(),
}));

vi.mock("@/db/client", () => ({
  prisma: {
    interview: { create: mocks.interviewCreate },
    role: { findUnique: mocks.roleFindUnique },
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
  it("creates an interview using the supplied blueprint snapshot", async () => {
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
    expect(mocks.roleFindUnique).not.toHaveBeenCalled();
  });

  it("snapshots the persisted role blueprint when no snapshot is supplied", async () => {
    mocks.roleFindUnique.mockResolvedValue({
      id: "role-1",
      title: blueprint.roleTitle,
      roleSummary: blueprint.roleSummary,
      keyResponsibilities: blueprint.keyResponsibilities,
      competencies: blueprint.competencies,
      interviewObjectives: blueprint.interviewObjectives,
      evidencePlan: blueprint.evidencePlan,
    });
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
});
