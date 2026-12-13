import { z } from "zod";

export const createEventSchema = z
  .object({
    eventCode: z
      .string()
      .trim()
      .toUpperCase()
      .min(1, "Event code is required")
      .max(50),

    name: z.string().trim().min(1, "Event name is required").max(150),

    venue: z.string().trim().min(1, "Venue is required").max(200),

    category: z.string().trim().min(1, "Category is required").max(100),

    dateTime: z
      .string()
      .datetime({
        offset: true,
        message: "Invalid event date and time",
      })
      .refine(
        (value) => new Date(value).getTime() > Date.now(),
        "Event date must be in the future",
      )
      .transform((value) => new Date(value)),

    ticketPrice: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),

    seatsAvailable: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  })
  .strict();

export type CreateEventInput = z.infer<typeof createEventSchema>;

export const updateEventSchema = z
  .object({
    eventCode: z
      .string()
      .trim()
      .min(1)
      .max(50)
      .transform((value) => value.toUpperCase()),

    name: z.string().trim().min(1).max(150),

    venue: z.string().trim().min(1).max(200),

    category: z.string().trim().min(1).max(100),

    dateTime: z
      .string()
      .datetime({ offset: true })
      .transform((value) => new Date(value))
      .refine((value) => value.getTime() > Date.now(), {
        message: "Event date must be in the future",
      }),

    ticketPrice: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  })
  .strict()
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one event field must be provided",
  });

export type UpdateEventInput = z.infer<typeof updateEventSchema>;

const searchPriceSchema = z
  .string()
  .regex(/^\d+$/, {
    message: "Price must be a non-negative integer",
  })
  .transform(Number)
  .refine(Number.isSafeInteger, {
    message: "Price exceeds the supported integer range",
  });

const searchDateSchema = z
  .string()
  .datetime({ offset: true })
  .transform((value) => new Date(value));

export const searchEventsSchema = z
  .object({
    name: z.string().trim().min(1).max(150).optional(),

    venue: z.string().trim().min(1).max(200).optional(),

    category: z.string().trim().min(1).max(100).optional(),

    fromDate: searchDateSchema.optional(),

    toDate: searchDateSchema.optional(),

    minPrice: searchPriceSchema.optional(),

    maxPrice: searchPriceSchema.optional(),
  })
  .strict()
  .refine(
    (data) => !data.fromDate || !data.toDate || data.fromDate <= data.toDate,
    {
      message: "Starting date must not exceed ending date",
      path: ["toDate"],
    },
  )
  .refine(
    (data) =>
      data.minPrice === undefined ||
      data.maxPrice === undefined ||
      data.minPrice <= data.maxPrice,
    {
      message: "Minimum price must not exceed maximum price",
      path: ["maxPrice"],
    },
  );

export type SearchEventsInput = z.infer<typeof searchEventsSchema>;

export const addSeatsSchema = z
  .object({
    seats: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  })
  .strict();
