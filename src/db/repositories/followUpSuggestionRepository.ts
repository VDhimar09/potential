import { prisma } from "@/db/client";
import type { FollowUpSuggestion } from "@/domain";
import { mapFollowUpSuggestion, parseFollowUpSuggestion } from "./sessionMappers";

async function create(data: {
  interviewId: string;
  interviewTurnId: string;
  suggestion: FollowUpSuggestion;
}): Promise<FollowUpSuggestion> {
  const suggestion = parseFollowUpSuggestion(data.suggestion);
  const record = await prisma.followUpSuggestion.create({
    data: {
      interviewId: data.interviewId,
      interviewTurnId: data.interviewTurnId,
      ...suggestion,
    },
  });
  return mapFollowUpSuggestion(record);
}

async function findByInterview(interviewId: string): Promise<FollowUpSuggestion[]> {
  const records = await prisma.followUpSuggestion.findMany({
    where: { interviewId },
    orderBy: { createdAt: "asc" },
  });
  return records.map(mapFollowUpSuggestion);
}

async function findLatest(interviewId: string): Promise<FollowUpSuggestion | null> {
  const record = await prisma.followUpSuggestion.findFirst({
    where: { interviewId },
    orderBy: { createdAt: "desc" },
  });
  return record ? mapFollowUpSuggestion(record) : null;
}

export const followUpSuggestionRepository = { create, findByInterview, findLatest };
