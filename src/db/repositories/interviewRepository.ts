import { prisma } from "@/db/client";
import type { InterviewBlueprint, InterviewSession } from "@/domain";
import type { Interview, InterviewStatus, Prisma } from "@/generated/prisma/client";
import { mapInterview, parseBlueprintSnapshot } from "./sessionMappers";

/**
 * Every interview view in the UI needs to show who and what it's for, so
 * role + candidate are always joined in — there's no query path that lists
 * or looks up an interview without them.
 */
const withRoleAndCandidate = {
  role: true,
  candidate: true,
} satisfies Prisma.InterviewInclude;

export type InterviewWithRelations = Prisma.InterviewGetPayload<{
  include: typeof withRoleAndCandidate;
}>;

async function create(data: {
  workspaceId: string;
  roleId: string;
  candidateId: string;
  status?: InterviewStatus;
  scheduledAt?: Date;
  blueprintSnapshot?: InterviewBlueprint;
}): Promise<Interview> {
  const snapshot = parseBlueprintSnapshot(
    data.blueprintSnapshot ?? (await blueprintSnapshotFromRole(data.roleId)),
  );
  const { blueprintSnapshot: _, ...interviewData } = data;
  return prisma.interview.create({
    data: { ...interviewData, blueprintSnapshot: snapshot as unknown as Prisma.InputJsonValue },
  });
}

async function blueprintSnapshotFromRole(roleId: string): Promise<InterviewBlueprint> {
  const role = await prisma.role.findUnique({ where: { id: roleId } });
  if (!role) throw new Error("Cannot create an interview for a missing role.");
  return parseBlueprintSnapshot({
    roleTitle: role.title,
    roleSummary: role.roleSummary ?? "",
    keyResponsibilities: role.keyResponsibilities,
    competencies: role.competencies,
    interviewObjectives: role.interviewObjectives,
    evidencePlan: role.evidencePlan,
  });
}

async function findSessionById(id: string): Promise<InterviewSession | null> {
  const record = await prisma.interview.findUnique({ where: { id } });
  return record ? mapInterview(record) : null;
}

async function findById(id: string): Promise<InterviewWithRelations | null> {
  return prisma.interview.findUnique({ where: { id }, include: withRoleAndCandidate });
}

/** Ordered newest-first so a workspace's most recently created interviews list first. */
async function findByWorkspace(workspaceId: string): Promise<InterviewWithRelations[]> {
  return prisma.interview.findMany({
    where: { workspaceId },
    include: withRoleAndCandidate,
    orderBy: { createdAt: "desc" },
  });
}

/** Ordered newest-first so a role's most recently created interviews list first. */
async function findByRole(roleId: string): Promise<InterviewWithRelations[]> {
  return prisma.interview.findMany({
    where: { roleId },
    include: withRoleAndCandidate,
    orderBy: { createdAt: "desc" },
  });
}

/** Ordered newest-first so a candidate's most recently created interviews list first. */
async function findByCandidate(candidateId: string): Promise<InterviewWithRelations[]> {
  return prisma.interview.findMany({
    where: { candidateId },
    include: withRoleAndCandidate,
    orderBy: { createdAt: "desc" },
  });
}

/**
 * Stamps startedAt/completedAt alongside the status transition they
 * represent — the schema models them as distinct columns specifically so
 * the interview timeline can be shown without re-deriving it from status
 * history.
 */
async function updateStatus(id: string, status: InterviewStatus): Promise<Interview> {
  const data: Prisma.InterviewUpdateInput = { status };
  if (status === "IN_PROGRESS") {
    data.startedAt = new Date();
  } else if (
    status === "COMPLETED" ||
    status === "EVIDENCE_READY" ||
    status === "UNDER_REVIEW" ||
    status === "ARCHIVED"
  ) {
    data.completedAt = new Date();
  }
  return prisma.interview.update({ where: { id }, data });
}

export const interviewRepository = {
  create,
  findSessionById,
  findById,
  findByWorkspace,
  findByRole,
  findByCandidate,
  updateStatus,
};
