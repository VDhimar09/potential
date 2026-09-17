import { prisma } from "@/db/client";
import type { EvidenceReviewState } from "@/domain";
import { mapEvidenceReview } from "./sessionMappers";

async function upsert(
  evidenceId: string,
  review: EvidenceReviewState,
): Promise<EvidenceReviewState> {
  const record = await prisma.evidenceReview.upsert({
    where: { evidenceId },
    create: {
      evidenceId,
      status: review.status,
      editedQuote: review.editedQuote,
      note: review.note,
    },
    update: {
      status: review.status,
      editedQuote: review.editedQuote,
      note: review.note,
    },
  });
  return mapEvidenceReview(record);
}

async function findByEvidenceId(evidenceId: string): Promise<EvidenceReviewState | null> {
  const record = await prisma.evidenceReview.findUnique({ where: { evidenceId } });
  return record ? mapEvidenceReview(record) : null;
}

async function restore(evidenceId: string): Promise<void> {
  await prisma.evidenceReview.deleteMany({ where: { evidenceId } });
}

export const evidenceReviewRepository = { upsert, findByEvidenceId, restore };
