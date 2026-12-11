import type { Request, Response } from "express";

import { registerSchema } from "../validators/auth.validator";

import { registerUser, DuplicateEmailError } from "../services/auth.service";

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
