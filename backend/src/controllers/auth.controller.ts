import type { Request, Response, RequestHandler } from "express";

import { registerSchema, loginSchema } from "../validators/auth.validator";

import {
  registerUser,
  loginUser,
  DuplicateEmailError,
  InvalidCredentialsError,
} from "../services/auth.service";

export async function register(req: Request, res: Response): Promise<void> {
  const validation = registerSchema.safeParse(req.body);

  if (!validation.success) {
    res.status(400).json({
      message: "Validation failed",
      errors: validation.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });

    return;
  }

  try {
    const user = await registerUser(validation.data);

    res.status(201).json({
      message: "User registered successfully",
      user,
    });
  } catch (error: unknown) {
    if (error instanceof DuplicateEmailError) {
      res.status(409).json({
        message: error.message,
      });

      return;
    }

    res.status(500).json({
      message: "Internal server error",
    });
  }
}

export function createLoginHandler(
  jwtSecret: string | undefined,
): RequestHandler {
  return async (req, res): Promise<void> => {
    const validation = loginSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        message: "Validation failed",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });

      return;
    }

    try {
      if (!jwtSecret || jwtSecret.length < 32) {
        throw new Error("Invalid JWT configuration");
      }

      const result = await loginUser(validation.data, jwtSecret);

      res.status(200).json({
        message: "Login successful",
        token: result.token,
        user: result.user,
      });
    } catch (error: unknown) {
      if (error instanceof InvalidCredentialsError) {
        res.status(401).json({
          message: error.message,
        });

        return;
      }

      res.status(500).json({
        message: "Internal server error",
      });
    }
  };
}
