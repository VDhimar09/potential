import { prisma } from "@/db/client";
import { mapInterviewTurn } from "./sessionMappers";
import type { InterviewTurn } from "@/domain";

export type PersistedInterviewTurn = InterviewTurn & { id: string };

async function create(data: {
  interviewId: string;
  turnIndex: number;
  question: string;
  response: string;
}): Promise<PersistedInterviewTurn> {
  const record = await prisma.interviewTurn.create({ data, include: { evidence: true } });
  return { ...mapInterviewTurn(record), id: record.id };
}

async function findByInterview(interviewId: string): Promise<PersistedInterviewTurn[]> {
  const records = await prisma.interviewTurn.findMany({
    where: { interviewId },
    include: { evidence: true },
    orderBy: { turnIndex: "asc" },
  });
  return records.map((record) => ({ ...mapInterviewTurn(record), id: record.id }));
}

async function findByIdInInterview(
  id: string,
  interviewId: string,
): Promise<{ id: string; interviewId: string } | null> {
  return prisma.interviewTurn.findFirst({
    where: { id, interviewId },
    select: { id: true, interviewId: true },
  });
}

export const interviewTurnRepository = { create, findByInterview, findByIdInInterview };
