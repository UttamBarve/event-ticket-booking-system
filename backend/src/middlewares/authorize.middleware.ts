import type { RequestHandler } from "express";
import type { AuthenticatedUser } from "./auth.middleware";

export function authorize(
  ...allowedRoles: AuthenticatedUser["role"][]
): RequestHandler {
  return (req, res, next) => {
    if (!req.auth) {
      res.status(401).json({
        message: "Authentication required",
      });

      return;
    }

    if (!allowedRoles.includes(req.auth.role)) {
      res.status(403).json({
        message: "Access forbidden",
      });

      return;
    }

    next();
  };
}
