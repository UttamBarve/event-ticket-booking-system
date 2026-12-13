import type { FilterQuery, HydratedDocument, InferSchemaType } from "mongoose";

import { Event } from "../models/event.model";
import { Booking } from "../models/booking.model";
import type {
  CreateEventInput,
  UpdateEventInput,
  SearchEventsInput,
} from "../validators/event.validator";

type EventDocument = HydratedDocument<InferSchemaType<typeof Event.schema>>;

export class DuplicateEventCodeError extends Error {
  constructor() {
    super("Event code already exists");
    this.name = "DuplicateEventCodeError";
  }
}

export class EventNotFoundError extends Error {
  constructor() {
    super("Event not found");
    this.name = "EventNotFoundError";
  }
}

export class EventHasBookingsError extends Error {
  constructor() {
    super("Cannot delete an event with confirmed bookings");
    this.name = "EventHasBookingsError";
  }
}

function toEventResponse(event: EventDocument) {
  return {
    id: event._id.toString(),
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    dateTime: event.dateTime,
    ticketPrice: event.ticketPrice,
    seatsAvailable: event.seatsAvailable,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

function handleDuplicateEventCode(error: unknown): never {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  ) {
    throw new DuplicateEventCodeError();
  }

  throw error;
}

export async function createEvent(input: CreateEventInput) {
  await Event.init();

  try {
    const event = await Event.create(input);

    return toEventResponse(event);
  } catch (error: unknown) {
    handleDuplicateEventCode(error);
  }
}
function literalSearch(value: string): RegExp {
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  return new RegExp(escaped, "i");
}

export async function getUpcomingEvents(filters: SearchEventsInput = {}) {
  const query: FilterQuery<InferSchemaType<typeof Event.schema>> = {
    dateTime: {
      $gt: new Date(),
      ...(filters.fromDate ? { $gte: filters.fromDate } : {}),
      ...(filters.toDate ? { $lte: filters.toDate } : {}),
    },
  };

  if (filters.name) {
    query.name = literalSearch(filters.name);
  }

  if (filters.venue) {
    query.venue = literalSearch(filters.venue);
  }

  if (filters.category) {
    query.category = literalSearch(filters.category);
  }

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    query.ticketPrice = {
      ...(filters.minPrice !== undefined ? { $gte: filters.minPrice } : {}),
      ...(filters.maxPrice !== undefined ? { $lte: filters.maxPrice } : {}),
    };
  }

  const events = await Event.find(query).sort({
    dateTime: 1,
  });

  return events.map(toEventResponse);
}

export async function updateEvent(id: string, input: UpdateEventInput) {
  await Event.init();

  try {
    const event = await Event.findByIdAndUpdate(
      id,
      { $set: input },
      {
        new: true,
        runValidators: true,
      },
    );

    if (!event) {
      throw new EventNotFoundError();
    }

    return toEventResponse(event);
  } catch (error: unknown) {
    handleDuplicateEventCode(error);
  }
}

export async function deleteEvent(id: string): Promise<void> {
  await Booking.init();

  await Event.db.transaction(async (session) => {
    const event = await Event.findById(id).session(session);

    if (!event) {
      throw new EventNotFoundError();
    }

    const confirmedBooking = await Booking.exists({
      event: event._id,
      status: "confirmed",
    }).session(session);

    if (confirmedBooking) {
      throw new EventHasBookingsError();
    }

    await Event.deleteOne({ _id: event._id }, { session });
  });
}

export class EventSeatConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EventSeatConflictError";
  }
}

export async function addEventSeats(eventId: string, seats: number) {
  const event = await Event.findOneAndUpdate(
    {
      _id: eventId,

      dateTime: {
        $gt: new Date(),
      },

      seatsAvailable: {
        $lte: Number.MAX_SAFE_INTEGER - seats,
      },
    },
    {
      $inc: {
        seatsAvailable: seats,
      },
    },
    {
      new: true,
    },
  );

  if (!event) {
    const existingEvent = await Event.findById(eventId);

    if (!existingEvent) {
      throw new EventNotFoundError();
    }

    if (existingEvent.dateTime.getTime() <= Date.now()) {
      throw new EventSeatConflictError("Cannot add seats to past events");
    }

    throw new EventSeatConflictError(
      "Seat count would exceed the supported integer range",
    );
  }

  return toEventResponse(event);
}
