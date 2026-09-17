import { prisma } from "@/db/client";
import { mapInterviewTurn } from "./sessionMappers";
import type { InterviewTurn } from "@/domain";

async function create(data: {
  interviewId: string;
  turnIndex: number;
  question: string;
  response: string;
}): Promise<InterviewTurn> {
  const record = await prisma.interviewTurn.create({ data, include: { evidence: true } });
  return mapInterviewTurn(record);
}

async function findByInterview(interviewId: string): Promise<InterviewTurn[]> {
  const records = await prisma.interviewTurn.findMany({
    where: { interviewId },
    include: { evidence: true },
    orderBy: { turnIndex: "asc" },
  });
  return records.map(mapInterviewTurn);
}

export const interviewTurnRepository = { create, findByInterview };
