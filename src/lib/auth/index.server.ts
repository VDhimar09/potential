import { createServerFn } from "@tanstack/react-start";

import { prisma } from "@/db/client";
import { clerkAuthenticationProvider } from "./clerk-provider.server";
import { AuthenticationError } from "./types";
import type { AuthenticatedUser } from "./types";

export { AuthenticationError } from "./types";
export type { AuthenticatedUser } from "./types";

/** Resolve provider identity and convert SDK failures into a safe auth error. */
export async function resolveAuthenticatedUser(
  provider: { getCurrentUser(): Promise<Omit<AuthenticatedUser, "id"> | null> },
): Promise<Omit<AuthenticatedUser, "id"> | null> {
  try {
    return await provider.getCurrentUser();
  } catch {
    throw new AuthenticationError("Unable to verify the current session.");
  }
}

/** Returns a local user only after the provider has verified the session. */
export const getCurrentUser = createServerFn({ method: "GET" }).handler(async () => {
  const identity = await resolveAuthenticatedUser(clerkAuthenticationProvider);
  if (!identity) return null;

  try {
    const user = await prisma.user.upsert({
      where: {
        authProvider_providerUserId: {
          authProvider: identity.provider,
          providerUserId: identity.providerUserId,
        },
      },
      create: {
        authProvider: identity.provider,
        providerUserId: identity.providerUserId,
      },
      update: {},
      select: { id: true },
    });

    return { ...identity, id: user.id } satisfies AuthenticatedUser;
  } catch {
    throw new AuthenticationError("Unable to establish the application identity.");
  }
});

/** Use inside protected server handlers; never accept identity from request data. */
export async function requireAuthenticatedUser(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthenticationError();
  return user;
}
