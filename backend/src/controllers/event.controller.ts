import type { Request, Response } from "express";
import { isObjectIdOrHexString } from "mongoose";

import {
  createEventSchema,
  updateEventSchema,
  searchEventsSchema,
  addSeatsSchema,
} from "../validators/event.validator";

import {
  createEvent,
  getUpcomingEvents,
  updateEvent,
  deleteEvent,
  addEventSeats,
  DuplicateEventCodeError,
  EventNotFoundError,
  EventHasBookingsError,
  EventSeatConflictError,
} from "../services/event.service";

function handleEventError(error: unknown, res: Response): void {
  if (error instanceof EventNotFoundError) {
    res.status(404).json({
      message: error.message,
    });

    return;
  }

  if (
    error instanceof DuplicateEventCodeError ||
    error instanceof EventHasBookingsError ||
    error instanceof EventSeatConflictError
  ) {
    res.status(409).json({
      message: error.message,
    });

    return;
  }

  res.status(500).json({
    message: "Internal server error",
  });
}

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
    handleEventError(error, res);
  }
}

export async function getUpcoming(_req: Request, res: Response): Promise<void> {
  try {
    const events = await getUpcomingEvents();

    res.status(200).json({ events });
  } catch (error: unknown) {
    handleEventError(error, res);
  }
}

export async function update(req: Request, res: Response): Promise<void> {
  const id = req.params.id;

  if (typeof id !== "string" || !isObjectIdOrHexString(id)) {
    res.status(400).json({
      message: "Invalid event ID",
    });

    return;
  }

  const validation = updateEventSchema.safeParse(req.body);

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
    const event = await updateEvent(id, validation.data);

    res.status(200).json({
      message: "Event updated successfully",
      event,
    });
  } catch (error: unknown) {
    handleEventError(error, res);
  }
}

export async function remove(req: Request, res: Response): Promise<void> {
  const id = req.params.id;

  if (typeof id !== "string" || !isObjectIdOrHexString(id)) {
    res.status(400).json({
      message: "Invalid event ID",
    });

    return;
  }

  try {
    await deleteEvent(id);

    res.status(200).json({
      message: "Event deleted successfully",
    });
  } catch (error: unknown) {
    handleEventError(error, res);
  }
}

export async function search(req: Request, res: Response): Promise<void> {
  const validation = searchEventsSchema.safeParse(req.query);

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
    const events = await getUpcomingEvents(validation.data);

    res.status(200).json({ events });
  } catch (error: unknown) {
    handleEventError(error, res);
  }
}

export async function addSeats(req: Request, res: Response): Promise<void> {
  const eventId = req.params.id;

  if (typeof eventId !== "string" || !isObjectIdOrHexString(eventId)) {
    res.status(400).json({
      message: "Invalid event ID",
    });

    return;
  }

  const validation = addSeatsSchema.safeParse(req.body);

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
    const event = await addEventSeats(eventId, validation.data.seats);

    res.status(200).json({
      message: "Seats added successfully",
      event,
    });
  } catch (error: unknown) {
    handleEventError(error, res);
  }
}
