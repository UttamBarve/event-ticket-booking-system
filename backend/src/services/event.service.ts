import type { HydratedDocument, InferSchemaType } from "mongoose";

import { Event } from "../models/event.model";

import type { CreateEventInput } from "../validators/event.validator";

type EventDocument = HydratedDocument<InferSchemaType<typeof Event.schema>>;

export class DuplicateEventCodeError extends Error {
  constructor() {
    super("Event code already exists");
    this.name = "DuplicateEventCodeError";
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

export async function createEvent(input: CreateEventInput) {
  await Event.init();

  try {
    const event = await Event.create(input);

    return toEventResponse(event);
  } catch (error: unknown) {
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
}

export async function getUpcomingEvents() {
  const events = await Event.find({
    dateTime: { $gt: new Date() },
  }).sort({ dateTime: 1 });

  return events.map(toEventResponse);
}
