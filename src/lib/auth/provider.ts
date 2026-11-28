import type { AuthenticatedUser } from "./types";

/** Provider-neutral boundary. Implementations must verify the request session server-side. */
export interface AuthenticationProvider {
  getCurrentUser(): Promise<AuthenticatedUser | null>;
}
