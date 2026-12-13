import type { User } from "../types/auth";

export const SESSION_KEY = "event-booking-session";

export interface Session {
  token: string;
  user: User;
  expiresAt: number;
}

function isUser(value: unknown): value is User {
  if (!value || typeof value !== "object") {
    return false;
  }

  const user = value as Partial<User>;

  return (
    typeof user.id === "string" &&
    typeof user.name === "string" &&
    typeof user.email === "string" &&
    (user.role === "user" || user.role === "admin")
  );
}

export function createSession(token: unknown, user: unknown): Session | null {
  if (typeof token !== "string" || !isUser(user)) {
    return null;
  }

  try {
    const payload = token.split(".")[1];

    if (!payload) {
      return null;
    }

    const decoded = JSON.parse(
      atob(payload.replace(/-/g, "+").replace(/_/g, "/")),
    ) as { exp?: unknown };

    if (typeof decoded.exp !== "number" || !Number.isFinite(decoded.exp)) {
      return null;
    }

    const expiresAt = decoded.exp * 1000;

    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
      return null;
    }

    return { token, user, expiresAt };
  } catch {
    return null;
  }
}

export function readSession(): Session | null {
  try {
    const saved = localStorage.getItem(SESSION_KEY);

    if (!saved) {
      return null;
    }

    const data = JSON.parse(saved);

    return createSession(data.token, data.user);
  } catch {
    return null;
  }
}

export function persistSession(session: Session | null): void {
  try {
    if (session) {
      localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({
          token: session.token,
          user: session.user,
        }),
      );
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Authentication can still work in memory if storage is unavailable.
  }
}
