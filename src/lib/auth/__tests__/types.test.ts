import { describe, expect, it } from "vitest";

import { AuthenticationError } from "../types";
import type { AuthenticatedUser } from "../types";

describe("authentication identity contract", () => {
  it("uses the stable provider subject as the identity key", () => {
    const user: AuthenticatedUser = {
      provider: "clerk",
      providerUserId: "user_provider_subject_123",
      email: null,
      displayName: null,
    };

    expect(user.providerUserId).toBe("user_provider_subject_123");
    expect(user.email).toBeNull();
  });

  it("represents unauthenticated access as a 401 error", () => {
    const error = new AuthenticationError();

    expect(error.name).toBe("AuthenticationError");
    expect(error.status).toBe(401);
  });
});
