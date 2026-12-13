import type { HydratedDocument, InferSchemaType } from "mongoose";

import { Event } from "../models/event.model";

import type {
  CreateEventInput,
  UpdateEventInput,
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

export async function getUpcomingEvents() {
  const events = await Event.find({
    dateTime: { $gt: new Date() },
  }).sort({ dateTime: 1 });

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
  await Event.db.transaction(async (session) => {
    const event = await Event.findById(id).session(session);

    if (!event) {
      throw new EventNotFoundError();
    }

    const confirmedBooking = await Event.db.collection("bookings").findOne(
      {
        event: event._id,
        status: "confirmed",
      },
      { session },
    );

    if (confirmedBooking) {
      throw new EventHasBookingsError();
    }

    await Event.deleteOne({ _id: event._id }, { session });
  });
}
