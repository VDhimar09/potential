import { prisma } from "@/db/client";
import type { Evidence } from "@/domain";
import { mapEvidence, parseEvidence } from "./sessionMappers";

async function create(data: {
  interviewTurnId: string;
  competency: string;
  quote: string;
  reasoning: string;
  strength: Evidence["strength"];
}): Promise<Evidence> {
  const validated = parseEvidence(data);
  const record = await prisma.evidence.create({ data: validated });
  return mapEvidence(record);
}

async function findByInterview(interviewId: string): Promise<Evidence[]> {
  const records = await prisma.evidence.findMany({
    where: { interviewTurn: { interviewId } },
    orderBy: [{ interviewTurn: { turnIndex: "asc" } }, { createdAt: "asc" }],
  });
  return records.map(mapEvidence);
}

export const evidenceRepository = { create, findByInterview };
