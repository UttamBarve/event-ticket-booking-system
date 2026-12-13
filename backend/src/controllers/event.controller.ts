import type { Request, Response } from "express";

import { createEventSchema } from "../validators/event.validator";

import {
  createEvent,
  DuplicateEventCodeError,
} from "../services/event.service";

export async function create(req: Request, res: Response): Promise<void> {
  const validation = createEventSchema.safeParse(req.body);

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
    const event = await createEvent(validation.data);

    res.status(201).json({
      message: "Event created successfully",
      event,
    });
  } catch (error: unknown) {
    if (error instanceof DuplicateEventCodeError) {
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
