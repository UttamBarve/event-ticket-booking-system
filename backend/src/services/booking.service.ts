import type { HydratedDocument, InferSchemaType } from "mongoose";

import { Event } from "../models/event.model";
import { Booking } from "../models/booking.model";

import { EventNotFoundError } from "./event.service";

type BookingDocument = HydratedDocument<InferSchemaType<typeof Booking.schema>>;

export class BookingConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BookingConflictError";
  }
}

export function toBookingResponse(booking: BookingDocument) {
  return {
    id: booking._id.toString(),
    userId: booking.user.toString(),
    eventId: booking.event.toString(),
    tickets: booking.tickets,
    ticketPrice: booking.ticketPrice,
    totalPrice: booking.totalPrice,
    status: booking.status,

    eventSnapshot: {
      eventCode: booking.eventSnapshot.eventCode,
      name: booking.eventSnapshot.name,
      venue: booking.eventSnapshot.venue,
      category: booking.eventSnapshot.category,
      dateTime: booking.eventSnapshot.dateTime,
    },

    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
  };
}

export async function createBooking(
  userId: string,
  eventId: string,
  tickets: number,
) {
  await Booking.init();

  return Event.db.transaction(async (session) => {
    const event = await Event.findOneAndUpdate(
      {
        _id: eventId,

        dateTime: {
          $gt: new Date(),
        },

        seatsAvailable: {
          $gte: tickets,
        },
      },
      {
        $inc: {
          seatsAvailable: -tickets,
        },
      },
      {
        new: true,
        session,
      },
    );

    if (!event) {
      const existingEvent = await Event.findById(eventId).session(session);

      if (!existingEvent) {
        throw new EventNotFoundError();
      }

      if (existingEvent.dateTime.getTime() <= Date.now()) {
        throw new BookingConflictError("Cannot book tickets for past events");
      }

      throw new BookingConflictError("Insufficient seats available");
    }

    const totalPrice = event.ticketPrice * tickets;

    if (!Number.isSafeInteger(totalPrice)) {
      throw new BookingConflictError(
        "Booking total exceeds the supported price range",
      );
    }

    const booking = new Booking({
      user: userId,
      event: event._id,
      tickets,
      ticketPrice: event.ticketPrice,
      totalPrice,
      status: "confirmed",

      eventSnapshot: {
        eventCode: event.eventCode,
        name: event.name,
        venue: event.venue,
        category: event.category,
        dateTime: event.dateTime,
      },
    });

    await booking.save({ session });

    return toBookingResponse(booking);
  });
}

export async function getUserBookings(userId: string) {
  const bookings = await Booking.find({
    user: userId,
  }).sort({
    createdAt: -1,
    _id: -1,
  });

  return bookings.map(toBookingResponse);
}

export class BookingNotFoundError extends Error {
  constructor() {
    super("Booking not found");
    this.name = "BookingNotFoundError";
  }
}

export async function cancelBooking(userId: string, bookingId: string) {
  return Event.db.transaction(async (session) => {
    const booking = await Booking.findOne({
      _id: bookingId,
      user: userId,
    }).session(session);

    if (!booking) {
      throw new BookingNotFoundError();
    }

    if (booking.status !== "confirmed") {
      throw new BookingConflictError("Booking has already been cancelled");
    }

    const event = await Event.findOneAndUpdate(
      {
        _id: booking.event,

        dateTime: {
          $gt: new Date(),
        },

        seatsAvailable: {
          $lte: Number.MAX_SAFE_INTEGER - booking.tickets,
        },
      },
      {
        $inc: {
          seatsAvailable: booking.tickets,
        },
      },
      {
        new: true,
        session,
      },
    );

    if (!event) {
      throw new BookingConflictError(
        "Cannot cancel booking: event has started, is unavailable, or seat limit would be exceeded",
      );
    }

    const cancelledBooking = await Booking.findOneAndUpdate(
      {
        _id: bookingId,
        user: userId,
        status: "confirmed",
      },
      {
        $set: {
          status: "cancelled",
        },
      },
      {
        new: true,
        runValidators: true,
        session,
      },
    );

    if (!cancelledBooking) {
      throw new BookingConflictError("Booking has already been cancelled");
    }

    return toBookingResponse(cancelledBooking);
  });
}
