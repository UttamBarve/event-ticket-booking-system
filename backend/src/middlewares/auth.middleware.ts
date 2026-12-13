import type { RequestHandler } from "express";

export interface AuthenticatedUser {
  userId: string;
  role: "user" | "admin";
}

declare module "express-serve-static-core" {
  interface Request {
    auth?: AuthenticatedUser;
  }
}

export function authenticate(jwtSecret?: string): RequestHandler {
  return (_req, res) => {
    if (!jwtSecret || jwtSecret.length < 32) {
      res.status(500).json({
        message: "Internal server error",
      });

      return;
    }

    res.status(501).json({
      message: "Authentication not implemented",
    });
  };
}
