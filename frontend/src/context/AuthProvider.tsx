import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { AuthContext } from "./auth-context";
import { ApiError, apiRequest } from "../services/api";
import {
  createSession,
  persistSession,
  readSession,
} from "../services/session";
import type { LoginCredentials, LoginResponse } from "../types/auth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(readSession);

  useEffect(() => {
    persistSession(session);

    if (!session) {
      return;
    }

    const timeout = window.setTimeout(
      () => {
        setSession((current) =>
          current?.token === session.token ? null : current,
        );
      },
      Math.max(0, session.expiresAt - Date.now()),
    );

    return () => window.clearTimeout(timeout);
  }, [session]);

  const login = useCallback(async (credentials: LoginCredentials) => {
    const response = await apiRequest<LoginResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    });

    const nextSession = createSession(response.token, response.user);

    if (!nextSession) {
      throw new ApiError(500, "Invalid authentication response");
    }

    setSession(nextSession);
  }, []);

  const logout = useCallback(() => {
    setSession(null);
  }, []);

  const request = useCallback(
    async <T,>(path: string, options: RequestInit = {}): Promise<T> => {
      if (!session || session.expiresAt <= Date.now()) {
        setSession(null);
        throw new ApiError(401, "Please log in again");
      }

      try {
        return await apiRequest<T>(path, {
          ...options,
          token: session.token,
        });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          setSession((current) =>
            current?.token === session.token ? null : current,
          );
        }

        throw error;
      }
    },
    [session],
  );

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        login,
        logout,
        request,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
