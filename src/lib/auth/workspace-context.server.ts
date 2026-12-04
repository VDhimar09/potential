import { createServerFn } from "@tanstack/react-start";
import { randomUUID } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/db/client";
import { requireAuthenticatedUser } from "./index.server";
import type { AuthenticatedUser } from "./types";

export interface WorkspaceContext {
  readonly workspaceId: string;
  readonly workspaceName: string;
  readonly membershipId: string;
  readonly role: "OWNER" | "ADMIN" | "INTERVIEWER";
}

export class WorkspaceAuthorizationError extends Error {
  readonly status = 403;

  constructor(message = "You do not have access to a workspace.") {
    super(message);
    this.name = "WorkspaceAuthorizationError";
  }
}

/** A scoped resource was absent from the caller's authorized workspace. */
export class WorkspaceResourceNotFoundError extends Error {
  readonly status = 404;

  constructor(message = "The requested resource was not found.") {
    super(message);
    this.name = "WorkspaceResourceNotFoundError";
  }
}

const MAX_TRANSACTION_ATTEMPTS = 3;

function isTransactionConflict(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  return error.code === "P2034" || error.meta?.code === "40001" || error.meta?.code === "40P01";
}

function toContext(membership: {
  id: string;
  role: "OWNER" | "ADMIN" | "INTERVIEWER";
  workspace: { id: string; name: string };
}): WorkspaceContext {
  return {
    workspaceId: membership.workspace.id,
    workspaceName: membership.workspace.name,
    membershipId: membership.id,
    role: membership.role,
  };
}

/**
 * Resolves one durable workspace context for a verified local user. A first
 * visit atomically creates the workspace and its OWNER membership. Email is a
 * required legacy column only; it is never read to establish identity/access.
 */
export async function resolveWorkspaceContextForUser(
  user: Pick<AuthenticatedUser, "id">,
  database: Pick<typeof prisma, "$transaction"> = prisma,
): Promise<WorkspaceContext> {
  let lastConflict: unknown;

  for (let attempt = 0; attempt < MAX_TRANSACTION_ATTEMPTS; attempt += 1) {
    try {
      return await database.$transaction(
        async (tx) => {
          const localUser = await tx.user.findUnique({
            where: { id: user.id },
            select: { bootstrapWorkspaceId: true },
          });
          if (!localUser) throw new WorkspaceAuthorizationError();

          if (localUser.bootstrapWorkspaceId) {
            const bootstrapMembership = await tx.workspaceMember.findFirst({
              where: {
                userId: user.id,
                workspaceId: localUser.bootstrapWorkspaceId,
              },
              include: { workspace: { select: { id: true, name: true } } },
            });
            // Never fall back to a different membership when the durable pointer
            // is inconsistent, and never repair it from an email-only row.
            if (!bootstrapMembership) throw new WorkspaceAuthorizationError();
            return toContext(bootstrapMembership);
          }

          const earliestLinkedMembership = await tx.workspaceMember.findFirst({
            where: { userId: user.id },
            include: { workspace: { select: { id: true, name: true } } },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          });

          if (earliestLinkedMembership) {
            await tx.user.update({
              where: { id: user.id },
              data: { bootstrapWorkspaceId: earliestLinkedMembership.workspaceId },
            });
            return toContext(earliestLinkedMembership);
          }

          const workspace = await tx.workspace.create({
            data: {
              name: "My Workspace",
              slug: `workspace-${user.id}-${randomUUID()}`,
            },
            select: { id: true, name: true },
          });
          const membership = await tx.workspaceMember.create({
            data: {
              workspaceId: workspace.id,
              userId: user.id,
              name: "Workspace owner",
              // This immutable placeholder satisfies the pre-existing required
              // column. It is not an identity, lookup, or authorization key.
              email: `bootstrap-${user.id}@workspace.invalid`,
              role: "OWNER",
            },
            select: { id: true, role: true },
          });
          await tx.user.update({
            where: { id: user.id },
            data: { bootstrapWorkspaceId: workspace.id },
          });
          return {
            workspaceId: workspace.id,
            workspaceName: workspace.name,
            membershipId: membership.id,
            role: membership.role,
          };
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          maxWait: 5_000,
          timeout: 10_000,
        },
      );
    } catch (error) {
      if (!isTransactionConflict(error) || attempt === MAX_TRANSACTION_ATTEMPTS - 1) throw error;
      lastConflict = error;
    }
  }
  throw lastConflict;
}

/** Server-only guard for protected handlers. */
export async function requireWorkspaceContext(): Promise<WorkspaceContext> {
  return resolveWorkspaceContextForUser(await requireAuthenticatedUser());
}

/** Browser callers receive only context derived from their verified session. */
export const getCurrentWorkspaceContext = createServerFn({ method: "GET" }).handler(
  requireWorkspaceContext,
);
