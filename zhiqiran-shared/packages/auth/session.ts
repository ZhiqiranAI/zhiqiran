import type { AuthSessionResponse } from "./types";

export function isAuthenticatedSession(
  session: AuthSessionResponse | null | undefined,
) {
  return Boolean(session?.authenticated && session.userId);
}
