export type AuthProvider = "clerk";

/** Stable identity returned only after a provider verifies the current session. */
export interface AuthenticatedUser {
  readonly provider: AuthProvider;
  readonly providerUserId: string;
  readonly email: string | null;
  readonly displayName: string | null;
}

export class AuthenticationError extends Error {
  readonly status = 401;

  constructor(message = "Authentication is required.") {
    super(message);
    this.name = "AuthenticationError";
  }
}
