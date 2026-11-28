import { auth } from "@clerk/tanstack-react-start/server";

import type { AuthenticationProvider } from "./provider";
import type { AuthenticatedUser } from "./types";

/** Clerk adapter. Clerk's auth() verifies the active session through clerkMiddleware. */
export const clerkAuthenticationProvider: AuthenticationProvider = {
  async getCurrentUser(): Promise<AuthenticatedUser | null> {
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
