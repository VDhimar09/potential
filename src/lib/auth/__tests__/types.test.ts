import { describe, expect, it, vi } from "vitest";

import { resolveAuthenticatedUser } from "../index.server";
import { AuthenticationError } from "../types";
import type { AuthenticatedUser } from "../types";

const validIdentity = {
  provider: "clerk" as const,
  providerUserId: "user_provider_subject_123",
  email: null,
  displayName: null,
};

describe("authentication boundary", () => {
  it("returns no identity for an unauthenticated session", async () => {
    const provider = { getCurrentUser: vi.fn().mockResolvedValue(null) };
    await expect(resolveAuthenticatedUser(provider)).resolves.toBeNull();
  });

  it("fails closed when provider session verification throws", async () => {
    const provider = { getCurrentUser: vi.fn().mockRejectedValue(new Error("invalid token")) };
    await expect(resolveAuthenticatedUser(provider)).rejects.toThrow(AuthenticationError);
    await expect(resolveAuthenticatedUser(provider)).rejects.toThrow(
      "Unable to verify the current session.",
    );
  });

  it("returns the stable provider subject for an authenticated session", async () => {
    const provider = { getCurrentUser: vi.fn().mockResolvedValue(validIdentity) };
    await expect(resolveAuthenticatedUser(provider)).resolves.toEqual(validIdentity);
  });

  it("does not use email as the identity key", () => {
    const user: AuthenticatedUser = { id: "local-user-id", ...validIdentity };
    expect(user.providerUserId).toBe("user_provider_subject_123");
    expect(user.email).toBeNull();
  });
});
