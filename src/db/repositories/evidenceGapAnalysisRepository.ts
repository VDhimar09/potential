import { prisma } from "@/db/client";
import type { EvidenceGapAnalysis } from "@/domain";
import { mapEvidenceGapAnalysis, validateGapAnalysisJson } from "./sessionMappers";

const gapFields = {
  capability: true,
  status: true,
  reason: true,
  suggestedFocus: true,
  priority: true,
} as const;

async function create(data: {
  interviewId: string;
  interviewTurnId: string;
  analysis: EvidenceGapAnalysis;
}) {
  const { missingCompetencies, incompleteObjectives, gaps } = validateGapAnalysisJson(
    data.analysis,
  );
  const record = await prisma.evidenceGapAnalysis.create({
    data: {
      interviewId: data.interviewId,
      interviewTurnId: data.interviewTurnId,
      summary: data.analysis.summary,
      coveredCompetencies: data.analysis.coveredCompetencies,
      completedObjectives: data.analysis.completedObjectives,
      missingCompetencies,
      incompleteObjectives,
      gaps: { create: gaps },
    },
    include: { gaps: { select: gapFields } },
  });
  return mapEvidenceGapAnalysis(record);
}

async function findLatest(interviewId: string): Promise<EvidenceGapAnalysis | null> {
  const record = await prisma.evidenceGapAnalysis.findFirst({
    where: { interviewId },
    orderBy: { createdAt: "desc" },
    include: { gaps: { select: gapFields } },
  });
  return record ? mapEvidenceGapAnalysis(record) : null;
}

async function findHistory(interviewId: string): Promise<EvidenceGapAnalysis[]> {
  const records = await prisma.evidenceGapAnalysis.findMany({
    where: { interviewId },
    orderBy: { createdAt: "asc" },
    include: { gaps: { select: gapFields } },
  });
  return records.map(mapEvidenceGapAnalysis);
}

export const evidenceGapAnalysisRepository = { create, findLatest, findHistory };
