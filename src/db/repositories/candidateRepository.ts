import { prisma } from "@/db/client";
import type { Candidate, CandidateStatus } from "@/generated/prisma/client";

async function create(data: {
  workspaceId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  linkedinUrl?: string;
  resumeUrl?: string;
  notes?: string;
  status?: CandidateStatus;
}): Promise<Candidate> {
  return prisma.candidate.create({ data });
}

async function findByIdInWorkspace(id: string, workspaceId: string): Promise<Candidate | null> {
  return prisma.candidate.findFirst({ where: { id, workspaceId } });
}

/** Ordered newest-first so a workspace's most recently added candidates list first. */
async function findByWorkspace(workspaceId: string): Promise<Candidate[]> {
  return prisma.candidate.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "desc" },
  });
}

async function updateStatusInWorkspace(
  id: string,
  workspaceId: string,
  status: CandidateStatus,
): Promise<Candidate | null> {
  const result = await prisma.candidate.updateMany({
    where: { id, workspaceId },
    data: { status },
  });
  return result.count ? findByIdInWorkspace(id, workspaceId) : null;
}

export const candidateRepository = {
  create,
  findByIdInWorkspace,
  findByWorkspace,
  updateStatusInWorkspace,
};
