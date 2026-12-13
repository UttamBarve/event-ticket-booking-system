import type { ReactNode } from "react";
import { AuthContext } from "./auth-context";

export function AuthProvider({ children }: { children: ReactNode }) {
  return (
    <AuthContext.Provider
      value={{
        user: null,
        login: async () => {
          throw new Error("Not implemented");
        },
        logout: () => {},
        request: async () => {
          throw new Error("Not implemented");
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
