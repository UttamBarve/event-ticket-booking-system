import type { Request, Response } from "express";

import { isObjectIdOrHexString } from "mongoose";

import { createBookingSchema } from "../validators/booking.validator";

import {
  createBooking,
  getUserBookings,
  cancelBooking,
  BookingConflictError,
  BookingNotFoundError,
} from "../services/booking.service";

import { EventNotFoundError } from "../services/event.service";

export async function book(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    res.status(401).json({
      message: "Authentication required",
    });

    return;
  }

  const eventId = req.params.id;

  if (typeof eventId !== "string" || !isObjectIdOrHexString(eventId)) {
    res.status(400).json({
      message: "Invalid event ID",
    });

    return;
  }

  const validation = createBookingSchema.safeParse(req.body);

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
    const booking = await createBooking(
      req.auth.userId,
      eventId,
      validation.data.tickets,
    );

    res.status(201).json({
      message: "Tickets booked successfully",
      booking,
    });
  } catch (error: unknown) {
    if (error instanceof EventNotFoundError) {
      res.status(404).json({
        message: error.message,
      });

      return;
    }

    if (error instanceof BookingConflictError) {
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

export async function getMyBookings(
  req: Request,
  res: Response,
): Promise<void> {
  if (!req.auth) {
    res.status(401).json({
      message: "Authentication required",
    });

    return;
  }

  try {
    const bookings = await getUserBookings(req.auth.userId);

    res.status(200).json({
      bookings,
    });
  } catch {
    res.status(500).json({
      message: "Internal server error",
    });
  }
}

export async function cancel(req: Request, res: Response): Promise<void> {
  if (!req.auth) {
    res.status(401).json({
      message: "Authentication required",
    });

    return;
  }

  const bookingId = req.params.id;

  if (typeof bookingId !== "string" || !isObjectIdOrHexString(bookingId)) {
    res.status(400).json({
      message: "Invalid booking ID",
    });

    return;
  }

  try {
    const booking = await cancelBooking(req.auth.userId, bookingId);

    res.status(200).json({
      message: "Booking cancelled successfully",
      booking,
    });
  } catch (error: unknown) {
    if (error instanceof BookingNotFoundError) {
      res.status(404).json({
        message: error.message,
      });

      return;
    }

    if (error instanceof BookingConflictError) {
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
