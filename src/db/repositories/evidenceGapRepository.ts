import { prisma } from "@/db/client";
import type { EvidenceGap } from "@/domain";

async function create(data: { evidenceGapAnalysisId: string } & EvidenceGap): Promise<EvidenceGap> {
  const record = await prisma.evidenceGap.create({ data });
  return {
    capability: record.capability,
    status: record.status,
    reason: record.reason,
    suggestedFocus: record.suggestedFocus,
    priority: record.priority,
  };
}

export const evidenceGapRepository = { create };
