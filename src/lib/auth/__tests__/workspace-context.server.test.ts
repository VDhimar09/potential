import { describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import {
  WorkspaceAuthorizationError,
  resolveWorkspaceContextForUser,
} from "../workspace-context.server";

function databaseFor(tx: Record<string, unknown>) {
  return {
    $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)),
  } as never;
}

describe("workspace context bootstrap", () => {
  it("uses the bootstrap workspace membership instead of an earlier membership", async () => {
    const tx = {
      workspaceMember: {
        findFirst: vi.fn().mockResolvedValue({
          id: "bootstrap-member",
          workspaceId: "bootstrap-workspace",
          role: "OWNER",
          workspace: { id: "bootstrap-workspace", name: "Bootstrap team" },
        }),
      },
      user: {
        findUnique: vi.fn().mockResolvedValue({ bootstrapWorkspaceId: "bootstrap-workspace" }),
      },
    };

    await expect(
      resolveWorkspaceContextForUser({ id: "user-1" }, databaseFor(tx)),
    ).resolves.toMatchObject({
      workspaceId: "bootstrap-workspace",
      membershipId: "bootstrap-member",
    });
    expect(tx.workspaceMember.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user-1", workspaceId: "bootstrap-workspace" },
      }),
    );
  });

  it("authorizes only a linked membership and never queries by email", async () => {
    const tx = {
      workspaceMember: {
        findFirst: vi.fn().mockResolvedValue({
          id: "member-1",
          workspaceId: "workspace-1",
          role: "INTERVIEWER",
          workspace: { id: "workspace-1", name: "Team" },
        }),
      },
      user: {
        findUnique: vi.fn().mockResolvedValue({ bootstrapWorkspaceId: null }),
        update: vi.fn(),
      },
    };

    await expect(
      resolveWorkspaceContextForUser({ id: "user-1" }, databaseFor(tx)),
    ).resolves.toEqual({
      workspaceId: "workspace-1",
      workspaceName: "Team",
      membershipId: "member-1",
      role: "INTERVIEWER",
    });
    expect(tx.workspaceMember.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "user-1" } }),
    );
    expect(tx.user.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { bootstrapWorkspaceId: "workspace-1" } }),
    );
  });

  it("creates an OWNER membership linked to the authenticated user on first visit", async () => {
    const tx = {
      workspaceMember: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: "member-1", role: "OWNER" }),
      },
      user: {
        findUnique: vi.fn().mockResolvedValue({ bootstrapWorkspaceId: null }),
        update: vi.fn(),
      },
      workspace: { create: vi.fn().mockResolvedValue({ id: "workspace-1", name: "My Workspace" }) },
    };

    const context = await resolveWorkspaceContextForUser({ id: "user-1" }, databaseFor(tx));
    expect(context).toMatchObject({ workspaceId: "workspace-1", role: "OWNER" });
    expect(tx.workspaceMember.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ userId: "user-1", role: "OWNER" }),
      }),
    );
  });

  it("fails closed rather than granting a bootstrap-marked user an unlinked membership", async () => {
    const tx = {
      workspaceMember: { findFirst: vi.fn().mockResolvedValue(null) },
      user: { findUnique: vi.fn().mockResolvedValue({ bootstrapWorkspaceId: "workspace-1" }) },
    };

    await expect(resolveWorkspaceContextForUser({ id: "user-1" }, databaseFor(tx))).rejects.toThrow(
      WorkspaceAuthorizationError,
    );
  });

  it("retries a recognised serializable transaction conflict", async () => {
    const conflict = new Prisma.PrismaClientKnownRequestError("conflict", {
      code: "P2034",
      clientVersion: "test",
    });
    const tx = {
      workspaceMember: {
        findFirst: vi.fn().mockResolvedValue({
          id: "member-1",
          workspaceId: "workspace-1",
          role: "OWNER",
          workspace: { id: "workspace-1", name: "Team" },
        }),
      },
      user: { findUnique: vi.fn().mockResolvedValue({ bootstrapWorkspaceId: "workspace-1" }) },
    };
    const database = {
      $transaction: vi
        .fn()
        .mockRejectedValueOnce(conflict)
        .mockImplementation(async (callback: (client: typeof tx) => unknown) => callback(tx)),
    };

    await expect(
      resolveWorkspaceContextForUser({ id: "user-1" }, database as never),
    ).resolves.toMatchObject({
      workspaceId: "workspace-1",
    });
    expect(database.$transaction).toHaveBeenCalledTimes(2);
  });
});
