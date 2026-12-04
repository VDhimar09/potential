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

async function findByIdInWorkspace(id: string, workspaceId: string): Promise<Role | null> {
  return prisma.role.findFirst({ where: { id, workspaceId } });
}

/** Ordered newest-first so a workspace's most recently opened roles list first. */
async function findByWorkspace(workspaceId: string): Promise<Role[]> {
  return prisma.role.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "desc" },
  });
}

async function updateStatusInWorkspace(
  id: string,
  workspaceId: string,
  status: RoleStatus,
): Promise<Role | null> {
  const result = await prisma.role.updateMany({ where: { id, workspaceId }, data: { status } });
  return result.count ? findByIdInWorkspace(id, workspaceId) : null;
}

export const roleRepository = {
  create,
  findByIdInWorkspace,
  findByWorkspace,
  updateStatusInWorkspace,
};
