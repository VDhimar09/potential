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
  // Validate workspace ownership of both linked records before persistence.
  // This is relational integrity protection, not user authentication.
  const [role, candidate] = await Promise.all([
    prisma.role.findUnique({ where: { id: data.roleId } }),
    prisma.candidate.findUnique({ where: { id: data.candidateId } }),
  ]);

  if (!role || role.workspaceId !== data.workspaceId) {
    throw new Error("Cannot create an interview with a role outside the workspace.");
  }
  if (!candidate || candidate.workspaceId !== data.workspaceId) {
    throw new Error("Cannot create an interview with a candidate outside the workspace.");
  }

  const snapshot = parseBlueprintSnapshot(
    data.blueprintSnapshot ?? blueprintSnapshotFromRoleRecord(role),
  );
  const { blueprintSnapshot: _, ...interviewData } = data;
  return prisma.interview.create({
    data: { ...interviewData, blueprintSnapshot: snapshot as unknown as Prisma.InputJsonValue },
  });
}

function blueprintSnapshotFromRoleRecord(role: {
  title: string;
  roleSummary: string | null;
  keyResponsibilities: string[];
  competencies: string[];
  interviewObjectives: string[];
  evidencePlan: Prisma.JsonValue | null;
}): InterviewBlueprint {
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

async function findByIdInWorkspace(
  id: string,
  workspaceId: string,
): Promise<InterviewWithRelations | null> {
  return prisma.interview.findFirst({ where: { id, workspaceId }, include: withRoleAndCandidate });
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
async function findByRoleInWorkspace(
  roleId: string,
  workspaceId: string,
): Promise<InterviewWithRelations[]> {
  return prisma.interview.findMany({
    where: { roleId, workspaceId },
    include: withRoleAndCandidate,
    orderBy: { createdAt: "desc" },
  });
}

/** Ordered newest-first so a candidate's most recently created interviews list first. */
async function findByCandidateInWorkspace(
  candidateId: string,
  workspaceId: string,
): Promise<InterviewWithRelations[]> {
  return prisma.interview.findMany({
    where: { candidateId, workspaceId },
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
async function updateStatusInWorkspace(
  id: string,
  workspaceId: string,
  status: InterviewStatus,
): Promise<Interview | null> {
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
  const result = await prisma.interview.updateMany({ where: { id, workspaceId }, data });
  return result.count ? prisma.interview.findFirst({ where: { id, workspaceId } }) : null;
}

export const interviewRepository = {
  create,
  findSessionById,
  findByIdInWorkspace,
  findByWorkspace,
  findByRoleInWorkspace,
  findByCandidateInWorkspace,
  updateStatusInWorkspace,
};
