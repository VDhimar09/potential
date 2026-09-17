import { format } from "date-fns";
import { z } from "zod";
import type {
  Evidence,
  EvidenceGap,
  EvidenceGapAnalysis,
  EvidenceReviewState,
  InterviewBlueprint,
  InterviewSession,
  InterviewTurn,
  FollowUpSuggestion,
} from "@/domain";
import { buildInterviewBlueprintSchema } from "@/ai/role-planner/schema";

const competencyGapSchema = z.object({
  competency: z.string().min(1),
  explanation: z.string().min(1),
});

const objectiveGapSchema = z.object({
  objective: z.string().min(1),
  explanation: z.string().min(1),
});

const evidenceGapSchema = z.object({
  capability: z.string().min(1),
  status: z.enum(["missing", "partial"]),
  reason: z.string().min(1),
  suggestedFocus: z.string().min(1),
  priority: z.enum(["high", "medium", "low"]),
});

const blueprintSchema = buildInterviewBlueprintSchema();

const evidenceSchema = z.object({
  id: z.string().min(1).optional(),
  competency: z.string().min(1),
  quote: z.string().min(1),
  reasoning: z.string().min(1),
  strength: z.enum(["strong", "moderate", "weak"]),
});

const followUpSuggestionSchema = z.object({
  question: z.string().min(1),
  reason: z.string().min(1),
  addressesCompetency: z.string().min(1),
});

export function parseBlueprintSnapshot(value: unknown): InterviewBlueprint {
  return blueprintSchema.parse(value);
}

export function parseMissingCompetencies(value: unknown) {
  return z.array(competencyGapSchema).parse(value);
}

export function parseIncompleteObjectives(value: unknown) {
  return z.array(objectiveGapSchema).parse(value);
}

export function parseEvidenceGaps(value: unknown): EvidenceGap[] {
  return z.array(evidenceGapSchema).parse(value);
}

export function validateGapAnalysisJson(analysis: EvidenceGapAnalysis): {
  missingCompetencies: ReturnType<typeof parseMissingCompetencies>;
  incompleteObjectives: ReturnType<typeof parseIncompleteObjectives>;
  gaps: EvidenceGap[];
} {
  const missingCompetencies = parseMissingCompetencies(analysis.missingCompetencies);
  const incompleteObjectives = parseIncompleteObjectives(analysis.incompleteObjectives);
  const gaps = parseEvidenceGaps(analysis.gaps ?? []);
  const missingSet = new Set(missingCompetencies.map((gap) => gap.competency));
  const gapsSet = new Set(gaps.map((gap) => gap.capability));
  if (missingSet.size !== gapsSet.size || [...missingSet].some((item) => !gapsSet.has(item))) {
    throw new Error("Evidence gap rows must match missingCompetencies.");
  }
  return { missingCompetencies, incompleteObjectives, gaps };
}

export function mapInterview(record: {
  id: string;
  workspaceId: string;
  roleId: string;
  candidateId: string;
  status: InterviewSession["status"];
  scheduledAt: Date | null;
  startedAt: Date | null;
  completedAt: Date | null;
  blueprintSnapshot: unknown;
  createdAt: Date;
  updatedAt: Date;
}): InterviewSession {
  return {
    ...record,
    blueprintSnapshot: parseBlueprintSnapshot(record.blueprintSnapshot),
  };
}

export function mapInterviewTurn(record: {
  turnIndex: number;
  question: string;
  response: string;
  createdAt: Date;
  evidence: Evidence[];
}): InterviewTurn {
  return {
    turnIndex: record.turnIndex,
    question: record.question,
    response: record.response,
    t: format(record.createdAt, "HH:mm"),
    evidence: record.evidence,
  };
}

export function mapEvidence(record: {
  id: string;
  competency: string;
  quote: string;
  reasoning: string;
  strength: Evidence["strength"];
}): Evidence {
  return evidenceSchema.parse(record);
}

export function parseEvidence(value: unknown): Evidence {
  return evidenceSchema.parse(value);
}

export function mapEvidenceGapAnalysis(record: {
  summary: string;
  coveredCompetencies: string[];
  completedObjectives: string[];
  missingCompetencies: unknown;
  incompleteObjectives: unknown;
  gaps: unknown;
}): EvidenceGapAnalysis {
  const mapped = {
    summary: record.summary,
    coveredCompetencies: record.coveredCompetencies,
    completedObjectives: record.completedObjectives,
    missingCompetencies: parseMissingCompetencies(record.missingCompetencies),
    incompleteObjectives: parseIncompleteObjectives(record.incompleteObjectives),
    gaps: parseEvidenceGaps(record.gaps),
  };
  validateGapAnalysisJson(mapped);
  return mapped;
}

export function mapFollowUpSuggestion(record: {
  question: string;
  reason: string;
  addressesCompetency: string;
}): FollowUpSuggestion {
  return followUpSuggestionSchema.parse(record);
}

export function parseFollowUpSuggestion(value: unknown): FollowUpSuggestion {
  return followUpSuggestionSchema.parse(value);
}

export function mapEvidenceReview(record: {
  status: EvidenceReviewState["status"];
  editedQuote: string | null;
  note: string | null;
}): EvidenceReviewState {
  return {
    status: record.status,
    ...(record.editedQuote === null ? {} : { editedQuote: record.editedQuote }),
    ...(record.note === null ? {} : { note: record.note }),
  };
}
