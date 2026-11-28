import { prisma } from "@/db/client";
import type { InterviewBlueprint } from "@/domain";
import type { EmploymentType, Prisma, Role, RoleStatus } from "@/generated/prisma/client";

async function create(data: {
  workspaceId: string;
  title: string;
  department?: string;
  employmentType?: EmploymentType;
  status?: RoleStatus;
  blueprint?: InterviewBlueprint;
}): Promise<Role> {
  const { blueprint, ...roleData } = data;
  return prisma.role.create({
    data: {
      ...roleData,
      ...(blueprint
        ? {
            roleSummary: blueprint.roleSummary,
            keyResponsibilities: blueprint.keyResponsibilities,
            competencies: blueprint.competencies,
            interviewObjectives: blueprint.interviewObjectives,
            evidencePlan: blueprint.evidencePlan as unknown as Prisma.InputJsonValue,
          }
        : {}),
    },
  });
}

async function findById(id: string): Promise<Role | null> {
  return prisma.role.findUnique({ where: { id } });
}

/** Ordered newest-first so a workspace's most recently opened roles list first. */
async function findByWorkspace(workspaceId: string): Promise<Role[]> {
  return prisma.role.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "desc" },
  });
}

async function updateStatus(id: string, status: RoleStatus): Promise<Role> {
  return prisma.role.update({ where: { id }, data: { status } });
}

export const roleRepository = {
  create,
  findById,
  findByWorkspace,
  updateStatus,
};
