import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type {
  Evidence,
  EvidenceGapAnalysis,
  EvidenceReviewState,
  FollowUpSuggestion,
} from "@/domain";
import { interviewRepository } from "@/db/repositories/interviewRepository";
import {
  interviewTurnRepository,
  type PersistedInterviewTurn,
} from "@/db/repositories/interviewTurnRepository";
import { evidenceRepository } from "@/db/repositories/evidenceRepository";
import { evidenceGapAnalysisRepository } from "@/db/repositories/evidenceGapAnalysisRepository";
import { followUpSuggestionRepository } from "@/db/repositories/followUpSuggestionRepository";
import { evidenceReviewRepository } from "@/db/repositories/evidenceReviewRepository";
import { AuthenticationError } from "@/lib/auth/types";
import {
  requireWorkspaceContext,
  WorkspaceAuthorizationError,
  WorkspaceResourceNotFoundError,
} from "@/lib/auth/workspace-context.server";

export class InterviewSessionServiceError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = "InterviewSessionServiceError";
  }
}

function preserveInterviewSessionError(error: unknown, message: string): never {
  if (
    error instanceof AuthenticationError ||
    error instanceof WorkspaceAuthorizationError ||
    error instanceof WorkspaceResourceNotFoundError ||
    error instanceof InterviewSessionServiceError
  ) {
    throw error;
  }
  throw new InterviewSessionServiceError(message, error);
}

const interviewIdSchema = z.string().min(1);
const turnIdSchema = z.string().min(1);
const evidenceIdSchema = z.string().min(1);

const createInterviewTurnInputSchema = z
  .object({
    interviewId: interviewIdSchema,
    turnIndex: z.number().int().nonnegative(),
    question: z.string().min(1),
    response: z.string().min(1),
  })
  .strict();
export type CreateInterviewTurnInput = z.infer<typeof createInterviewTurnInputSchema>;

const interviewInputSchema = z.object({ interviewId: interviewIdSchema }).strict();
export type InterviewInput = z.infer<typeof interviewInputSchema>;

const createEvidenceInputSchema = z
  .object({
    interviewId: interviewIdSchema,
    interviewTurnId: turnIdSchema,
    competency: z.string().min(1),
    quote: z.string().min(1),
    reasoning: z.string().min(1),
    strength: z.enum(["strong", "moderate", "weak"]),
  })
  .strict();
export type CreateEvidenceInput = z.infer<typeof createEvidenceInputSchema>;

const evidenceGapInputSchema = z
  .object({
    summary: z.string().min(1),
    coveredCompetencies: z.array(z.string()),
    missingCompetencies: z.array(
      z.object({ competency: z.string().min(1), explanation: z.string().min(1) }).strict(),
    ),
    completedObjectives: z.array(z.string()),
    incompleteObjectives: z.array(
      z.object({ objective: z.string().min(1), explanation: z.string().min(1) }).strict(),
    ),
    gaps: z
      .array(
        z
          .object({
            capability: z.string().min(1),
            status: z.enum(["missing", "partial"]),
            reason: z.string().min(1),
            suggestedFocus: z.string().min(1),
            priority: z.enum(["high", "medium", "low"]),
          })
          .strict(),
      )
      .optional(),
  })
  .strict();

const createEvidenceGapAnalysisInputSchema = z
  .object({
    interviewId: interviewIdSchema,
    interviewTurnId: turnIdSchema,
    analysis: evidenceGapInputSchema,
  })
  .strict();
export type CreateEvidenceGapAnalysisInput = z.infer<typeof createEvidenceGapAnalysisInputSchema>;

const createFollowUpSuggestionInputSchema = z
  .object({
    interviewId: interviewIdSchema,
    interviewTurnId: turnIdSchema,
    suggestion: z
      .object({
        question: z.string().min(1),
        reason: z.string().min(1),
        addressesCompetency: z.string().min(1),
      })
      .strict(),
  })
  .strict();
export type CreateFollowUpSuggestionInput = z.infer<typeof createFollowUpSuggestionInputSchema>;

const evidenceReviewIdentitySchema = z
  .object({ interviewId: interviewIdSchema, evidenceId: evidenceIdSchema })
  .strict();
export type EvidenceReviewIdentity = z.infer<typeof evidenceReviewIdentitySchema>;

const updateEvidenceReviewInputSchema = evidenceReviewIdentitySchema
  .extend({
    status: z.enum(["pending", "accepted", "edited", "removed"]),
    editedQuote: z.string().optional(),
    note: z.string().optional(),
  })
  .strict();
export type UpdateEvidenceReviewInput = z.infer<typeof updateEvidenceReviewInputSchema>;

async function requireInterviewInWorkspace(interviewId: string): Promise<void> {
  const workspace = await requireWorkspaceContext();
  const interview = await interviewRepository.findByIdInWorkspace(
    interviewId,
    workspace.workspaceId,
  );
  if (!interview) throw new WorkspaceResourceNotFoundError();
}

async function requireTurnInInterview(interviewId: string, interviewTurnId: string): Promise<void> {
  const turn = await interviewTurnRepository.findByIdInInterview(interviewTurnId, interviewId);
  if (!turn) throw new WorkspaceResourceNotFoundError();
}

async function requireEvidenceInInterview(interviewId: string, evidenceId: string): Promise<void> {
  const evidence = await evidenceRepository.findByIdInInterview(evidenceId, interviewId);
  if (!evidence) throw new WorkspaceResourceNotFoundError();
}

const createInterviewTurnServerFn = createServerFn({ method: "POST" })
  .validator(createInterviewTurnInputSchema)
  .handler(async ({ data }): Promise<PersistedInterviewTurn> => {
    try {
      await requireInterviewInWorkspace(data.interviewId);
      return await interviewTurnRepository.create(data);
    } catch (error) {
      preserveInterviewSessionError(error, "Potential couldn't create that interview turn.");
    }
  });

async function createInterviewTurn(
  input: CreateInterviewTurnInput,
): Promise<PersistedInterviewTurn> {
  try {
    return await createInterviewTurnServerFn({ data: input });
  } catch (error) {
    preserveInterviewSessionError(error, "Potential couldn't create that interview turn.");
  }
}

const listInterviewTurnsServerFn = createServerFn({ method: "POST" })
  .validator(interviewInputSchema)
  .handler(async ({ data }): Promise<PersistedInterviewTurn[]> => {
    try {
      await requireInterviewInWorkspace(data.interviewId);
      return await interviewTurnRepository.findByInterview(data.interviewId);
    } catch (error) {
      preserveInterviewSessionError(error, "Potential couldn't load interview turns.");
    }
  });

async function listInterviewTurns(input: InterviewInput): Promise<PersistedInterviewTurn[]> {
  try {
    return await listInterviewTurnsServerFn({ data: input });
  } catch (error) {
    preserveInterviewSessionError(error, "Potential couldn't load interview turns.");
  }
}

const createEvidenceServerFn = createServerFn({ method: "POST" })
  .validator(createEvidenceInputSchema)
  .handler(async ({ data }): Promise<Evidence> => {
    try {
      await requireInterviewInWorkspace(data.interviewId);
      await requireTurnInInterview(data.interviewId, data.interviewTurnId);
      return await evidenceRepository.create({
        interviewTurnId: data.interviewTurnId,
        competency: data.competency,
        quote: data.quote,
        reasoning: data.reasoning,
        strength: data.strength,
      });
    } catch (error) {
      preserveInterviewSessionError(error, "Potential couldn't create evidence.");
    }
  });

async function createEvidence(input: CreateEvidenceInput): Promise<Evidence> {
  try {
    return await createEvidenceServerFn({ data: input });
  } catch (error) {
    preserveInterviewSessionError(error, "Potential couldn't create evidence.");
  }
}

const listEvidenceServerFn = createServerFn({ method: "POST" })
  .validator(interviewInputSchema)
  .handler(async ({ data }): Promise<Evidence[]> => {
    try {
      await requireInterviewInWorkspace(data.interviewId);
      return await evidenceRepository.findByInterview(data.interviewId);
    } catch (error) {
      preserveInterviewSessionError(error, "Potential couldn't load interview evidence.");
    }
  });

async function listEvidence(input: InterviewInput): Promise<Evidence[]> {
  try {
    return await listEvidenceServerFn({ data: input });
  } catch (error) {
    preserveInterviewSessionError(error, "Potential couldn't load interview evidence.");
  }
}

const createEvidenceGapAnalysisServerFn = createServerFn({ method: "POST" })
  .validator(createEvidenceGapAnalysisInputSchema)
  .handler(async ({ data }): Promise<EvidenceGapAnalysis> => {
    try {
      await requireInterviewInWorkspace(data.interviewId);
      await requireTurnInInterview(data.interviewId, data.interviewTurnId);
      return await evidenceGapAnalysisRepository.create(data);
    } catch (error) {
      preserveInterviewSessionError(error, "Potential couldn't save evidence gap analysis.");
    }
  });

async function createEvidenceGapAnalysis(
  input: CreateEvidenceGapAnalysisInput,
): Promise<EvidenceGapAnalysis> {
  try {
    return await createEvidenceGapAnalysisServerFn({ data: input });
  } catch (error) {
    preserveInterviewSessionError(error, "Potential couldn't save evidence gap analysis.");
  }
}

const getLatestEvidenceGapAnalysisServerFn = createServerFn({ method: "POST" })
  .validator(interviewInputSchema)
  .handler(async ({ data }): Promise<EvidenceGapAnalysis | null> => {
    try {
      await requireInterviewInWorkspace(data.interviewId);
      return await evidenceGapAnalysisRepository.findLatest(data.interviewId);
    } catch (error) {
      preserveInterviewSessionError(error, "Potential couldn't load evidence gap analysis.");
    }
  });

async function getLatestEvidenceGapAnalysis(
  input: InterviewInput,
): Promise<EvidenceGapAnalysis | null> {
  try {
    return await getLatestEvidenceGapAnalysisServerFn({ data: input });
  } catch (error) {
    preserveInterviewSessionError(error, "Potential couldn't load evidence gap analysis.");
  }
}

const getEvidenceGapAnalysisHistoryServerFn = createServerFn({ method: "POST" })
  .validator(interviewInputSchema)
  .handler(async ({ data }): Promise<EvidenceGapAnalysis[]> => {
    try {
      await requireInterviewInWorkspace(data.interviewId);
      return await evidenceGapAnalysisRepository.findHistory(data.interviewId);
    } catch (error) {
      preserveInterviewSessionError(error, "Potential couldn't load evidence gap history.");
    }
  });

async function getEvidenceGapAnalysisHistory(
  input: InterviewInput,
): Promise<EvidenceGapAnalysis[]> {
  try {
    return await getEvidenceGapAnalysisHistoryServerFn({ data: input });
  } catch (error) {
    preserveInterviewSessionError(error, "Potential couldn't load evidence gap history.");
  }
}

const createFollowUpSuggestionServerFn = createServerFn({ method: "POST" })
  .validator(createFollowUpSuggestionInputSchema)
  .handler(async ({ data }): Promise<FollowUpSuggestion> => {
    try {
      await requireInterviewInWorkspace(data.interviewId);
      await requireTurnInInterview(data.interviewId, data.interviewTurnId);
      return await followUpSuggestionRepository.create(data);
    } catch (error) {
      preserveInterviewSessionError(error, "Potential couldn't save the follow-up suggestion.");
    }
  });

async function createFollowUpSuggestion(
  input: CreateFollowUpSuggestionInput,
): Promise<FollowUpSuggestion> {
  try {
    return await createFollowUpSuggestionServerFn({ data: input });
  } catch (error) {
    preserveInterviewSessionError(error, "Potential couldn't save the follow-up suggestion.");
  }
}

const listFollowUpSuggestionsServerFn = createServerFn({ method: "POST" })
  .validator(interviewInputSchema)
  .handler(async ({ data }): Promise<FollowUpSuggestion[]> => {
    try {
      await requireInterviewInWorkspace(data.interviewId);
      return await followUpSuggestionRepository.findByInterview(data.interviewId);
    } catch (error) {
      preserveInterviewSessionError(error, "Potential couldn't load follow-up suggestions.");
    }
  });

async function listFollowUpSuggestions(input: InterviewInput): Promise<FollowUpSuggestion[]> {
  try {
    return await listFollowUpSuggestionsServerFn({ data: input });
  } catch (error) {
    preserveInterviewSessionError(error, "Potential couldn't load follow-up suggestions.");
  }
}

const getLatestFollowUpSuggestionServerFn = createServerFn({ method: "POST" })
  .validator(interviewInputSchema)
  .handler(async ({ data }): Promise<FollowUpSuggestion | null> => {
    try {
      await requireInterviewInWorkspace(data.interviewId);
      return await followUpSuggestionRepository.findLatest(data.interviewId);
    } catch (error) {
      preserveInterviewSessionError(
        error,
        "Potential couldn't load the latest follow-up suggestion.",
      );
    }
  });

async function getLatestFollowUpSuggestion(
  input: InterviewInput,
): Promise<FollowUpSuggestion | null> {
  try {
    return await getLatestFollowUpSuggestionServerFn({ data: input });
  } catch (error) {
    preserveInterviewSessionError(
      error,
      "Potential couldn't load the latest follow-up suggestion.",
    );
  }
}

const getEvidenceReviewServerFn = createServerFn({ method: "POST" })
  .validator(evidenceReviewIdentitySchema)
  .handler(async ({ data }): Promise<EvidenceReviewState | null> => {
    try {
      await requireInterviewInWorkspace(data.interviewId);
      await requireEvidenceInInterview(data.interviewId, data.evidenceId);
      return await evidenceReviewRepository.findByEvidenceId(data.evidenceId);
    } catch (error) {
      preserveInterviewSessionError(error, "Potential couldn't load evidence review.");
    }
  });

async function getEvidenceReview(
  input: EvidenceReviewIdentity,
): Promise<EvidenceReviewState | null> {
  try {
    return await getEvidenceReviewServerFn({ data: input });
  } catch (error) {
    preserveInterviewSessionError(error, "Potential couldn't load evidence review.");
  }
}

const updateEvidenceReviewServerFn = createServerFn({ method: "POST" })
  .validator(updateEvidenceReviewInputSchema)
  .handler(async ({ data }): Promise<EvidenceReviewState> => {
    try {
      await requireInterviewInWorkspace(data.interviewId);
      await requireEvidenceInInterview(data.interviewId, data.evidenceId);
      const { interviewId: _interviewId, evidenceId, ...review } = data;
      return await evidenceReviewRepository.upsert(evidenceId, review);
    } catch (error) {
      preserveInterviewSessionError(error, "Potential couldn't update evidence review.");
    }
  });

async function updateEvidenceReview(
  input: UpdateEvidenceReviewInput,
): Promise<EvidenceReviewState> {
  try {
    return await updateEvidenceReviewServerFn({ data: input });
  } catch (error) {
    preserveInterviewSessionError(error, "Potential couldn't update evidence review.");
  }
}

const restoreEvidenceReviewServerFn = createServerFn({ method: "POST" })
  .validator(evidenceReviewIdentitySchema)
  .handler(async ({ data }): Promise<{ restored: true }> => {
    try {
      await requireInterviewInWorkspace(data.interviewId);
      await requireEvidenceInInterview(data.interviewId, data.evidenceId);
      await evidenceReviewRepository.restore(data.evidenceId);
      return { restored: true };
    } catch (error) {
      preserveInterviewSessionError(error, "Potential couldn't restore evidence review.");
    }
  });

async function restoreEvidenceReview(input: EvidenceReviewIdentity): Promise<{ restored: true }> {
  try {
    return await restoreEvidenceReviewServerFn({ data: input });
  } catch (error) {
    preserveInterviewSessionError(error, "Potential couldn't restore evidence review.");
  }
}

export const interviewSessionService = {
  createInterviewTurn,
  listInterviewTurns,
  createEvidence,
  listEvidence,
  createEvidenceGapAnalysis,
  getLatestEvidenceGapAnalysis,
  getEvidenceGapAnalysisHistory,
  createFollowUpSuggestion,
  listFollowUpSuggestions,
  getLatestFollowUpSuggestion,
  getEvidenceReview,
  updateEvidenceReview,
  restoreEvidenceReview,
};
