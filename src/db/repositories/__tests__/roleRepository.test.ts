import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  roleCreate: vi.fn(),
}));

vi.mock("@/db/client", () => ({
  prisma: {
    role: { create: mocks.roleCreate },
  },
}));

import { roleRepository } from "../roleRepository";

const blueprint = {
  roleTitle: "Staff Engineer",
  roleSummary: "Build reliable platforms.",
  keyResponsibilities: ["Lead architecture"],
  competencies: ["Systems thinking"],
  interviewObjectives: ["Explore tradeoffs"],
  evidencePlan: [{ competency: "Systems thinking", guidance: "Look for concrete examples." }],
};

describe("role repository", () => {
  it("persists the full role planner blueprint with the role", async () => {
    mocks.roleCreate.mockResolvedValue({ id: "role-1", title: "Staff Engineer" });

    await roleRepository.create({
      workspaceId: "workspace-1",
      title: "Staff Engineer",
      blueprint,
    });

    expect(mocks.roleCreate).toHaveBeenCalledWith({
      data: {
        workspaceId: "workspace-1",
        title: "Staff Engineer",
        roleSummary: blueprint.roleSummary,
        keyResponsibilities: blueprint.keyResponsibilities,
        competencies: blueprint.competencies,
        interviewObjectives: blueprint.interviewObjectives,
        evidencePlan: blueprint.evidencePlan,
      },
    });
  });

  it("keeps simple role creation backward-compatible when no blueprint is supplied", async () => {
    mocks.roleCreate.mockResolvedValue({ id: "role-2", title: "Engineer" });

    await roleRepository.create({ workspaceId: "workspace-1", title: "Engineer" });

    expect(mocks.roleCreate).toHaveBeenCalledWith({
      data: { workspaceId: "workspace-1", title: "Engineer" },
    });
  });
});
