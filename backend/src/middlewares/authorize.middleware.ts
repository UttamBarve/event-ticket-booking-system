import type { RequestHandler } from "express";
import type { AuthenticatedUser } from "./auth.middleware";

export function authorize(
  ...allowedRoles: AuthenticatedUser["role"][]
): RequestHandler {
  return (_req, res) => {
    res.status(501).json({
      message: "Authorization not implemented",
    });
  };
}
