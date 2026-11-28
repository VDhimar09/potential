import { auth } from "@clerk/tanstack-react-start/server";

import type { AuthenticatedUser } from "./types";

export type ProviderIdentity = Omit<AuthenticatedUser, "id">;

/** Clerk adapter. Clerk's auth() verifies the active session through clerkMiddleware. */
export const clerkAuthenticationProvider = {
  async getCurrentUser(): Promise<ProviderIdentity | null> {
    const session = await auth();
    if (!session.isAuthenticated || !session.userId) return null;

    return {
      provider: "clerk",
      providerUserId: session.userId,
      email: null,
      displayName: null,
    };
  },
};
