import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  interviewRepository,
  type InterviewWithRelations,
} from "@/db/repositories/interviewRepository";
import type { Interview } from "@/generated/prisma/client";
import {
  requireWorkspaceContext,
  WorkspaceAuthorizationError,
  WorkspaceResourceNotFoundError,
} from "@/lib/auth/workspace-context.server";

/**
 * Thrown by the service layer whenever an interview operation fails —
 * components only ever need to handle this one type, regardless of what went
 * wrong underneath (validation, a missing role/candidate, a DB outage).
 */
export class InterviewServiceError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = "InterviewServiceError";
  }
}

function preserveInterviewAccessError(error: unknown, message: string): never {
  if (
    error instanceof WorkspaceAuthorizationError ||
    error instanceof WorkspaceResourceNotFoundError ||
    error instanceof InterviewServiceError
  ) {
    throw error;
  }
  throw new InterviewServiceError(message, error);
}

const interviewStatusSchema = z.enum([
  "DRAFT",
  "SCHEDULED",
  "IN_PROGRESS",
  "EVIDENCE_READY",
  "UNDER_REVIEW",
  "COMPLETED",
  "ARCHIVED",
]);

const createInterviewInputSchema = z.object({
  roleId: z.string().min(1),
  candidateId: z.string().min(1),
  scheduledAt: z.coerce.date().optional(),
});

export type CreateInterviewInput = z.infer<typeof createInterviewInputSchema>;

/**
 * Runs on the server only (compiled away from the client bundle by TanStack
 * Start): this is the one place Prisma is reachable from a service, so the DB
 * connection is never shipped to the browser.
 */
const createInterviewServerFn = createServerFn({ method: "POST" })
  .validator(createInterviewInputSchema)
  .handler(async ({ data }): Promise<Interview> => {
    try {
      const workspace = await requireWorkspaceContext();
      return await interviewRepository.create({ ...data, workspaceId: workspace.workspaceId });
    } catch (error) {
      preserveInterviewAccessError(error, "Potential couldn't create that interview.");
    }
  });

/**
 * The only entry point React components should use to create an interview —
 * never call interviewRepository directly from UI code.
 */
async function createInterview(input: CreateInterviewInput): Promise<Interview> {
  try {
    return await createInterviewServerFn({ data: input });
  } catch (error) {
    preserveInterviewAccessError(error, "Potential couldn't create that interview.");
  }
}

const listInterviewsInputSchema = z.object({});

export type ListInterviewsInput = z.infer<typeof listInterviewsInputSchema>;

const listInterviewsServerFn = createServerFn({ method: "POST" })
  .validator(listInterviewsInputSchema)
  .handler(async ({ data }): Promise<InterviewWithRelations[]> => {
    try {
      const workspace = await requireWorkspaceContext();
      return await interviewRepository.findByWorkspace(workspace.workspaceId);
    } catch (error) {
      preserveInterviewAccessError(error, "Potential couldn't load that workspace's interviews.");
    }
  });

async function listInterviews(input: ListInterviewsInput): Promise<InterviewWithRelations[]> {
  try {
    return await listInterviewsServerFn({ data: input });
  } catch (error) {
    preserveInterviewAccessError(error, "Potential couldn't load that workspace's interviews.");
  }
}

const listInterviewsByRoleInputSchema = z.object({ roleId: z.string().min(1) });

export type ListInterviewsByRoleInput = z.infer<typeof listInterviewsByRoleInputSchema>;

const listInterviewsByRoleServerFn = createServerFn({ method: "POST" })
  .validator(listInterviewsByRoleInputSchema)
  .handler(async ({ data }): Promise<InterviewWithRelations[]> => {
    try {
      const workspace = await requireWorkspaceContext();
      return await interviewRepository.findByRoleInWorkspace(data.roleId, workspace.workspaceId);
    } catch (error) {
      preserveInterviewAccessError(error, "Potential couldn't load that role's interviews.");
    }
  });

async function listInterviewsByRole(
  input: ListInterviewsByRoleInput,
): Promise<InterviewWithRelations[]> {
  try {
    return await listInterviewsByRoleServerFn({ data: input });
  } catch (error) {
    preserveInterviewAccessError(error, "Potential couldn't load that role's interviews.");
  }
}

const listInterviewsByCandidateInputSchema = z.object({ candidateId: z.string().min(1) });

export type ListInterviewsByCandidateInput = z.infer<typeof listInterviewsByCandidateInputSchema>;

const listInterviewsByCandidateServerFn = createServerFn({ method: "POST" })
  .validator(listInterviewsByCandidateInputSchema)
  .handler(async ({ data }): Promise<InterviewWithRelations[]> => {
    try {
      const workspace = await requireWorkspaceContext();
      return await interviewRepository.findByCandidateInWorkspace(
        data.candidateId,
        workspace.workspaceId,
      );
    } catch (error) {
      preserveInterviewAccessError(error, "Potential couldn't load that candidate's interviews.");
    }
  });

async function listInterviewsByCandidate(
  input: ListInterviewsByCandidateInput,
): Promise<InterviewWithRelations[]> {
  try {
    return await listInterviewsByCandidateServerFn({ data: input });
  } catch (error) {
    preserveInterviewAccessError(error, "Potential couldn't load that candidate's interviews.");
  }
}

const getInterviewInputSchema = z.object({ interviewId: z.string().min(1) });

export type GetInterviewInput = z.infer<typeof getInterviewInputSchema>;

const getInterviewServerFn = createServerFn({ method: "POST" })
  .validator(getInterviewInputSchema)
  .handler(async ({ data }): Promise<InterviewWithRelations | null> => {
    try {
      const workspace = await requireWorkspaceContext();
      return await interviewRepository.findByIdInWorkspace(data.interviewId, workspace.workspaceId);
    } catch (error) {
      preserveInterviewAccessError(error, "Potential couldn't load that interview.");
    }
  });

async function getInterview(input: GetInterviewInput): Promise<InterviewWithRelations | null> {
  try {
    return await getInterviewServerFn({ data: input });
  } catch (error) {
    preserveInterviewAccessError(error, "Potential couldn't load that interview.");
  }
}

const updateInterviewStatusInputSchema = z.object({
  interviewId: z.string().min(1),
  status: interviewStatusSchema,
});

export type UpdateInterviewStatusInput = z.infer<typeof updateInterviewStatusInputSchema>;

const updateInterviewStatusServerFn = createServerFn({ method: "POST" })
  .validator(updateInterviewStatusInputSchema)
  .handler(async ({ data }): Promise<Interview> => {
    try {
      const workspace = await requireWorkspaceContext();
      const interview = await interviewRepository.updateStatusInWorkspace(
        data.interviewId,
        workspace.workspaceId,
        data.status,
      );
      if (!interview) throw new WorkspaceResourceNotFoundError();
      return interview;
    } catch (error) {
      preserveInterviewAccessError(error, "Potential couldn't update that interview's status.");
    }
  });

async function updateInterviewStatus(input: UpdateInterviewStatusInput): Promise<Interview> {
  try {
    return await updateInterviewStatusServerFn({ data: input });
  } catch (error) {
    preserveInterviewAccessError(error, "Potential couldn't update that interview's status.");
  }
}

export const interviewService = {
  createInterview,
  listInterviews,
  listInterviewsByRole,
  listInterviewsByCandidate,
  getInterview,
  updateInterviewStatus,
};
