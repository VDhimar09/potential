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
  const record = await prisma.evidence.create({
    data: {
      interviewTurn: { connect: { id: data.interviewTurnId } },
      competency: validated.competency,
      quote: validated.quote,
      reasoning: validated.reasoning,
      strength: validated.strength,
    },
  });
  return mapEvidence(record);
}

async function findByInterview(interviewId: string): Promise<Evidence[]> {
  const records = await prisma.evidence.findMany({
    where: { interviewTurn: { interviewId } },
    orderBy: [{ interviewTurn: { turnIndex: "asc" } }, { createdAt: "asc" }],
  });
  return records.map(mapEvidence);
}

async function findByIdInInterview(id: string, interviewId: string): Promise<Evidence | null> {
  const record = await prisma.evidence.findFirst({
    where: { id, interviewTurn: { interviewId } },
  });
  return record ? mapEvidence(record) : null;
}

export const evidenceRepository = { create, findByInterview, findByIdInInterview };
