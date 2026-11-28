import { createServerFn } from "@tanstack/react-start";

import { clerkAuthenticationProvider } from "./clerk-provider.server";
import { AuthenticationError } from "./types";

export { AuthenticationError } from "./types";
export type { AuthenticatedUser } from "./types";

/** Public server function for reading the verified session identity. */
export const getCurrentUser = createServerFn({ method: "GET" }).handler(async () => {
  try {
    return await clerkAuthenticationProvider.getCurrentUser();
  } catch {
    throw new AuthenticationError("Unable to verify the current session.");
  }
});

/** Use inside protected server handlers; never accept identity from request data. */
export async function requireAuthenticatedUser() {
  const user = await clerkAuthenticationProvider.getCurrentUser();
  if (!user) throw new AuthenticationError();
  return user;
}
