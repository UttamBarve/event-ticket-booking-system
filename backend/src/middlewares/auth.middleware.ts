import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";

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
  return (req, res, next) => {
    if (!jwtSecret || jwtSecret.length < 32) {
      res.status(500).json({
        message: "Internal server error",
      });

      return;
    }

    const authorization = req.get("Authorization");

    const token = authorization?.match(/^Bearer +(\S+)$/i)?.[1];

    if (!token) {
      res.status(401).json({
        message: "Authentication required",
      });

      return;
    }

    let payload: string | jwt.JwtPayload;

    try {
      payload = jwt.verify(token, jwtSecret, {
        algorithms: ["HS256"],
      });
    } catch {
      res.status(401).json({
        message: "Invalid or expired token",
      });

      return;
    }

    if (
      typeof payload === "string" ||
      typeof payload.sub !== "string" ||
      !/^[a-f\d]{24}$/i.test(payload.sub) ||
      typeof payload.exp !== "number" ||
      (payload.role !== "user" && payload.role !== "admin")
    ) {
      res.status(401).json({
        message: "Invalid token payload",
      });

      return;
    }

    req.auth = {
      userId: payload.sub,
      role: payload.role,
    };

    next();
  };
}
