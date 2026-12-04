import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { candidateRepository } from "@/db/repositories/candidateRepository";
import {
  requireWorkspaceContext,
  WorkspaceAuthorizationError,
  WorkspaceResourceNotFoundError,
} from "@/lib/auth/workspace-context.server";
import type { Candidate } from "@/generated/prisma/client";

/**
 * Thrown by the service layer whenever a candidate operation fails —
 * components only ever need to handle this one type, regardless of what went
 * wrong underneath (validation, a missing workspace, a DB outage).
 */
export class CandidateServiceError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = "CandidateServiceError";
  }
}

function preserveCandidateAccessError(error: unknown, message: string): never {
  if (
    error instanceof WorkspaceAuthorizationError ||
    error instanceof WorkspaceResourceNotFoundError ||
    error instanceof CandidateServiceError
  ) {
    throw error;
  }
  throw new CandidateServiceError(message, error);
}

const candidateStatusSchema = z.enum([
  "NEW",
  "SCREENING",
  "INTERVIEWING",
  "OFFERED",
  "HIRED",
  "WITHDRAWN",
  "REJECTED",
]);

const createCandidateInputSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email(),
  phone: z.string().min(1).optional(),
  linkedinUrl: z.string().url().optional(),
  resumeUrl: z.string().url().optional(),
  notes: z.string().min(1).optional(),
});

export type CreateCandidateInput = z.infer<typeof createCandidateInputSchema>;

/**
 * Runs on the server only (compiled away from the client bundle by TanStack
 * Start): this is the one place Prisma is reachable from a service, so the DB
 * connection is never shipped to the browser.
 */
const createCandidateServerFn = createServerFn({ method: "POST" })
  .validator(createCandidateInputSchema)
  .handler(async ({ data }): Promise<Candidate> => {
    try {
      const workspace = await requireWorkspaceContext();
      return await candidateRepository.create({ ...data, workspaceId: workspace.workspaceId });
    } catch (error) {
      preserveCandidateAccessError(error, "Potential couldn't create that candidate.");
    }
  });

/**
 * The only entry point React components should use to create a candidate —
 * never call candidateRepository directly from UI code.
 */
async function createCandidate(input: CreateCandidateInput): Promise<Candidate> {
  try {
    return await createCandidateServerFn({ data: input });
  } catch (error) {
    preserveCandidateAccessError(error, "Potential couldn't create that candidate.");
  }
}

const listCandidatesInputSchema = z.object({});

export type ListCandidatesInput = z.infer<typeof listCandidatesInputSchema>;

const listCandidatesServerFn = createServerFn({ method: "POST" })
  .validator(listCandidatesInputSchema)
  .handler(async ({ data }): Promise<Candidate[]> => {
    try {
      const workspace = await requireWorkspaceContext();
      return await candidateRepository.findByWorkspace(workspace.workspaceId);
    } catch (error) {
      preserveCandidateAccessError(error, "Potential couldn't load that workspace's candidates.");
    }
  });

async function listCandidates(input: ListCandidatesInput): Promise<Candidate[]> {
  try {
    return await listCandidatesServerFn({ data: input });
  } catch (error) {
    preserveCandidateAccessError(error, "Potential couldn't load that workspace's candidates.");
  }
}

const getCandidateInputSchema = z.object({ candidateId: z.string().min(1) });

export type GetCandidateInput = z.infer<typeof getCandidateInputSchema>;

const getCandidateServerFn = createServerFn({ method: "POST" })
  .validator(getCandidateInputSchema)
  .handler(async ({ data }): Promise<Candidate | null> => {
    try {
      const workspace = await requireWorkspaceContext();
      return await candidateRepository.findByIdInWorkspace(data.candidateId, workspace.workspaceId);
    } catch (error) {
      preserveCandidateAccessError(error, "Potential couldn't load that candidate.");
    }
  });

async function getCandidate(input: GetCandidateInput): Promise<Candidate | null> {
  try {
    return await getCandidateServerFn({ data: input });
  } catch (error) {
    preserveCandidateAccessError(error, "Potential couldn't load that candidate.");
  }
}

const updateCandidateStatusInputSchema = z.object({
  candidateId: z.string().min(1),
  status: candidateStatusSchema,
});

export type UpdateCandidateStatusInput = z.infer<typeof updateCandidateStatusInputSchema>;

const updateCandidateStatusServerFn = createServerFn({ method: "POST" })
  .validator(updateCandidateStatusInputSchema)
  .handler(async ({ data }): Promise<Candidate> => {
    try {
      const workspace = await requireWorkspaceContext();
      const candidate = await candidateRepository.updateStatusInWorkspace(
        data.candidateId,
        workspace.workspaceId,
        data.status,
      );
      if (!candidate) throw new WorkspaceResourceNotFoundError();
      return candidate;
    } catch (error) {
      preserveCandidateAccessError(error, "Potential couldn't update that candidate's status.");
    }
  });

async function updateCandidateStatus(input: UpdateCandidateStatusInput): Promise<Candidate> {
  try {
    return await updateCandidateStatusServerFn({ data: input });
  } catch (error) {
    preserveCandidateAccessError(error, "Potential couldn't update that candidate's status.");
  }
}

export const candidateService = {
  createCandidate,
  listCandidates,
  getCandidate,
  updateCandidateStatus,
};
